import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  History, X, ChevronRight, Trash2, Network, Plus,
  Loader2, CheckCircle2, XCircle, CornerDownRight,
} from 'lucide-react'
import { useInvestigationStore, selectInvestigationRoots } from '../store/investigationStore'

const STATUS_ICON = {
  streaming: { Icon: Loader2,      cls: 'text-accent animate-spin' },
  done:      { Icon: CheckCircle2, cls: 'text-success' },
  error:     { Icon: XCircle,      cls: 'text-danger' },
  idle:      { Icon: Loader2,      cls: 'text-muted' },
}

function InvestigationNode({ inv, depth = 0, currentId, onSelect, investigations }) {
  const status = STATUS_ICON[inv.streamStatus] ?? STATUS_ICON.idle
  const Icon = status.Icon
  const isActive = currentId === inv.id

  return (
    <div>
      <button
        onClick={() => onSelect(inv.id)}
        className={`w-full flex items-start gap-2 px-2 py-1.5 rounded text-left transition-colors group ${
          isActive ? 'bg-accent/10 border border-accent/30' : 'border border-transparent hover:bg-white/5'
        }`}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
      >
        {depth > 0 && <CornerDownRight className="w-3 h-3 text-border shrink-0 mt-0.5" />}
        <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${status.cls}`} />
        <div className="flex-1 min-w-0">
          <div className="font-mono text-xs text-gray-200 truncate">{inv.query}</div>
          {inv.parentEntity && (
            <div className="text-[10px] text-muted truncate">
              pivot from {inv.parentEntity.type}
            </div>
          )}
        </div>
      </button>

      {inv.childIds?.length > 0 && inv.childIds.map((cid) => {
        const child = investigations[cid]
        if (!child) return null
        return (
          <InvestigationNode
            key={cid}
            inv={child}
            depth={depth + 1}
            currentId={currentId}
            onSelect={onSelect}
            investigations={investigations}
          />
        )
      })}
    </div>
  )
}

export default function Sidebar({ open, onClose }) {
  const investigations = useInvestigationStore((s) => s.investigations)
  const currentId = useInvestigationStore((s) => s.currentId)
  const setCurrent = useInvestigationStore((s) => s.setCurrentInvestigation)
  const clearAll = useInvestigationStore((s) => s.clearAll)
  const roots = useInvestigationStore(selectInvestigationRoots)

  const [confirmClear, setConfirmClear] = useState(false)

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-14 left-0 z-40 lg:z-auto
                    w-64 h-[calc(100vh-3.5rem)] flex-shrink-0
                    bg-panel border-r border-border
                    transform transition-transform duration-200
                    ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex flex-col h-full">
          <div className="px-3 py-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-muted" />
              <span className="font-mono text-xs font-semibold text-gray-200 uppercase tracking-wider">
                Investigations
              </span>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden text-muted hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-2 border-b border-border space-y-1">
            <Link
              to="/"
              onClick={onClose}
              className="flex items-center gap-2 px-2 py-1.5 rounded text-xs font-mono text-accent
                         hover:bg-accent/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New investigation
            </Link>
            <Link
              to="/graph"
              onClick={onClose}
              className="flex items-center gap-2 px-2 py-1.5 rounded text-xs font-mono text-muted
                         hover:text-gray-200 hover:bg-white/5 transition-colors"
            >
              <Network className="w-3.5 h-3.5" />
              Investigation graph
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2">
            {roots.length === 0 && (
              <p className="text-xs text-muted font-mono text-center py-8 px-2">
                No investigations yet. Start by searching for an email, username, domain, or IP.
              </p>
            )}
            {roots.map((root) => (
              <InvestigationNode
                key={root.id}
                inv={root}
                currentId={currentId}
                onSelect={(id) => { setCurrent(id); onClose?.() }}
                investigations={investigations}
              />
            ))}
          </div>

          {roots.length > 0 && (
            <div className="px-3 py-2 border-t border-border">
              {confirmClear ? (
                <div className="flex gap-2 text-xs">
                  <button
                    onClick={() => { clearAll(); setConfirmClear(false) }}
                    className="flex-1 py-1.5 rounded bg-danger/20 border border-danger/40 text-danger font-mono hover:bg-danger/30"
                  >
                    Confirm
                  </button>
                  <button
                    onClick={() => setConfirmClear(false)}
                    className="flex-1 py-1.5 rounded border border-border text-muted font-mono hover:bg-white/5"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmClear(true)}
                  className="w-full flex items-center justify-center gap-2 py-1.5 rounded
                             text-xs font-mono text-muted border border-border
                             hover:text-danger hover:border-danger/30 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear all
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
