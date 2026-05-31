from __future__ import annotations

import html
import json
from datetime import datetime
from typing import Any

from fastapi import APIRouter
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

router = APIRouter()


class ReportRequest(BaseModel):
    investigation: dict[str, Any]


def _fmt_ts(ts: str | None) -> str:
    if not ts:
        return "—"
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        return dt.strftime("%Y-%m-%d %H:%M UTC")
    except Exception:
        return ts


def _safe(v: Any) -> str:
    return html.escape(str(v)) if v is not None else "—"


def _badge(text: str, color: str = "#22d3ee") -> str:
    return (
        f'<span style="background:{color}22;color:{color};border:1px solid {color}55;'
        f'padding:2px 8px;border-radius:4px;font-size:11px;font-family:monospace">'
        f"{html.escape(str(text))}</span>"
    )


def _status_badge(status: str) -> str:
    colors = {"success": "#34d399", "error": "#f87171", "skipped": "#6b7280"}
    return _badge(status, colors.get(status, "#6b7280"))


def _render_value(v: Any, depth: int = 0) -> str:
    if v is None:
        return '<span style="color:#6b7280">null</span>'
    if isinstance(v, bool):
        color = "#34d399" if v else "#f87171"
        return f'<span style="color:{color}">{str(v).lower()}</span>'
    if isinstance(v, (int, float)):
        return f'<span style="color:#fbbf24">{v}</span>'
    if isinstance(v, str):
        return f'<span style="color:#e2e8f0">{_safe(v)}</span>'
    if isinstance(v, list):
        if not v:
            return '<span style="color:#6b7280">[]</span>'
        if all(isinstance(i, str) for i in v):
            items = ", ".join(_safe(i) for i in v[:10])
            suffix = f" +{len(v)-10}" if len(v) > 10 else ""
            return f'<span style="color:#e2e8f0">{items}{suffix}</span>'
        rows = "".join(
            f'<div style="margin-left:{(depth+1)*16}px;padding:2px 0">'
            f'<span style="color:#6b7280">—</span> {_render_value(i, depth+1)}</div>'
            for i in v[:15]
        )
        return rows
    if isinstance(v, dict):
        if not v:
            return '<span style="color:#6b7280">{}</span>'
        rows = ""
        for k, val in list(v.items())[:20]:
            rows += (
                f'<div style="margin-left:{(depth+1)*16}px;padding:2px 0">'
                f'<span style="color:#94a3b8;font-size:11px">{_safe(k)}:</span> '
                f'{_render_value(val, depth+1)}</div>'
            )
        return rows
    return _safe(v)


