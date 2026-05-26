import { ExternalLink, Eye, Github, Zap, Network, Database, Shield } from 'lucide-react'

const SECTIONS = [
  {
    icon: Eye,
    title: 'What ICU does',
    body: (
      <p>
        A single query — an email, username, IP, domain, phone number, or full name — is
        fanned out across <strong className="text-gray-200">15+ OSINT modules</strong> that
        run concurrently. Each module's result streams back live via Server-Sent Events,
        so the UI fills in incrementally without waiting on the slowest source.
      </p>
    ),
  },
  {
    icon: Zap,
    title: 'Recursive pivoting',
    body: (
      <p>
        Every discoverable entity ICU finds — a username inside a Gravatar response,
        a registrant email in a WHOIS record, an IP in a subdomain enumeration —
        becomes a one-click pivot into a new linked investigation. Toggle
        <span className="font-mono text-accent"> recursive mode </span>
        and ICU walks the entity graph automatically up to your configured depth and breadth.
      </p>
    ),
  },
  {
    icon: Network,
    title: 'Investigation graph',
    body: (
      <p>
        All investigations from a session are linked in a parent → child tree.
        The <span className="font-mono text-accent">/graph</span> page visualizes
        the pivot chain so you can navigate between related queries, see which
        entity led to which finding, and trace the full investigative path.
      </p>
    ),
  },
  {
    icon: Database,
    title: 'Data sources',
    body: (
      <p>
        Most modules use free/no-key data sources (crt.sh, ip-api.com,
        bgpview.io, Shodan InternetDB, DuckDuckGo, libphonenumber, direct HTTP probes).
        Paid integrations (HaveIBeenPwned, Dehashed, AbuseIPDB, Shodan full API)
        activate automatically when their API key is present in
        <span className="font-mono text-accent"> backend/.env</span>.
      </p>
    ),
  },
  {
    icon: Shield,
    title: 'Scope & ethics',
    body: (
      <p>
        ICU is an academic / proof-of-concept project. Only investigate targets
        you are authorized to research — your own accounts, your own
        infrastructure, public figures in a journalism / research context, or
        scoped pentest engagements. The platform queries publicly available data sources only.
      </p>
    ),
  },
]

export default function About() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="flex items-center gap-3 mb-2">
        <Eye className="w-6 h-6 text-accent" />
        <h1 className="font-mono text-2xl font-bold text-gray-100 tracking-wider">ICU</h1>
        <span className="text-muted font-mono text-sm">/ I See You</span>
      </div>
      <p className="text-muted text-sm mb-10 font-mono">
        Open-source intelligence aggregation · academic / PoC
      </p>

      <div className="space-y-6">
        {SECTIONS.map(({ icon: Icon, title, body }) => (
          <section key={title} className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Icon className="w-4 h-4 text-accent" />
              <h2 className="font-mono text-sm font-semibold text-gray-100 uppercase tracking-wider">{title}</h2>
            </div>
            <div className="text-sm text-gray-300 leading-relaxed">{body}</div>
          </section>
        ))}
      </div>

      <div className="mt-10 card p-5">
        <h2 className="font-mono text-sm font-semibold text-gray-100 uppercase tracking-wider mb-3">
          How to run
        </h2>
        <div className="space-y-4 text-sm font-mono">
          <div>
            <div className="text-muted mb-1 text-xs"># Backend</div>
            <pre className="bg-surface rounded p-3 text-xs overflow-x-auto border border-border">
{`cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env   # add API keys
uvicorn app.main:app --reload --port 8000`}
            </pre>
          </div>
          <div>
            <div className="text-muted mb-1 text-xs"># Frontend</div>
            <pre className="bg-surface rounded p-3 text-xs overflow-x-auto border border-border">
{`cd frontend
npm install
npm run dev   # http://localhost:5173`}
            </pre>
          </div>
          <div>
            <div className="text-muted mb-1 text-xs"># Or — full Docker stack</div>
            <pre className="bg-surface rounded p-3 text-xs overflow-x-auto border border-border">
{`cp .env.example backend/.env
docker-compose up --build`}
            </pre>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-center gap-4 text-xs font-mono text-muted">
        <a
          href="https://github.com/daturadev/ICU"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 hover:text-accent transition-colors"
        >
          <Github className="w-3.5 h-3.5" />
          Source
          <ExternalLink className="w-3 h-3" />
        </a>
        <span className="text-border">·</span>
        <a
          href="/api/docs"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 hover:text-accent transition-colors"
        >
          API docs
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  )
}
