// Recursively walk module result data and extract identifiable entities
// (emails, IPs, domains, phones, URLs) for pivoting into new investigations.

const PATTERNS = [
  { type: 'email',    regex: /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g },
  { type: 'ipv4',     regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g },
  { type: 'url',      regex: /https?:\/\/[^\s"'<>()\\]+/g },
  // Run domain after url+email so we don't double-flag domain parts of emails.
  { type: 'domain',   regex: /\b(?!\d+\.\d+\.\d+\.\d+\b)(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+(?:com|net|org|io|dev|app|co|edu|gov|mil|info|biz|me|us|uk|de|fr|jp|cn|ru|br|au|ca|nl|it|es|se|no|fi|pl|tv|cc|xyz|ai|tech|cloud|store|online|site|website|software)\b/gi },
  { type: 'phone',    regex: /(?:\+\d{1,3}[\s\-.]?)?(?:\(\d{2,4}\)[\s\-.]?)?\d{3,4}[\s\-.]?\d{3,4}(?:[\s\-.]?\d{2,4})?/g },
]

// Keys whose VALUES we treat as typed entities directly (skip regex, use field meaning).
const TYPED_FIELD_HINTS = {
  email: 'email',
  emails: 'email',
  domain: 'domain',
  domains: 'domain',
  ip: 'ipv4',
  ip_address: 'ipv4',
  hostname: 'domain',
  username: 'username',
  phone: 'phone',
  e164: 'phone',
  url: 'url',
  profile_url: 'url',
  href: 'url',
}

// Values that are noise — skip them entirely.
const STOP_VALUES = new Set([
  'localhost', 'example.com', 'example.org', 'gmail.com',
  'googlemail.com', 'outlook.com', 'hotmail.com', 'yahoo.com',
  'protonmail.com', 'icloud.com', 'mail.com',
  '0.0.0.0', '127.0.0.1', '255.255.255.255',
])

function shouldKeep(type, value) {
  if (!value || typeof value !== 'string') return false
  const v = value.trim().toLowerCase()
  if (STOP_VALUES.has(v)) return false
  if (type === 'phone') {
    const digits = v.replace(/\D/g, '')
    if (digits.length < 7 || digits.length > 15) return false
  }
  if (type === 'domain' && v.split('.').length < 2) return false
  return true
}

function pushEntity(out, type, value, source, fieldPath) {
  if (!shouldKeep(type, value)) return
  out.push({
    type,
    value: value.trim(),
    source,
    field: fieldPath,
  })
}

function walk(node, sourceModule, fieldPath, out) {
  if (node === null || node === undefined) return

  if (typeof node === 'string') {
    // Apply each regex pattern
    for (const { type, regex } of PATTERNS) {
      const matches = node.matchAll(regex)
      for (const m of matches) {
        pushEntity(out, type, m[0], sourceModule, fieldPath)
      }
    }
    return
  }

  if (typeof node === 'number' || typeof node === 'boolean') return

  if (Array.isArray(node)) {
    node.forEach((item, i) => walk(item, sourceModule, `${fieldPath}[${i}]`, out))
    return
  }

  if (typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const hint = TYPED_FIELD_HINTS[key.toLowerCase()]
      const childPath = fieldPath ? `${fieldPath}.${key}` : key

      // Field-level hint: trust the field name and skip regex.
      if (hint && typeof value === 'string') {
        pushEntity(out, hint, value, sourceModule, childPath)
        continue
      }
      if (hint && Array.isArray(value)) {
        value.forEach((v, i) => {
          if (typeof v === 'string') {
            pushEntity(out, hint, v, sourceModule, `${childPath}[${i}]`)
          } else {
            walk(v, sourceModule, `${childPath}[${i}]`, out)
          }
        })
        continue
      }
      walk(value, sourceModule, childPath, out)
    }
  }
}

export function extractEntities(data, sourceModule = 'unknown') {
  const out = []
  walk(data, sourceModule, '', out)
  return out
}

// Merge entities across modules: dedupe by (type, value), aggregate sources.
export function aggregateEntities(allEntities, excludeValue = '') {
  const exclude = (excludeValue || '').toLowerCase().trim()
  const map = new Map()

  for (const e of allEntities) {
    const key = `${e.type}:${e.value.toLowerCase()}`
    if (e.value.toLowerCase().trim() === exclude) continue

    if (map.has(key)) {
      const existing = map.get(key)
      existing.sources.add(e.source)
      existing.fields.add(e.field)
    } else {
      map.set(key, {
        type: e.type,
        value: e.value,
        sources: new Set([e.source]),
        fields: new Set([e.field]),
      })
    }
  }

  return Array.from(map.values()).map(e => ({
    ...e,
    sources: Array.from(e.sources),
    fields: Array.from(e.fields),
  }))
}

// Map entity types → ICU query types for pivoting.
export function entityToQueryType(entityType) {
  switch (entityType) {
    case 'email':    return 'email'
    case 'ipv4':
    case 'ipv6':     return 'ip'
    case 'domain':   return 'domain'
    case 'phone':    return 'phone'
    case 'username': return 'username'
    case 'url':      return 'domain'  // strip URL → domain
    default:         return null
  }
}

// Normalize a value before using it as a pivot query.
export function normalizePivotValue(entityType, value) {
  if (entityType === 'url') {
    try {
      return new URL(value).hostname
    } catch {
      return value
    }
  }
  return value.trim()
}
