export default function LoadingProgress({ completed, total, percent, streamStatus }) {
  const isDone = streamStatus === 'done'

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2 text-xs font-mono text-muted">
        <span>
          {isDone
            ? `Completed — ${completed} modules`
            : `Running… ${completed} / ${total} modules`}
        </span>
        <span className={isDone ? 'text-success' : 'text-accent'}>{percent}%</span>
      </div>
      <div className="h-1 bg-border rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isDone ? 'bg-success' : 'bg-accent glow-active'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
