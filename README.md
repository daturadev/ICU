# ICU — I See You

> Open-source intelligence aggregation with recursive pivot. Academic / PoC.

ICU routes a single query — email, username, IP, domain, phone, or full name — across **15+ concurrent OSINT modules** and streams results back live. Any entity discovered in a result (a username inside a Gravatar profile, a registrant email in WHOIS, an IP from DNS) becomes a one-click pivot into a linked sub-investigation. Toggle **recursive mode** and ICU walks the entity graph automatically.

---

## Features

- **Live SSE streaming** — module results arrive as they complete, no waiting on the slowest source
- **Auto query-type detection** — distinguishes email / IP / domain / phone / username / name client-side and server-side
- **21 concurrent OSINT modules** — breach, email, username, domain, IP, phone, threat intel, OSINT
- **One-click pivot** — every discovered entity becomes a clickable handle to launch a linked sub-investigation
- **Recursive investigations** — configurable depth (1-3) × breadth (2-10) auto-pivots, building an investigation graph
- **Batch investigation** — investigate up to 50 targets at once via CSV upload or manual entry; JSON export
- **HTML report generation** — professionally styled, printable investigation reports (browser → PDF)
- **Threat intelligence** — VirusTotal multi-engine analysis, URLScan.io visual scans, Intelligence X dark web/breach search
- **Investigation graph** — visual tree of all queries with parent → child pivot relationships
- **Persistent history** — investigations survive page reloads via localStorage; navigate between past sessions
- **JSON export** — full session data including discovered entities, ready for downstream tooling
- **Graceful degradation** — modules without configured API keys return `skipped` instead of failing
- **Dark security-tool UI** — monospace, terminal-inspired, designed for long investigation sessions

---

## Quick Start

### Option 1 — Local dev (recommended for hacking)

**Backend** (FastAPI):
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env       # optionally add API keys
uvicorn app.main:app --reload --port 8000
```
Backend is at `http://localhost:8000`, API docs at `/api/docs`.

**Frontend** (React + Vite):
```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```
Vite dev server proxies `/api/*` to the backend automatically.

### Option 2 — Docker Compose (full stack)

```bash
cp .env.example backend/.env  # add API keys
docker-compose up --build
```
- Frontend: `http://localhost:3000`
- Backend:  `http://localhost:8000`
- Nginx is configured to passthrough SSE (`proxy_buffering off`, `chunked_transfer_encoding on`).

### Option 3 — Backend only (API consumer)

If you only want the API:
```bash
cd backend && pip install -r requirements.txt
uvicorn app.main:app --port 8000

curl -X POST http://localhost:8000/api/v1/search \
     -H "Content-Type: application/json" \
     -d '{"query": "github.com", "query_type": "auto"}'
# Returns: text/event-stream of named SSE events
```

---

## API Keys

All keys go in `backend/.env`. **All keys are optional** — modules without their key return `status: "skipped"` rather than failing the investigation.

| Key | Module | Free Tier | Without It |
|---|---|---|---|
| `HIBP_API_KEY` | HaveIBeenPwned | $3.50/mo | Skipped |
| `DEHASHED_EMAIL` + `DEHASHED_API_KEY` | Dehashed breach search | Paid | Skipped |
| `SHODAN_API_KEY` | Shodan full API | Paid | Falls back to free InternetDB tier |
| `ABUSEIPDB_API_KEY` | AbuseIPDB | 1000 req/day free | Skipped |
| `IPINFO_TOKEN` | IPInfo augmentation | 50k req/month free | IP geo uses ip-api.com only |
| `HUNTER_API_KEY` | Hunter.io domain/email search | 25 req/month free | Skipped |
| `VIRUSTOTAL_API_KEY` | VirusTotal threat intel | 500 req/day free | Skipped |
| `URLSCAN_API_KEY` | URLScan.io website analysis | 100 scans/day free; works without key for searches | Optional (search without key) |
| `INTELX_API_KEY` | Intelligence X dark web/breach | Paid | Skipped |

Modules requiring **no keys at all** (work out of the box):
Email Validation · Gravatar · Username Search (50+ sites) · WHOIS · DNS · SSL · HTTP Headers · Subdomain Enumeration · IP Geolocation · Reverse IP/ASN · Shodan InternetDB · Phone Intelligence · DuckDuckGo Dorking · Wayback Machine · URLScan.io (search mode)

---

## Using the Interface

