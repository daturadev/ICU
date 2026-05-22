import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download } from 'lucide-react'
import { useInvestigationStore } from '../store/investigationStore'
import { useSearch } from '../hooks/useSearch'
import { TYPE_META } from '../utils/queryDetector'
import SearchBar from '../components/SearchBar'
import ResultCard from '../components/ResultCard'
import LoadingProgress from '../components/LoadingProgress'

const CATEGORY_ORDER = ['breach', 'email', 'username', 'domain', 'ip', 'phone', 'osint']

export default function Results() {
  const navigate = useNavigate()
  const { runSearch } = useSearch()
  const {
    query,
    detectedType,
    modules,
    progress,
    sessionMeta,
    streamStatus,
  } = useInvestigationStore()

  // Redirect if no active session
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    if (!query && !sessionMeta) {
      navigate('/')
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const moduleEntries = Object.entries(modules)

  // Sort by category order, then alphabetically
  const sorted = [...moduleEntries].sort(([, a], [, b]) => {
    const ai = CATEGORY_ORDER.indexOf(a.category ?? '')
    const bi = CATEGORY_ORDER.indexOf(b.category ?? '')
    if (ai !== bi) return ai - bi
    return 0
  })

  const exportResults = () => {
    const payload = {
      query,
      detected_type: detectedType,
      timestamp: new Date().toISOString(),
      results: Object.fromEntries(
        Object.entries(modules).map(([k, v]) => [k, v])
      ),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `icu-${query.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const typeMeta = detectedType ? TYPE_META[detectedType] : null

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h2 className="font-mono text-xl font-bold text-gray-100 break-all">{query}</h2>
              {typeMeta && (
                <span className={`badge border ${typeMeta.color}`}>{typeMeta.label}</span>
              )}
            </div>
            <p className="text-xs text-muted font-mono">
              {sessionMeta?.module_count ?? '—'} modules scheduled
            </p>
          </div>

          <div className="flex items-center gap-3">
            {streamStatus === 'done' && (
              <button
                onClick={exportResults}
                className="flex items-center gap-2 text-xs font-mono px-3 py-2 rounded border border-border text-muted hover:border-accent hover:text-accent transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        {(streamStatus === 'streaming' || streamStatus === 'done') && (
          <div className="mt-4">
            <LoadingProgress
              completed={progress.completed}
              total={progress.total}
              percent={progress.percent}
              streamStatus={streamStatus}
            />
          </div>
        )}

        {streamStatus === 'error' && (
          <div className="mt-4 p-3 rounded-lg bg-danger/10 border border-danger/30 text-danger text-sm font-mono">
            Connection error. The backend may be unreachable.
          </div>
        )}
      </div>

      {/* New search */}
      <div className="mb-8">
        <SearchBar onSearch={runSearch} loading={streamStatus === 'streaming'} />
      </div>

      {/* Results grid */}
      {sorted.length > 0 ? (
        <div className="space-y-2">
          {sorted.map(([name, mod]) => (
            <ResultCard
              key={name}
              name={name}
              status={mod.status}
              category={mod.category}
              data={mod.data}
              error={mod.error}
              duration={mod.duration}
            />
          ))}
        </div>
      ) : streamStatus === 'streaming' ? (
        <div className="text-center py-16 text-muted font-mono text-sm">
          <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin mx-auto mb-4" />
          Initializing modules...
        </div>
      ) : null}
    </div>
  )
}
