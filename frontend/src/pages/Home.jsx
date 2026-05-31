import { Eye, Mail, Globe, Wifi, Phone, User, Hash, Zap, Network, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import SearchBar from '../components/SearchBar'
import RecursiveControls from '../components/RecursiveControls'
import { useSearch } from '../hooks/useSearch'
import { useInvestigationStore, selectInvestigationRoots } from '../store/investigationStore'

const CAPABILITIES = [
  { icon: Mail,  label: 'Email',    desc: 'Breach data, MX validation, Gravatar profile, role-account detection' },
  { icon: Hash,  label: 'Username', desc: '50+ platforms checked concurrently (GitHub, social, dev tools, etc.)' },
  { icon: Globe, label: 'Domain',   desc: 'WHOIS, DNS records, SSL cert, subdomains via CT logs, HTTP headers' },
  { icon: Wifi,  label: 'IP',       desc: 'Geolocation, ASN/BGP, reverse DNS, Shodan, abuse reports' },
  { icon: Phone, label: 'Phone',    desc: 'Carrier, line type, timezone, country, geographic region' },
  { icon: User,  label: 'Name',     desc: 'Search-engine intelligence, social media discovery, public records' },
]

const EXAMPLES = [
  { value: 'elon@x.com',          label: 'Email' },
  { value: 'torvalds',            label: 'Username' },
  { value: 'github.com',          label: 'Domain' },
  { value: '8.8.8.8',             label: 'IP' },
  { value: '+1 650 253 0000',     label: 'Phone' },
]

export default function Home() {
  const { runSearch } = useSearch()
  const roots = useInvestigationStore(selectInvestigationRoots)
  const setCurrent = useInvestigationStore((s) => s.setCurrentInvestigation)

  return (
    <div className="px-4 py-12 max-w-5xl mx-auto">
      {/* Hero */}
      <div className="text-center mb-10">
        <div className="flex items-center justify-center gap-3 mb-3">
          <Eye className="w-10 h-10 text-accent" />
          <h1 className="text-5xl font-mono font-bold tracking-widest text-gray-100">ICU</h1>
        </div>
        <p className="text-muted text-lg font-mono">
          Open-source intelligence, aggregated and recursive.
        </p>
        <p className="text-border text-sm font-mono mt-1">
          Academic / PoC · For authorized research only
        </p>
      </div>

      {/* Search */}
      <div className="flex flex-col items-center mb-8">
        <SearchBar onSearch={runSearch} />

        <div className="mt-4 flex flex-wrap gap-2 justify-center max-w-2xl">
          <span className="text-xs text-border font-mono mr-1 self-center">Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.value}
              onClick={() => runSearch(ex.value)}
              className="text-xs font-mono px-3 py-1 rounded border border-border text-muted
                         hover:border-accent/50 hover:text-accent transition-colors"
              title={ex.label}
            >
              {ex.value}
            </button>
          ))}
        </div>
      </div>

      {/* Recursive controls + recent investigations */}
      <div className="grid sm:grid-cols-2 gap-4 mb-12">
        <RecursiveControls />

        <div className="card p-3 flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <History className="w-4 h-4 text-muted" />
            <span className="font-mono text-xs font-semibold text-gray-200 uppercase tracking-wider">
              Recent
            </span>
            {roots.length > 0 && (
              <Link to="/graph" className="ml-auto flex items-center gap-1 text-[11px] font-mono text-muted hover:text-accent">
                <Network className="w-3 h-3" />
                Graph
              </Link>
            )}
          </div>
          {roots.length === 0 ? (
            <p className="text-xs text-muted font-mono text-center py-4">
              Your investigation history will appear here.
            </p>
          ) : (
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {roots.slice(0, 5).map((inv) => (
                <Link
                  key={inv.id}
                  to="/results"
                  onClick={() => setCurrent(inv.id)}
                  className="block px-2 py-1.5 rounded hover:bg-white/5 transition-colors group"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-muted uppercase shrink-0">
                      {inv.queryType}
                    </span>
                    <span className="font-mono text-xs text-gray-200 truncate group-hover:text-accent">
                      {inv.query}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Capabilities grid */}
      <div>
        <h2 className="font-mono text-sm font-semibold text-muted uppercase tracking-wider mb-3 text-center">
          Modules
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {CAPABILITIES.map(({ icon: Icon, label, desc }) => (
            <div key={label} className="card p-4 hover:border-accent/30 transition-colors group">
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-4 h-4 text-accent group-hover:text-cyan-300 transition-colors" />
                <span className="font-mono text-sm font-semibold text-gray-200">{label}</span>
              </div>
              <p className="text-xs text-muted leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pivot feature highlight */}
      <div className="mt-10 card p-5 text-center bg-gradient-to-br from-panel to-accent/[0.03] border-accent/20">
        <Zap className="w-6 h-6 text-accent mx-auto mb-2" />
        <h3 className="font-mono text-base font-semibold text-gray-100 mb-1">Recursive Investigations</h3>
        <p className="text-sm text-muted max-w-xl mx-auto">
          Every entity ICU discovers — emails, usernames, IPs, domains — becomes a one-click
          pivot into a new investigation. Enable recursive mode above to do it automatically.
        </p>
      </div>
    </div>
  )
}
