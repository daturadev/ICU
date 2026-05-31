import { useState, useRef, useCallback } from 'react'
import {
  Layers, Plus, Trash2, Upload, Play, StopCircle,
  CheckCircle2, XCircle, Loader2, Download, ChevronDown, ChevronRight,
} from 'lucide-react'
import { TYPE_META } from '../utils/queryDetector'

const STATUS_ICON = {
  pending:   { Icon: Loader2,      cls: 'text-muted',    label: 'Pending' },
  running:   { Icon: Loader2,      cls: 'text-accent animate-spin', label: 'Running' },
  done:      { Icon: CheckCircle2, cls: 'text-success',  label: 'Done' },
  error:     { Icon: XCircle,      cls: 'text-danger',   label: 'Error' },
}

function TargetRow({ target, result, expanded, onToggle }) {
  const status = result?.status ?? 'pending'
  const { Icon, cls, label } = STATUS_ICON[status]

  const successCount = Object.values(result?.modules ?? {}).filter(m => m.status === 'success').length
  const errorCount = Object.values(result?.modules ?? {}).filter(m => m.status === 'error').length
  const skippedCount = Object.values(result?.modules ?? {}).filter(m => m.status === 'skipped').length
  const total = Object.keys(result?.modules ?? {}).length
  const typeMeta = target.detectedType ? TYPE_META[target.detectedType] : null

  return (
    <div className="border border-border rounded mb-2 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-white/5 transition-colors"
      >
        <Icon className={`w-4 h-4 shrink-0 ${cls}`} />
        <span className="font-mono text-sm text-gray-200 flex-1 truncate">{target.query}</span>
        {typeMeta && (
          <span className={`badge border ${typeMeta.color} text-[10px] shrink-0`}>{typeMeta.label}</span>
        )}
        {result && (
          <div className="flex items-center gap-2 text-xs font-mono shrink-0">
            {successCount > 0 && <span className="text-success">{successCount}✓</span>}
            {errorCount > 0 && <span className="text-danger">{errorCount}✗</span>}
            {skippedCount > 0 && <span className="text-muted">{skippedCount}—</span>}
            {total > 0 && <span className="text-border">/{total}</span>}
            {result.duration && (
              <span className="text-muted">{result.duration.toFixed(1)}s</span>
            )}
          </div>
        )}
        {total > 0 && (
          expanded
            ? <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
            : <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
        )}
      </button>

      {expanded && result?.modules && Object.keys(result.modules).length > 0 && (
        <div className="border-t border-border divide-y divide-border/50">
          {Object.entries(result.modules).map(([name, mod]) => (
            <div key={name} className="px-4 py-2 text-xs font-mono">
              <div className="flex items-center gap-2 mb-1">
                <span className={
                  mod.status === 'success' ? 'text-success' :
                  mod.status === 'error' ? 'text-danger' : 'text-muted'
                }>
                  {mod.status === 'success' ? '✓' : mod.status === 'error' ? '✗' : '—'}
                </span>
                <span className="text-gray-300">{name}</span>
                <span className="text-border ml-auto">{mod.duration?.toFixed(2)}s</span>
              </div>
              {mod.error && <div className="text-danger/80 pl-4">{mod.error}</div>}
              {mod.data && (
                <div className="pl-4 text-muted max-h-32 overflow-y-auto">
                  <pre className="text-[10px] whitespace-pre-wrap break-all">
                    {JSON.stringify(mod.data, null, 2).slice(0, 800)}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Batch() {
  const [queries, setQueries] = useState([{ id: 1, query: '', type: 'auto' }])
  const [nextId, setNextId] = useState(2)
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState({})    // keyed by target index
  const [expanded, setExpanded] = useState({})
  const [batchDone, setBatchDone] = useState(false)
  const [csvError, setCsvError] = useState('')
  const abortRef = useRef(null)
  const fileRef = useRef(null)

  const addRow = () => {
    setQueries(q => [...q, { id: nextId, query: '', type: 'auto' }])
    setNextId(n => n + 1)
  }

  const removeRow = (id) => {
    setQueries(q => q.filter(r => r.id !== id))
  }

  const updateRow = (id, field, value) => {
    setQueries(q => q.map(r => r.id === id ? { ...r, [field]: value } : r))
  }

  const handleCSV = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const lines = ev.target.result.split('\n').map(l => l.trim()).filter(Boolean)
      const parsed = []
      let id = nextId
      for (const line of lines.slice(0, 50)) {
        const parts = line.split(',')
        const query = parts[0].replace(/^["']|["']$/g, '').trim()
        if (query) {
          parsed.push({ id: id++, query, type: 'auto' })
        }
      }
      if (parsed.length === 0) {
        setCsvError('No valid queries found in CSV')
        return
      }
      setCsvError('')
      setQueries(parsed)
      setNextId(id)
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const runBatch = useCallback(async () => {
    const valid = queries.filter(q => q.query.trim())
    if (valid.length === 0) return

    setRunning(true)
    setBatchDone(false)
    setResults({})
    setExpanded({})

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const resp = await fetch('/api/v1/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queries: valid.map(q => ({ query: q.query.trim(), query_type: q.type })),
        }),
        signal: controller.signal,
      })

      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const frames = buffer.split('\n\n')
        buffer = frames.pop() ?? ''

        for (const frame of frames) {
          let event = 'message'
          let data = ''
          for (const line of frame.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7)
            if (line.startsWith('data: ')) data = line.slice(6)
          }
          if (!data) continue

          try {
            const payload = JSON.parse(data)
            const idx = payload.target_index ?? payload.index ?? 0

            if (event === 'target_start') {
              setResults(prev => ({
                ...prev,
                [idx]: { status: 'running', query: payload.query, detectedType: payload.detected_type, modules: {} },
              }))
            } else if (event === 'module_result' || event === 'module_error' || event === 'module_skipped') {
              setResults(prev => {
                const target = prev[idx] ?? { status: 'running', modules: {} }
                return {
                  ...prev,
                  [idx]: {
                    ...target,
                    modules: {
                      ...target.modules,
                      [payload.module]: {
                        status: payload.status,
                        data: payload.data,
                        error: payload.error,
                        duration: payload.duration,
                        category: payload.category,
                      },
                    },
                  },
                }
              })
            } else if (event === 'target_done') {
              setResults(prev => ({
                ...prev,
                [idx]: { ...(prev[idx] ?? {}), status: 'done', duration: payload.duration },
              }))
            } else if (event === 'batch_done') {
              setBatchDone(true)
            }
          } catch (_) { /* malformed frame */ }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Batch error:', err)
      }
    } finally {
      setRunning(false)
    }
  }, [queries])

  const stopBatch = () => {
    abortRef.current?.abort()
    setRunning(false)
  }

  const exportResults = () => {
    const data = Object.entries(results).map(([idx, r]) => ({
      index: Number(idx),
      query: r.query,
      detected_type: r.detectedType,
      status: r.status,
      duration: r.duration,
      modules: r.modules,
    }))
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `icu-batch-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const doneCount = Object.values(results).filter(r => r.status === 'done').length
  const total = queries.filter(q => q.query.trim()).length

  return (
    <div className="px-4 py-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <Layers className="w-6 h-6 text-accent" />
          <h1 className="font-mono text-2xl font-bold text-gray-100">Batch Investigation</h1>
        </div>
        <p className="text-sm text-muted font-mono">
          Investigate up to 50 targets sequentially. Upload a CSV or add queries manually.
        </p>
      </div>

      {/* Query builder */}
      <div className="bg-panel border border-border rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-mono text-muted uppercase tracking-wider">Targets</span>
          <div className="flex gap-2">
            <input
              type="file"
              accept=".csv,.txt"
              ref={fileRef}
              onChange={handleCSV}
              className="hidden"
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={running}
              className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded border border-border
                         text-muted hover:text-gray-200 hover:border-accent/50 transition-colors
                         disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Upload className="w-3 h-3" />
              Import CSV
            </button>
            <button
              onClick={addRow}
              disabled={running || queries.length >= 50}
              className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded border border-border
                         text-muted hover:text-accent hover:border-accent/50 transition-colors
                         disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
        </div>

        {csvError && (
          <div className="mb-3 p-2 rounded bg-danger/10 border border-danger/30 text-danger text-xs font-mono">
            {csvError}
          </div>
        )}

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {queries.map((row, i) => (
            <div key={row.id} className="flex items-center gap-2">
              <span className="text-[10px] text-border font-mono w-5 text-right shrink-0">{i + 1}</span>
              <input
                type="text"
                value={row.query}
                onChange={e => updateRow(row.id, 'query', e.target.value)}
                placeholder="email, domain, IP, username, phone…"
                disabled={running}
                className="flex-1 bg-surface border border-border rounded px-3 py-1.5 text-sm font-mono
                           text-gray-200 placeholder-border focus:outline-none focus:border-accent/60
                           disabled:opacity-60"
              />
              <select
                value={row.type}
                onChange={e => updateRow(row.id, 'type', e.target.value)}
                disabled={running}
                className="bg-surface border border-border rounded px-2 py-1.5 text-xs font-mono
                           text-muted focus:outline-none focus:border-accent/60 disabled:opacity-60"
              >
                <option value="auto">auto</option>
                <option value="email">email</option>
                <option value="domain">domain</option>
                <option value="ip">ip</option>
                <option value="username">username</option>
                <option value="phone">phone</option>
                <option value="name">name</option>
              </select>
              <button
                onClick={() => removeRow(row.id)}
                disabled={running || queries.length <= 1}
                className="text-muted hover:text-danger transition-colors disabled:opacity-30"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-border font-mono">
            {queries.filter(q => q.query.trim()).length} / 50 targets
          </span>
          <div className="flex gap-2">
            {batchDone && (
              <button
                onClick={exportResults}
                className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded border border-border
                           text-muted hover:border-accent hover:text-accent transition-colors"
              >
                <Download className="w-3 h-3" />
                Export JSON
              </button>
            )}
            {running ? (
              <button
                onClick={stopBatch}
                className="flex items-center gap-1.5 text-xs font-mono px-4 py-1.5 rounded
                           bg-danger/20 border border-danger/40 text-danger hover:bg-danger/30 transition-colors"
              >
                <StopCircle className="w-3.5 h-3.5" />
                Stop
              </button>
            ) : (
              <button
                onClick={runBatch}
                disabled={queries.filter(q => q.query.trim()).length === 0}
                className="flex items-center gap-1.5 text-xs font-mono px-4 py-1.5 rounded
                           bg-accent/20 border border-accent/40 text-accent
                           hover:bg-accent/30 transition-colors
                           disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5" />
                Run Batch
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      {(running || batchDone) && total > 0 && (
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs font-mono text-muted mb-1">
            <span>{doneCount} / {total} complete</span>
            {batchDone && <span className="text-success">Batch complete</span>}
          </div>
          <div className="h-1.5 bg-surface rounded-full overflow-hidden border border-border">
            <div
              className="h-full bg-accent rounded-full transition-all duration-300"
              style={{ width: `${total > 0 ? (doneCount / total) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      {/* Results */}
      {Object.keys(results).length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono text-muted uppercase tracking-wider">Results</span>
            <button
              onClick={() => {
                const allKeys = Object.keys(results)
                const anyExpanded = allKeys.some(k => expanded[k])
                const next = {}
                if (!anyExpanded) allKeys.forEach(k => { next[k] = true })
                setExpanded(next)
              }}
              className="text-xs font-mono text-muted hover:text-gray-200 transition-colors"
            >
              {Object.values(expanded).some(Boolean) ? 'Collapse all' : 'Expand all'}
            </button>
          </div>
          {Object.entries(results).map(([idx, result]) => {
            const queryRow = queries.filter(q => q.query.trim())[Number(idx)]
            return (
              <TargetRow
                key={idx}
                target={{ query: result.query ?? queryRow?.query ?? '', detectedType: result.detectedType }}
                result={result}
                expanded={!!expanded[idx]}
                onToggle={() => setExpanded(e => ({ ...e, [idx]: !e[idx] }))}
              />
            )
          })}
        </div>
      )}

      {!running && Object.keys(results).length === 0 && (
        <div className="text-center py-16 text-muted font-mono text-sm border border-border/50 rounded-lg">
          <Layers className="w-10 h-10 text-border mx-auto mb-3" />
          Add targets above and click Run Batch
        </div>
      )}
    </div>
  )
}
