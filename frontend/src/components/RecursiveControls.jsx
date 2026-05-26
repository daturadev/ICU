import { Zap, Info } from 'lucide-react'
import { useInvestigationStore } from '../store/investigationStore'

export default function RecursiveControls({ compact = false }) {
  const recursive = useInvestigationStore((s) => s.recursive)
  const setRecursive = useInvestigationStore((s) => s.setRecursive)

  return (
    <div className={`card p-3 ${compact ? '' : 'space-y-3'}`}>
      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <div className="flex items-center gap-2">
          <Zap className={`w-4 h-4 ${recursive.enabled ? 'text-accent' : 'text-muted'}`} />
          <div>
            <div className="font-mono text-xs font-semibold text-gray-200">Recursive mode</div>
            <div className="text-[10px] text-muted">Auto-pivot on discovered entities</div>
          </div>
        </div>
        <button
          onClick={() => setRecursive({ enabled: !recursive.enabled })}
          className={`relative w-9 h-5 rounded-full transition-colors ${
            recursive.enabled ? 'bg-accent' : 'bg-border'
          }`}
          role="switch"
          aria-checked={recursive.enabled}
        >
          <span
            className={`absolute top-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
              recursive.enabled ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </button>
      </label>

      {recursive.enabled && (
        <>
          <div className="flex items-center gap-3">
            <label className="text-[10px] font-mono text-muted uppercase tracking-wider w-12">Depth</label>
            <div className="flex gap-1">
              {[1, 2, 3].map((d) => (
                <button
                  key={d}
                  onClick={() => setRecursive({ depth: d })}
                  className={`w-7 h-7 rounded font-mono text-xs border transition-colors ${
                    recursive.depth === d
                      ? 'border-accent text-accent bg-accent/10'
                      : 'border-border text-muted hover:text-gray-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-[10px] font-mono text-muted uppercase tracking-wider w-12">Breadth</label>
            <div className="flex gap-1">
              {[2, 3, 5, 10].map((b) => (
                <button
                  key={b}
                  onClick={() => setRecursive({ breadth: b })}
                  className={`w-7 h-7 rounded font-mono text-xs border transition-colors ${
                    recursive.breadth === b
                      ? 'border-accent text-accent bg-accent/10'
                      : 'border-border text-muted hover:text-gray-300'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 text-[10px] text-muted leading-relaxed">
            <Info className="w-3 h-3 shrink-0 mt-0.5" />
            <span>
              Each completed investigation will spawn up to {recursive.breadth} child
              investigations, recursively to {recursive.depth} {recursive.depth === 1 ? 'level' : 'levels'} deep.
              Max ~{recursive.breadth ** recursive.depth} additional queries.
            </span>
          </div>
        </>
      )}
    </div>
  )
}
