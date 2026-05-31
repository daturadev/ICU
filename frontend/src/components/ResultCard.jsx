import { useState } from 'react'
import {
  ChevronDown, ChevronRight, CheckCircle2, XCircle,
  SkipForward, Loader2, Copy, Check,
} from 'lucide-react'

const STATUS_CONFIG = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-success',
    badgeClass: 'text-success bg-success/10 border-success/30',
    label: 'FOUND',
  },
  error: {
    icon: XCircle,
    iconClass: 'text-danger',
    badgeClass: 'text-danger bg-danger/10 border-danger/30',
    label: 'ERROR',
  },
  skipped: {
    icon: SkipForward,
    iconClass: 'text-muted',
    badgeClass: 'text-muted bg-white/5 border-border',
    label: 'SKIPPED',
  },
  running: {
    icon: Loader2,
    iconClass: 'text-accent animate-spin',
    badgeClass: 'text-accent bg-accent/10 border-accent/30',
    label: 'RUNNING',
  },
}

const CATEGORY_COLORS = {
  email:    'text-violet-400',
  breach:   'text-danger',
  domain:   'text-emerald-400',
  ip:       'text-orange-400',
  phone:    'text-yellow-400',
  username: 'text-accent',
  osint:    'text-pink-400',
}

function JsonViewer({ data, depth = 0 }) {
  const indent = depth * 16

  if (data === null || data === undefined) {
    return <span className="text-muted">null</span>
  }
  if (typeof data === 'boolean') {
    return <span className="json-boolean">{data.toString()}</span>
  }
  if (typeof data === 'number') {
    return <span className="json-number">{data}</span>
  }
  if (typeof data === 'string') {
    if (data.startsWith('http')) {
      return (
        <a href={data} target="_blank" rel="noopener noreferrer" className="json-string underline hover:text-accent">
          "{data}"
        </a>
      )
    }
    return <span className="json-string">"{data}"</span>
  }
  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="text-muted">[]</span>
    return (
      <div>
        {data.map((item, i) => (
          <div key={i} style={{ paddingLeft: indent + 16 }} className="py-0.5">
            <span className="text-border mr-2">-</span>
            <JsonViewer data={item} depth={depth + 1} />
          </div>
        ))}
      </div>
    )
  }
  if (typeof data === 'object') {
    return (
      <div>
        {Object.entries(data).map(([k, v]) => (
          <div key={k} style={{ paddingLeft: indent + 16 }} className="py-0.5 flex flex-wrap gap-x-2">
            <span className="json-key shrink-0">{k}:</span>
            <JsonViewer data={v} depth={depth + 1} />
          </div>
        ))}
      </div>
    )
  }
  return <span className="text-gray-300">{String(data)}</span>
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button onClick={copy} className="p-1 hover:text-accent transition-colors text-muted">
      {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  )
}

export default function ResultCard({ name, status = 'running', category, data, error, duration }) {
  const [expanded, setExpanded] = useState(status === 'success' || status === 'error')
  const [rawJson, setRawJson] = useState(false)

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.running
  const StatusIcon = cfg.icon
  const catColor = CATEGORY_COLORS[category] || 'text-muted'

  const hasData = data && Object.keys(data).length > 0

  return (
    <div className={`card overflow-hidden transition-all duration-200 ${
      status === 'running' ? 'border-accent/30' : ''
    }`}>
      <button
        className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
        disabled={status === 'running'}
      >
        <StatusIcon className={`w-4 h-4 shrink-0 ${cfg.iconClass}`} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-medium text-gray-100 truncate">{name}</span>
            <span className={`text-xs font-mono ${catColor}`}>[{category}]</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {duration > 0 && (
            <span className="text-xs font-mono text-muted hidden sm:block">{duration}s</span>
          )}
          <span className={`badge border ${cfg.badgeClass}`}>{cfg.label}</span>
          {status !== 'running' && (
            expanded
              ? <ChevronDown className="w-4 h-4 text-muted" />
              : <ChevronRight className="w-4 h-4 text-muted" />
          )}
        </div>
      </button>

      {expanded && status !== 'running' && (
        <div className="border-t border-border px-4 py-3">
          {status === 'error' && error && (
            <p className="text-danger text-sm font-mono">{error}</p>
          )}
          {status === 'skipped' && error && (
            <p className="text-muted text-sm font-mono">{error}</p>
          )}
          {hasData && (
            <>
              <div className="flex items-center justify-between mb-3">
                <div className="flex gap-2">
                  <button
                    onClick={() => setRawJson(false)}
                    className={`text-xs font-mono px-2 py-1 rounded transition-colors ${
                      !rawJson ? 'text-accent bg-accent/10' : 'text-muted hover:text-gray-300'
                    }`}
                  >
                    Parsed
                  </button>
                  <button
                    onClick={() => setRawJson(true)}
                    className={`text-xs font-mono px-2 py-1 rounded transition-colors ${
                      rawJson ? 'text-accent bg-accent/10' : 'text-muted hover:text-gray-300'
                    }`}
                  >
                    Raw JSON
                  </button>
                </div>
                <CopyButton text={JSON.stringify(data, null, 2)} />
              </div>

              <div className="bg-surface rounded-lg p-3 text-xs font-mono overflow-auto max-h-96">
                {rawJson ? (
                  <pre className="text-gray-300 whitespace-pre-wrap break-all">
                    {JSON.stringify(data, null, 2)}
                  </pre>
                ) : (
                  <JsonViewer data={data} />
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