### 1. Run an investigation
Type any identifier into the search bar on the home page. ICU auto-detects the type (you can override with the type chips below the input). Click **Search** — you're redirected to `/results` and modules start streaming results live.

### 2. Pivot on a finding
The **right panel** on the results page lists every entity ICU has discovered, grouped by type with a count badge. Click any entity to launch a new linked investigation. The pivot becomes a child node of the current investigation in the left sidebar.

### 3. Enable recursive mode
Toggle **Recursive mode** in the right panel (or on the home page before searching). Configure:
- **Depth** — how many levels of pivots to chase (1, 2, or 3)
- **Breadth** — how many entities to pivot on per investigation (2, 3, 5, or 10)

When an investigation completes, ICU automatically picks the top *breadth* discovered entities and launches sub-investigations recursively, tracking visited entities to prevent loops.

### 4. Navigate the investigation graph
- **Left sidebar** — chronological list of all investigations with parent → child indentation; click to switch view
- **`/graph` page** — full tree visualization with module counts, entity counts, and durations per node
- **Per-investigation export** — JSON download with all module results + discovered entities

### 5. Persist & resume
All investigations are saved to `localStorage` (`icu-investigations` key). Reload the tab and your full session is restored. The "Clear all" button in the sidebar wipes the local store.

---

## Architecture

### Backend (`backend/app/`)

```
main.py                  FastAPI app, CORS, router mount
core/
  config.py              pydantic-settings Settings (env / API keys)
  search_engine.py       Fan-out orchestrator: detect → schedule → SSE-stream
models/search.py         Pydantic: SearchRequest, ModuleResult, QueryType, detect_query_type
api/v1/endpoints/
  search.py              POST /api/v1/search → StreamingResponse (SSE)
  health.py              GET /api/v1/health
modules/
  base.py                BaseModule ABC — name, category, applicable_to, execute()
  email_validation.py    Format + MX + disposable + role-account detection
  gravatar.py            Gravatar profile + avatar by email MD5
  hibp.py                HaveIBeenPwned v3 breach lookup
  dehashed.py            Dehashed breach search (email/username/phone/name)
  username_checker.py    Concurrent HTTP probe across 50+ platforms
  whois_lookup.py        python-whois RDAP lookup
  dns_records.py         A/AAAA/MX/NS/TXT/CNAME/SOA/CAA via dnspython
  ssl_certificate.py     Certificate CN, SANs, issuer, validity dates
  http_headers.py        Security header audit (HSTS, CSP, X-Frame, etc.)
  subdomain_enum.py      crt.sh certificate transparency log query
  wayback_machine.py     Wayback Machine CDX API — snapshot history
  urlscan_io.py          URLScan.io — website screenshot + threat verdict
  virustotal.py          VirusTotal — multi-engine threat analysis
  ip_geolocation.py      ip-api.com geo + IPInfo augmentation
  reverse_ip.py          rDNS + BGP/ASN via bgpview.io
  shodan_ip.py           Shodan InternetDB (free) → full API fallback
  abuseipdb.py           AbuseIPDB confidence score + recent reports
  phone_lookup.py        libphonenumber: format/carrier/region/timezone
  search_dorking.py      DuckDuckGo dorking with per-type query templates
  hunter_io.py           Hunter.io domain email discovery + email verifier
  intelx.py             Intelligence X — dark web / breach / paste search
```

### Frontend (`frontend/src/`)

```
main.jsx                 React 18 root with BrowserRouter
App.jsx                  Route table: / /results /graph /about
index.css                Tailwind + custom utility classes
utils/
  queryDetector.js       Client-side type detection (mirrors backend)
  entityExtractor.js     Recursive walk of result data → typed entity list
store/
  investigationStore.js  Zustand store w/ localStorage persist;
                         multi-investigation graph; SSE handlers; recursive config
hooks/
  useSearch.js           POST /api/v1/search → SSE reader → store dispatch;
                         pivot() & recursive auto-pivot orchestration
components/
  Layout.jsx             Top nav + collapsible sidebar
  Sidebar.jsx            Investigation history tree (parent → child indented)
  SearchBar.jsx          Input + type chip override + auto-detected type badge
  ResultCard.jsx         Expandable card: parsed view + raw JSON + copy button
  LoadingProgress.jsx    Live progress bar with glow animation
  EntityPanel.jsx        Right-side discovered entities, grouped & filterable
  EntityBadge.jsx        Clickable typed entity → pivot
  RecursiveControls.jsx  Toggle + depth/breadth selectors
pages/
  Home.jsx               Hero + search + capabilities grid + recursive controls
  Results.jsx            3-column: results main + sticky entities sidebar
  Graph.jsx              Full investigation tree visualization with stats
  About.jsx              Project overview + how-to-run reference
  Batch.jsx              Batch investigation — up to 50 targets, CSV import, JSON export
```

