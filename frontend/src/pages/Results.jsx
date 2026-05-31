import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, ChevronUp, FileText } from 'lucide-react'
import {
  useInvestigationStore,
  selectCurrent,
  selectInvestigationEntities,
} from '../store/investigationStore'
import { useSearch } from '../hooks/useSearch'
import { TYPE_META } from '../utils/queryDetector'
import SearchBar from '../components/SearchBar'
import ResultCard from '../components/ResultCard'
import LoadingProgress from '../components/LoadingProgress'
import EntityPanel from '../components/EntityPanel'
import RecursiveControls from '../components/RecursiveControls'

const CATEGORY_ORDER = ['breach', 'email', 'username', 'domain', 'ip', 'phone', 'osint']

export default function Results() {
  const navigate = useNavigate()
  const { runSearch, pivot } = useSearch()
  const current = useInvestigationStore(selectCurrent)
  const entities = useInvestigationStore((s) => selectInvestigationEntities(selectCurrent(s)))

  useEffect(() => {
    if (!current) navigate('/')
  }, [current, navigate])

  const sorted = useMemo(() => {
    if (!current) return []
    return Object.entries(current.modules).sort(([, a], [, b]) => {
      const ai = CATEGORY_ORDER.indexOf(a.category ?? '')
      const bi = CATEGORY_ORDER.indexOf(b.category ?? '')
      if (ai !== bi) return ai - bi
      return 0
    })
  }, [current?.modules])

  if (!current) return null

  const exportResults = () => {
    const payload = {
      query: current.query,
      detected_type: current.queryType,
      timestamp: new Date(current.startedAt).toISOString(),
      duration_ms: current.durationMs,
      parent_entity: current.parentEntity,
      modules: Object.fromEntries(
        Object.entries(current.modules).map(([k, v]) => {
          const { entities: _e, ...rest } = v
          return [k, rest]
        })
      ),
      discovered_entities: entities.map(({ sources, fields, ...rest }) => ({
        ...rest,
        source_count: sources.length,
      })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `icu-${current.query.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const onPivot = (entity) => pivot(entity, current.id)

  const downloadReport = async () => {
    try {
      const resp = await fetch('/api/v1/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ investigation: current }),
      })
      const html = await resp.text()
      const blob = new Blob([html], { type: 'text/html' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `icu-report-${current.query.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}.html`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Report generation failed:', err)
    }
  }

  const onPivotAll = async () => {
    // Sequential to avoid hammering downstream APIs
    for (const e of entities.slice(0, 5)) {
      await pivot(e, current.id)
    }
  }

  const typeMeta = current.queryType ? TYPE_META[current.queryType] : null

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 px-4 py-6 max-w-[1600px] mx-auto">
      <div className="min-w-0">
        {/* Investigation header */}
        <div className="mb-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0 flex-1">
              {current.parentEntity && (
                <div className="flex items-center gap-1 text-[11px] font-mono text-muted mb-1">
                  <ChevronUp className="w-3 h-3" />
                  pivoted from {current.parentEntity.type}
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-mono text-xl font-bold text-gray-100 break-all">
                  {current.query}
                </h2>
                {typeMeta && (
                  <span className={`badge border ${typeMeta.color}`}>{typeMeta.label}</span>
                )}
              </div>
              <p className="text-[11px] text-muted font-mono mt-1">
                {current.sessionMeta?.module_count ?? '—'} modules ·
                {current.streamStatus === 'done' && current.durationMs
                  ? ` ${(current.durationMs / 1000).toFixed(1)}s`
                  : ' running'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={downloadReport}
                disabled={current.streamStatus !== 'done'}
                className="flex items-center gap-2 text-xs font-mono px-3 py-2 rounded border border-border text-muted
                           hover:border-accent hover:text-accent transition-colors
                           disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FileText className="w-3.5 h-3.5" />
                Report
              </button>
              <button
                onClick={exportResults}
                disabled={current.streamStatus !== 'done'}
                className="flex items-center gap-2 text-xs font-mono px-3 py-2 rounded border border-border text-muted
                           hover:border-accent hover:text-accent transition-colors
                           disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            </div>
          </div>

          {(current.streamStatus === 'streaming' || current.streamStatus === 'done') && (
            <div className="mt-3">
              <LoadingProgress
                completed={current.progress.completed}
                total={current.progress.total}
                percent={current.progress.percent}
                streamStatus={current.streamStatus}
              />
            </div>
          )}

          {current.streamStatus === 'error' && (
            <div className="mt-3 p-3 rounded-lg bg-danger/10 border border-danger/30 text-danger text-sm font-mono">
              Connection error. Try re-running the investigation.
            </div>
          )}
        </div>

        {/* New search bar */}
        <div className="mb-4">
          <SearchBar onSearch={runSearch} loading={current.streamStatus === 'streaming'} />
        </div>

        {/* Results */}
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
        ) : current.streamStatus === 'streaming' ? (
          <div className="text-center py-16 text-muted font-mono text-sm">
            <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin mx-auto mb-4" />
            Initializing modules...
          </div>
        ) : null}
      </div>

      {/* Right sidebar: entities + recursive controls */}
      <aside className="xl:sticky xl:top-20 xl:self-start space-y-3 xl:max-h-[calc(100vh-6rem)]">
        <RecursiveControls compact />
        <div className="xl:max-h-[60vh]">
          <EntityPanel
            entities={entities}
            onPivot={onPivot}
            onPivotAll={entities.length > 0 ? onPivotAll : null}
          />
        </div>
      </aside>
    </div>
  )
}
