# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ICU ("I See You") is an academic/PoC OSINT aggregation web platform targeting feature parity with tools like osint.industries, fastpeoplesearch, thatsthem, and intelx. A single query is routed to all applicable modules concurrently; each streams its result to the UI via SSE as it completes.

## Running the Project

### Backend (FastAPI)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env   # fill in API keys
uvicorn app.main:app --reload --port 8000
```

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev   # proxies /api/* to localhost:8000
```

### Docker (full stack)
```bash
cp .env.example backend/.env   # edit keys
docker-compose up --build
# Backend: http://localhost:8000  Frontend: http://localhost:3000
```

API docs available at `http://localhost:8000/api/docs`.

## Architecture

### Backend (`backend/app/`)

| Path | Role |
|---|---|
| `main.py` | FastAPI app factory, CORS middleware, router mount |
| `core/config.py` | `pydantic-settings` Settings — all env vars/API keys |
| `core/search_engine.py` | Fan-out orchestrator: detects query type, runs all applicable modules as concurrent asyncio tasks, streams SSE events |
| `models/search.py` | Pydantic models (`SearchRequest`, `ModuleResult`, `QueryType`, `detect_query_type()`) |
| `modules/base.py` | `BaseModule` ABC — `name`, `category`, `applicable_to`, `execute()` wrapper that times + catches errors |
| `api/v1/endpoints/search.py` | `POST /api/v1/search` → `StreamingResponse` (SSE) |

### Module Registry

All module instances are listed in `core/search_engine.py::ALL_MODULES`. To add a new module: create `modules/my_module.py` inheriting `BaseModule`, add an instance to `ALL_MODULES`. The dispatcher picks it up automatically.

| Module | File | Query Types |
|---|---|---|
| Email Validation | `modules/email_validation.py` | email |
| Gravatar | `modules/gravatar.py` | email |
| HaveIBeenPwned | `modules/hibp.py` | email |
| Dehashed | `modules/dehashed.py` | email, username, phone, name |
| Username Search | `modules/username_checker.py` | username |
| WHOIS Lookup | `modules/whois_lookup.py` | domain |
| DNS Records | `modules/dns_records.py` | domain, email |
| SSL Certificate | `modules/ssl_certificate.py` | domain |
| HTTP Headers | `modules/http_headers.py` | domain |
| Subdomain Enum | `modules/subdomain_enum.py` | domain |
| IP Geolocation | `modules/ip_geolocation.py` | ip |
| Reverse IP / ASN | `modules/reverse_ip.py` | ip, domain |
| Shodan | `modules/shodan_ip.py` | ip, domain |
| AbuseIPDB | `modules/abuseipdb.py` | ip |
| Phone Intelligence | `modules/phone_lookup.py` | phone |
| Search Intelligence | `modules/search_dorking.py` | all types |

### SSE Streaming Contract

Backend emits named SSE events over the `POST /api/v1/search` response body:

```
event: session_start  → { query, detected_type, module_count }
event: module_result  → ModuleResult (status: "success")
event: module_error   → ModuleResult (status: "error")
event: module_skipped → ModuleResult (status: "skipped", error: "API key not configured")
event: progress       → { completed, total, percent }
event: done           → { total_modules, successful, failed, duration }
```

Frontend parses these via a `ReadableStream` reader in `hooks/useSearch.js` and dispatches to Zustand store (`store/investigationStore.js`).

### Frontend (`frontend/src/`)

The frontend supports **multiple linked investigations** with parent → child pivot relationships. State lives in Zustand with localStorage persistence.

| Path | Role |
|---|---|
| `store/investigationStore.js` | Zustand store w/ persist middleware. Map of `investigations[id]` keyed by ID, each with own modules/progress/streamStatus. Tracks `currentId`, `historyOrder`, `recursive` config (depth/breadth/visited set). |
| `hooks/useSearch.js` | `runSearch(query, type, {parentId, parentEntity})` creates an investigation, streams SSE into per-ID handlers, optionally recurses on completion. `pivot(entity, fromId)` is the entity-click shortcut. |
| `utils/entityExtractor.js` | Recursive walk of any module data → `[{type, value, source, field}]`. `aggregateEntities()` dedupes by `type:value`. `entityToQueryType()` maps entity → query type for pivoting. |
| `utils/queryDetector.js` | Client-side type detection (mirrors backend `detect_query_type`). |
| `pages/Home.jsx` | Hero search + recursive mode controls + recent investigations + capability grid. |
| `pages/Results.jsx` | 3-column layout: results stream (left), `EntityPanel` + `RecursiveControls` (right sticky sidebar). |
| `pages/Graph.jsx` | Full investigation-tree visualization with per-node stats (module count, entity count, duration). |
| `pages/About.jsx` | Project overview + how-to-run reference. |
| `components/Layout.jsx` | Header nav + `Sidebar` (history) for non-home pages. |
| `components/Sidebar.jsx` | Investigation history tree with parent → child indentation; click to switch current investigation. |
| `components/EntityPanel.jsx` | Right sidebar on Results — discovered entities grouped by type, filterable, with pivot/recurse actions. |
| `components/EntityBadge.jsx` | Single clickable entity → pivot. Exports `TYPE_META` color map. |
| `components/RecursiveControls.jsx` | Toggle + depth/breadth selectors for auto-pivot mode. |
| `components/ResultCard.jsx` | Expandable card with parsed view + raw JSON toggle + copy button. |

### Entity Extraction & Recursive Pivot

When SSE delivers a `module_result`, `onModuleResult()` calls `extractEntities(payload.data)` to scan the nested data for emails/IPs/domains/phones/URLs. These are stored on the module result and aggregated for display in `EntityPanel`. Clicking an entity (or enabling recursive mode) calls `pivot()` which `createInvestigation(..., parentId=currentId)` — the new investigation appears as a child node in the sidebar and graph.

Recursive auto-pivot (`maybeRecurse` in `useSearch.js`): after `done`, picks the top `recursive.breadth` unvisited entities, launches child investigations sequentially, and recurses until `recursive.depth` is reached. Visited entities are tracked in `recursive.visited` to prevent loops.

## API Keys

All keys live in `backend/.env` (copy from `.env.example`). Modules without their key configured return `status: "skipped"` rather than failing.

- **Free / no key required:** Email Validation, DNS, WHOIS, SSL, HTTP Headers, Subdomain Enum (crt.sh), IP Geolocation (ip-api.com), Reverse IP/ASN (bgpview.io), Shodan InternetDB, Phone (libphonenumber), Username (HTTP probes), DuckDuckGo dorking, Gravatar
- **Key required:** HIBP (`HIBP_API_KEY`), Dehashed (`DEHASHED_EMAIL` + `DEHASHED_API_KEY`), AbuseIPDB (`ABUSEIPDB_API_KEY`), Shodan full API (`SHODAN_API_KEY`), IPInfo (`IPINFO_TOKEN`)
