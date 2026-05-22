export const QUERY_TYPES = {
  EMAIL: 'email',
  USERNAME: 'username',
  DOMAIN: 'domain',
  IP: 'ip',
  PHONE: 'phone',
  NAME: 'name',
}

export const TYPE_META = {
  email:    { label: 'EMAIL',    color: 'text-violet-400 bg-violet-400/10 border-violet-400/30' },
  username: { label: 'USERNAME', color: 'text-accent bg-accent/10 border-accent/30' },
  domain:   { label: 'DOMAIN',   color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
  ip:       { label: 'IP',       color: 'text-orange-400 bg-orange-400/10 border-orange-400/30' },
  phone:    { label: 'PHONE',    color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30' },
  name:     { label: 'NAME',     color: 'text-pink-400 bg-pink-400/10 border-pink-400/30' },
}

export function detectQueryType(query) {
  const q = query.trim()
  if (!q) return null

  if (/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(q)) return QUERY_TYPES.EMAIL

  try {
    // IPv4
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(q)) return QUERY_TYPES.IP
    // IPv6
    if (/^[0-9a-fA-F:]{2,39}$/.test(q) && q.includes(':')) return QUERY_TYPES.IP
  } catch {}

  const phoneClean = q.replace(/[\s\-().+]/g, '')
  if (/^\d{7,15}$/.test(phoneClean) && !/[a-zA-Z]/.test(q)) return QUERY_TYPES.PHONE

  if (
    q.includes('.') &&
    !q.includes(' ') &&
    /^[a-zA-Z0-9][a-zA-Z0-9.\-]*\.[a-zA-Z]{2,}(\/.*)?$/.test(q)
  ) return QUERY_TYPES.DOMAIN

  if (q.includes(' ')) return QUERY_TYPES.NAME

  return QUERY_TYPES.USERNAME
}
