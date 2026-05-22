import { Eye, Mail, Globe, Wifi, Phone, User, Hash } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import { useSearch } from '../hooks/useSearch'
import { useInvestigationStore } from '../store/investigationStore'

const CAPABILITIES = [
  { icon: Mail,  label: 'Email',    desc: 'Breach data, MX validation, Gravatar profile' },
  { icon: Hash,  label: 'Username', desc: '50+ platforms checked simultaneously' },
  { icon: Globe, label: 'Domain',   desc: 'WHOIS, DNS, SSL, subdomains, headers' },
  { icon: Wifi,  label: 'IP',       desc: 'Geolocation, ASN, Shodan, AbuseIPDB' },
  { icon: Phone, label: 'Phone',    desc: 'Carrier, line type, timezone, location' },
  { icon: User,  label: 'Name',     desc: 'Search intelligence and social discovery' },
]

const EXAMPLES = [
  'elon@x.com',
  'torvalds',
  'github.com',
  '8.8.8.8',
  '+1 650 253 0000',
  'John Smith',
]

export default function Home() {
  const { runSearch } = useSearch()
  const streamStatus = useInvestigationStore((s) => s.streamStatus)

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-112px)] px-4 py-16">
      {/* Hero */}
      <div className="text-center mb-12">
        <div className="flex items-center justify-center gap-3 mb-4">
          <Eye className="w-10 h-10 text-accent" />
          <h1 className="text-5xl font-mono font-bold tracking-widest text-gray-100">ICU</h1>
        </div>
        <p className="text-muted text-lg font-mono">
          Open-source intelligence, aggregated.
        </p>
        <p className="text-border text-sm font-mono mt-1">
          Academic / PoC · For authorized research only
        </p>
      </div>

      {/* Search */}
      <SearchBar
        onSearch={runSearch}
        loading={streamStatus === 'streaming'}
      />

      {/* Examples */}
      <div className="mt-6 flex flex-wrap gap-2 justify-center max-w-2xl">
        <span className="text-xs text-border font-mono mr-1">Try:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            onClick={() => runSearch(ex)}
            className="text-xs font-mono px-3 py-1 rounded border border-border text-muted
                       hover:border-accent/50 hover:text-accent transition-colors"
          >
            {ex}
          </button>
        ))}
      </div>

      {/* Capabilities grid */}
      <div className="mt-16 grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl w-full">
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
  )
}
