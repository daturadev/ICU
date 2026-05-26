import { useMemo, useState } from 'react'
import { Search, Zap, ChevronDown, ChevronRight } from 'lucide-react'
import EntityBadge, { TYPE_META } from './EntityBadge'

const TYPE_ORDER = ['email', 'username', 'domain', 'ipv4', 'phone', 'url']

export default function EntityPanel({ entities, onPivot, onPivotAll }) {
  const [filter, setFilter] = useState('')
  const [collapsed, setCollapsed] = useState({})

  const grouped = useMemo(() => {
    const filtered = filter
      ? entities.filter(e =>
          e.value.toLowerCase().includes(filter.toLowerCase()) ||
          e.type.includes(filter.toLowerCase())
        )
      : entities

    const g = {}
    for (const e of filtered) g[e.type] = [...(g[e.type] ?? []), e]
    return g
  }, [entities, filter])

  const totalCount = entities.length

  return (
    <div className="card p-3 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <h3 className="font-mono text-sm font-semibold text-gray-200">
          Discovered <span className="text-muted text-xs">({totalCount})</span>
        </h3>
        {totalCount > 0 && onPivotAll && (
          <button
            onClick={onPivotAll}
            className="flex items-center gap-1 text-xs font-mono text-accent
                       hover:text-cyan-300 transition-colors"
            title="Pivot to investigate all visible entities"
          >
            <Zap className="w-3 h-3" />
            Recurse
          </button>
        )}
      </div>

      {totalCount > 0 && (
        <div className="relative">
          <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter entities..."
            className="w-full bg-surface border border-border rounded pl-7 pr-2 py-1
                       text-xs font-mono text-gray-100 placeholder-muted
                       focus:outline-none focus:border-accent/50"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-3 pr-1 -mr-1">
        {totalCount === 0 && (
          <p className="text-xs text-muted font-mono text-center py-8">
            Entities will appear as modules return results.
          </p>
        )}

        {TYPE_ORDER.filter(t => grouped[t]?.length).map((type) => {
          const items = grouped[type]
          const meta = TYPE_META[type]
          const isCollapsed = collapsed[type]
          return (
            <div key={type}>
              <button
                onClick={() => setCollapsed(c => ({ ...c, [type]: !c[type] }))}
                className="w-full flex items-center gap-1 mb-1.5 text-[10px] font-mono uppercase tracking-wider text-muted hover:text-gray-300"
              >
                {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {meta?.label ?? type} · {items.length}
              </button>
              {!isCollapsed && (
                <div className="space-y-1.5">
                  {items.map((entity) => (
                    <EntityBadge
                      key={`${entity.type}:${entity.value}`}
                      entity={entity}
                      onPivot={onPivot}
                      sourceCount={entity.sources?.length ?? 0}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
