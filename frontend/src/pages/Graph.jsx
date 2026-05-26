import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Network, ChevronDown, Loader2, CheckCircle2, XCircle,
  ArrowRight, Search,
} from 'lucide-react'
import { useInvestigationStore, selectInvestigationRoots } from '../store/investigationStore'
import { TYPE_META } from '../utils/queryDetector'

const STATUS_ICON = {
  streaming: { Icon: Loader2,      cls: 'text-accent animate-spin' },
  done:      { Icon: CheckCircle2, cls: 'text-success' },
  error:     { Icon: XCircle,      cls: 'text-danger' },
  idle:      { Icon: Loader2,      cls: 'text-muted' },
}

function entityCount(inv) {
  if (!inv?.modules) return 0
  const seen = new Set()
  for (const m of Object.values(inv.modules)) {
    if (m.entities) for (const e of m.entities) seen.add(`${e.type}:${e.value.toLowerCase()}`)
  }
  return seen.size
}

function TreeNode({ inv, investigations, navigate, setCurrent, depth = 0 }) {
  const status = STATUS_ICON[inv.streamStatus] ?? STATUS_ICON.idle
  const StatusIcon = status.Icon
  const typeMeta = inv.queryType ? TYPE_META[inv.queryType] : null
  const moduleCount = Object.keys(inv.modules).length
  const successCount = Object.values(inv.modules).filter(m => m.status === 'success').length
  const ents = entityCount(inv)

  return (
    <div className="relative">
      {depth > 0 && (
        <div className="absolute -left-6 top-0 bottom-0 w-px bg-border" />
      )}
      {depth > 0 && (
        <div className="absolute -left-6 top-7 w-6 h-px bg-border" />
      )}

      <div
        onClick={() => { setCurrent(inv.id); navigate('/results') }}
        className="card p-3 mb-3 cursor-pointer hover:border-accent/40 transition-colors group"
      >
        <div className="flex items-start gap-3">
          <StatusIcon className={`w-4 h-4 shrink-0 mt-0.5 ${status.cls}`} />
          <div className="flex-1 min-w-0">
            {inv.parentEntity && (
              <div className="flex items-center gap-1 text-[10px] font-mono text-muted mb-0.5">
                <ArrowRight className="w-3 h-3" />
                pivoted from {inv.parentEntity.type}
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-semibold text-gray-200 group-hover:text-accent transition-colors truncate">
                {inv.query}
              </span>
              {typeMeta && (
                <span className={`badge border ${typeMeta.color} text-[10px]`}>{typeMeta.label}</span>
              )}
            </div>
            <div className="flex gap-3 text-[10px] font-mono text-muted mt-1.5">
              <span>{successCount}/{moduleCount} modules</span>
              {ents > 0 && <span className="text-accent">+{ents} entities</span>}
              {inv.durationMs && <span>{(inv.durationMs / 1000).toFixed(1)}s</span>}
            </div>
          </div>
        </div>
      </div>

      {inv.childIds?.length > 0 && (
        <div className="ml-6 pl-3 relative">
          {inv.childIds.map((cid) => {
            const child = investigations[cid]
            if (!child) return null
            return (
              <TreeNode
                key={cid}
                inv={child}
                investigations={investigations}
                navigate={navigate}
                setCurrent={setCurrent}
                depth={depth + 1}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function Graph() {
  const navigate = useNavigate()
  const investigations = useInvestigationStore((s) => s.investigations)
  const setCurrent = useInvestigationStore((s) => s.setCurrentInvestigation)
  const roots = useInvestigationStore(selectInvestigationRoots)

  const stats = useMemo(() => {
    const all = Object.values(investigations)
    const totalEntities = all.reduce((sum, inv) => sum + entityCount(inv), 0)
    return {
      total: all.length,
      done: all.filter(i => i.streamStatus === 'done').length,
      pivots: all.filter(i => i.parentId).length,
      entities: totalEntities,
    }
  }, [investigations])

  if (roots.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <Network className="w-12 h-12 text-muted mx-auto mb-4" />
        <h2 className="font-mono text-xl text-gray-100 mb-2">No investigations yet</h2>
        <p className="text-muted text-sm font-mono mb-6">
          Start an investigation from the home page to populate the graph.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 btn-primary"
        >
          <Search className="w-4 h-4" />
          Start investigating
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <Network className="w-5 h-5 text-accent" />
        <h2 className="font-mono text-xl font-bold text-gray-100">Investigation graph</h2>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Investigations', value: stats.total },
          { label: 'Completed',      value: stats.done,    color: 'text-success' },
          { label: 'Pivots',         value: stats.pivots,  color: 'text-accent' },
          { label: 'Entities found', value: stats.entities, color: 'text-violet-400' },
        ].map((s) => (
          <div key={s.label} className="card p-3">
            <div className={`font-mono text-2xl font-bold ${s.color ?? 'text-gray-100'}`}>{s.value}</div>
            <div className="text-[10px] font-mono text-muted uppercase tracking-wider mt-0.5">
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Roots */}
      <div className="space-y-6">
        {roots.map((root) => (
          <div key={root.id}>
            <div className="text-[10px] font-mono text-muted uppercase tracking-wider mb-2">
              Root investigation
            </div>
            <TreeNode
              inv={root}
              investigations={investigations}
              navigate={navigate}
              setCurrent={setCurrent}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
