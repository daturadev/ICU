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

| Path | Role |
|---|---|
| `store/investigationStore.js` | Zustand store — all SSE event handlers, per-module result state |
| `hooks/useSearch.js` | Calls `POST /api/v1/search`, drives SSE reader loop, dispatches to store, navigates to `/results` |
| `utils/queryDetector.js` | Client-side query type detection (mirrors backend logic) |
| `pages/Home.jsx` | Landing page with `SearchBar`, capability grid, example queries |
| `pages/Results.jsx` | Streaming results page — progress bar, `ResultCard` per module, JSON export |
| `components/ResultCard.jsx` | Expandable card with parsed view + raw JSON toggle + copy button |

## API Keys

All keys live in `backend/.env` (copy from `.env.example`). Modules without their key configured return `status: "skipped"` rather than failing.

- **Free / no key required:** Email Validation, DNS, WHOIS, SSL, HTTP Headers, Subdomain Enum (crt.sh), IP Geolocation (ip-api.com), Reverse IP/ASN (bgpview.io), Shodan InternetDB, Phone (libphonenumber), Username (HTTP probes), DuckDuckGo dorking, Gravatar
- **Key required:** HIBP (`HIBP_API_KEY`), Dehashed (`DEHASHED_EMAIL` + `DEHASHED_API_KEY`), AbuseIPDB (`ABUSEIPDB_API_KEY`), Shodan full API (`SHODAN_API_KEY`), IPInfo (`IPINFO_TOKEN`)
