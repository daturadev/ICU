import { useState, useEffect } from 'react'
import { Search, Loader2 } from 'lucide-react'
import { detectQueryType, TYPE_META } from '../utils/queryDetector'

export default function SearchBar({ onSearch, loading = false, initialValue = '' }) {
  const [query, setQuery] = useState(initialValue)
  const [detectedType, setDetectedType] = useState(null)
  const [manualType, setManualType] = useState('auto')

  useEffect(() => {
    setDetectedType(detectQueryType(query))
  }, [query])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!query.trim() || loading) return
    onSearch(query.trim(), manualType)
  }

  const displayType = manualType !== 'auto' ? manualType : detectedType
  const typeMeta = displayType ? TYPE_META[displayType] : null

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-3xl">
      <div className="relative">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          {loading ? (
            <Loader2 className="w-4 h-4 text-accent animate-spin" />
          ) : (
            <Search className="w-4 h-4 text-muted" />
          )}
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Email, username, domain, IP, phone, or full name..."
          className="input-field pl-11 pr-32 text-base h-14 rounded-xl"
          disabled={loading}
          autoFocus
          autoComplete="off"
          spellCheck={false}
        />

        <div className="absolute inset-y-0 right-2 flex items-center gap-2">
          {typeMeta && (
            <span className={`badge border ${typeMeta.color} hidden sm:inline-flex`}>
              {typeMeta.label}
            </span>
          )}
          <button
            type="submit"
            disabled={!query.trim() || loading}
            className="btn-primary py-2 text-sm"
          >
            {loading ? 'Scanning...' : 'Search'}
          </button>
        </div>
      </div>

      {/* Query type override */}
      <div className="mt-3 flex flex-wrap gap-2 justify-center">
        {['auto', 'email', 'username', 'domain', 'ip', 'phone', 'name'].map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setManualType(type)}
            className={`text-xs font-mono px-3 py-1 rounded border transition-colors ${
              manualType === type
                ? 'border-accent text-accent bg-accent/10'
                : 'border-border text-muted hover:border-accent/50 hover:text-gray-300'
            }`}
          >
            {type}
          </button>
        ))}
      </div>
    </form>
  )
}