def _build_report(inv: dict) -> str:
    query = _safe(inv.get("query", "Unknown"))
    qtype = _safe(inv.get("queryType", ""))
    started = _fmt_ts(inv.get("startedAt"))
    duration_ms = inv.get("durationMs")
    duration_s = f"{duration_ms/1000:.1f}s" if duration_ms else "—"
    status = inv.get("streamStatus", "unknown")
    modules_data = inv.get("modules", {})
    parent_entity = inv.get("parentEntity")

    total = len(modules_data)
    success_count = sum(1 for m in modules_data.values() if m.get("status") == "success")
    error_count = sum(1 for m in modules_data.values() if m.get("status") == "error")
    skipped_count = sum(1 for m in modules_data.values() if m.get("status") == "skipped")

    # Build module sections
    module_html = ""
    for mod_name, mod in modules_data.items():
        mod_status = mod.get("status", "unknown")
        mod_category = mod.get("category", "")
        mod_duration = mod.get("duration", 0)
        mod_data = mod.get("data") or {}
        mod_error = mod.get("error", "")

        category_colors = {
            "breach": "#f87171", "email": "#22d3ee", "domain": "#a78bfa",
            "ip": "#fbbf24", "osint": "#34d399", "username": "#fb923c",
            "threat": "#f43f5e", "phone": "#60a5fa",
        }
        cat_color = category_colors.get(mod_category, "#6b7280")

        data_section = ""
        if mod_data:
            for k, val in mod_data.items():
                data_section += (
                    f'<div style="padding:4px 0;border-bottom:1px solid #1e1e2e">'
                    f'<span style="color:#64748b;font-size:11px;font-family:monospace;'
                    f'min-width:160px;display:inline-block">{_safe(k)}</span>'
                    f'{_render_value(val)}</div>'
                )
        elif mod_error:
            data_section = f'<div style="color:#f87171;font-size:12px">{_safe(mod_error)}</div>'

        module_html += f"""
        <div style="margin-bottom:12px;background:#12121c;border:1px solid #1e1e2e;border-radius:6px;overflow:hidden">
          <div style="padding:10px 14px;display:flex;align-items:center;gap:10px;background:#0d0d14;border-bottom:1px solid #1e1e2e">
            <span style="font-family:monospace;font-size:13px;font-weight:600;color:#e2e8f0">{_safe(mod_name)}</span>
            {_badge(mod_category, cat_color)}
            {_status_badge(mod_status)}
            <span style="color:#475569;font-size:11px;margin-left:auto">{mod_duration:.2f}s</span>
          </div>
          <div style="padding:10px 14px;font-size:12px;font-family:monospace;line-height:1.6">
            {data_section if data_section else '<span style="color:#6b7280">No data</span>'}
          </div>
        </div>
        """

    pivot_note = ""
    if parent_entity:
        pe_type = _safe(parent_entity.get("type", ""))
        pe_val = _safe(parent_entity.get("value", ""))
        pivot_note = (
            f'<div style="margin-bottom:12px;padding:8px 14px;background:#22d3ee11;'
            f'border:1px solid #22d3ee33;border-radius:6px;font-size:12px;color:#94a3b8">'
            f'↳ Pivoted from <strong style="color:#22d3ee">{pe_type}</strong>: {pe_val}</div>'
        )

    status_color = {"done": "#34d399", "error": "#f87171", "streaming": "#fbbf24"}.get(status, "#6b7280")

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ICU Report — {query}</title>
  <style>
    @media print {{
      .no-print {{ display: none !important; }}
      body {{ background: #fff !important; color: #111 !important; }}
      * {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
    }}
    body {{ margin: 0; padding: 0; background: #0d0d14; color: #e2e8f0; font-family: monospace; }}
    .container {{ max-width: 1100px; margin: 0 auto; padding: 32px 24px; }}
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div style="border-bottom:2px solid #22d3ee33;padding-bottom:20px;margin-bottom:24px">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div>
          <div style="font-size:11px;color:#475569;letter-spacing:2px;text-transform:uppercase;margin-bottom:4px">
            ICU — Intelligence Report
          </div>
          <h1 style="margin:0;font-size:28px;color:#f1f5f9;letter-spacing:1px">{query}</h1>
          <div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            {_badge(qtype)}
            <span style="color:#475569;font-size:12px">Generated: {datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")}</span>
            <span style="color:{status_color};font-size:12px">● {status}</span>
          </div>
        </div>
        <button class="no-print" onclick="window.print()"
          style="padding:8px 18px;background:#22d3ee22;border:1px solid #22d3ee55;color:#22d3ee;
                 border-radius:6px;cursor:pointer;font-family:monospace;font-size:13px">
          ⬇ Print / Save PDF
        </button>
      </div>
    </div>

    <!-- Stats -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:24px">
      {"".join(
          f'<div style="background:#12121c;border:1px solid #1e1e2e;border-radius:6px;padding:14px;text-align:center">'
          f'<div style="font-size:24px;font-weight:700;color:{c}">{v}</div>'
          f'<div style="font-size:11px;color:#64748b;margin-top:2px">{label}</div></div>'
          for v, label, c in [
              (query, "Query", "#e2e8f0"),
              (started, "Started", "#94a3b8"),
              (duration_s, "Duration", "#22d3ee"),
              (total, "Modules", "#a78bfa"),
              (success_count, "Success", "#34d399"),
              (error_count, "Errors", "#f87171"),
              (skipped_count, "Skipped", "#6b7280"),
          ]
      )}
    </div>

    {pivot_note}

    <!-- Modules -->
    <div style="margin-bottom:8px;font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:1px">
      Module Results
    </div>
    {module_html if module_html else '<div style="color:#6b7280;text-align:center;padding:32px">No module results</div>'}

    <!-- Footer -->
    <div style="margin-top:32px;padding-top:16px;border-top:1px solid #1e1e2e;
                font-size:11px;color:#334155;text-align:center">
      ICU — Academic / PoC OSINT Platform &nbsp;·&nbsp; For authorized research only
    </div>
  </div>
</body>
</html>"""


@router.post("/report", response_class=HTMLResponse)
async def generate_report(request: ReportRequest):
    html_content = _build_report(request.investigation)
    return HTMLResponse(content=html_content, media_type="text/html")
