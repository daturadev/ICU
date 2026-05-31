import { Mail, Globe, Wifi, Phone, User, Link as LinkIcon, ArrowUpRight } from 'lucide-react'

const TYPE_META = {
  email:    { icon: Mail,      color: 'text-violet-400 border-violet-400/30 bg-violet-400/5',     label: 'EMAIL' },
  username: { icon: User,      color: 'text-accent border-accent/30 bg-accent/5',                 label: 'USER' },
  domain:   { icon: Globe,     color: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/5', label: 'DOMAIN' },
  ipv4:     { icon: Wifi,      color: 'text-orange-400 border-orange-400/30 bg-orange-400/5',    label: 'IP' },
  ipv6:     { icon: Wifi,      color: 'text-orange-400 border-orange-400/30 bg-orange-400/5',    label: 'IPv6' },
  phone:    { icon: Phone,     color: 'text-yellow-400 border-yellow-400/30 bg-yellow-400/5',    label: 'PHONE' },
  url:      { icon: LinkIcon,  color: 'text-cyan-400 border-cyan-400/30 bg-cyan-400/5',          label: 'URL' },
}

export default function EntityBadge({ entity, onPivot, sourceCount }) {
  const meta = TYPE_META[entity.type] || TYPE_META.url
  const Icon = meta.icon

  return (
    <button
      onClick={() => onPivot?.(entity)}
      className={`group w-full flex items-center gap-2 px-2.5 py-1.5 rounded border ${meta.color}
                  hover:scale-[1.01] hover:brightness-125 transition-all duration-100 text-left`}
      title={`Pivot to investigate this ${meta.label.toLowerCase()}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <div className="flex-1 min-w-0 font-mono text-xs">
        <div className="truncate">{entity.value}</div>
        {sourceCount > 0 && (
          <div className="text-[10px] text-muted truncate">
            from {sourceCount} {sourceCount === 1 ? 'module' : 'modules'}
          </div>
        )}
      </div>
      <ArrowUpRight className="w-3 h-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
    </button>
  )
}

export { TYPE_META }