### SSE Streaming Contract

```
POST /api/v1/search   { query, query_type }
  ↓ text/event-stream

event: session_start
data: { query, detected_type, module_count }

event: module_result     ModuleResult (status: "success", data: {...})
event: module_error      ModuleResult (status: "error",   error: "...")
event: module_skipped    ModuleResult (status: "skipped", error: "API key not configured")

event: progress
data: { completed, total, percent }

event: done
data: { total_modules, successful, failed, duration }
```

The frontend parses these in `hooks/useSearch.js` via a `ReadableStream` reader and routes each to a per-investigation handler in the Zustand store.

### Additional API Endpoints

```
POST /api/v1/batch    { queries: [{query, query_type}] }   → text/event-stream
  ↓ Streams batch_start → target_start → module_result/error/skipped
    → target_progress → target_done → batch_done
  Supports up to 50 targets, runs investigations sequentially.

POST /api/v1/report   { investigation: <investigation object> }  → text/html
  Returns a self-contained, printable HTML report of the investigation.
  Can be opened in browser and printed to PDF.
```

### Recursive Investigation Flow

```
1. User runs initial search                      (createInvestigation, parentId=null)
2. SSE results stream in                         (onModuleResult per module)
3. Per module, entities are extracted            (extractEntities scans nested data)
4. Investigation completes (event: done)         (onDone marks streamStatus="done")
5. If recursive mode enabled:
   a. Aggregate all discovered entities          (selectInvestigationEntities)
   b. Filter to unvisited, pivotable types       (recursive.visited dedupe)
   c. Take top `breadth` entities                (configurable 2-10)
   d. For each, createInvestigation(parentId=current)
   e. Stream → repeat recursively up to `depth`  (configurable 1-3)
```

---

## Adding a New Module

1. Create `backend/app/modules/my_source.py`:
   ```python
   from app.modules.base import BaseModule
   from app.models.search import ModuleResult, ModuleStatus, QueryType

   class MySourceModule(BaseModule):
       name = "My Source"
       category = "email"  # or breach, domain, ip, phone, username, osint
       applicable_to = [QueryType.EMAIL]

       async def run(self, query: str, query_type: QueryType) -> ModuleResult:
           # ... do work ...
           return ModuleResult(
               module=self.name, category=self.category,
               status=ModuleStatus.SUCCESS, data={...},
           )
   ```
2. Register in `backend/app/core/search_engine.py`:
   ```python
   from app.modules.my_source import MySourceModule
   ALL_MODULES = [..., MySourceModule()]
   ```
3. That's it — the dispatcher auto-picks it up for the declared `applicable_to` query types. The frontend renders it generically based on `category`.

---

## Project Structure

```
ICU/
├── backend/                 FastAPI service
│   ├── app/
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                React + Vite + Tailwind SPA
│   ├── src/
│   ├── package.json
│   ├── Dockerfile
│   └── nginx.conf
├── .env.example             Template for backend/.env
├── docker-compose.yml       Full stack (SSE-compatible nginx proxy)
├── CLAUDE.md                Guidance for Claude Code sessions
└── README.md
```

---

## Scope & Ethics

ICU is an **academic / proof-of-concept** project. The tooling queries publicly available data sources and aggregates results that any operator could collect manually. Use only on:
- Your own accounts and infrastructure (privacy self-audit)
- Targets with explicit written authorization (penetration tests, threat-intel engagements)
- Public figures in a journalism or academic-research context
- CTF / training environments

Do not use ICU for harassment, doxxing, unauthorized surveillance, or any activity that violates applicable laws or platform terms of service.

---

## Roadmap

- [ ] Persistence backend (SQLite) for cross-device investigation sharing
- [ ] Investigation diffing (re-run a query, highlight what changed)
- [ ] Plugin / module marketplace
- [ ] Tauri desktop shell for cross-platform offline use
- [ ] React Native mobile companion (read-only session viewer)
- [ ] WebSocket-based collaborative investigation sessions
- [ ] OpenSanctions / PEP screening module
- [ ] DNS history & passive DNS module
- [ ] Wayback Machine snapshot retrieval

---

## License

See `LICENSE`.
