import { Link, useLocation } from 'react-router-dom'
import { Eye } from 'lucide-react'

export default function Layout({ children }) {
  const location = useLocation()
  const isHome = location.pathname === '/'

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <header className="border-b border-border sticky top-0 z-50 bg-surface/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <Eye className="w-5 h-5 text-accent group-hover:text-cyan-300 transition-colors" />
            <span className="font-mono font-bold text-lg tracking-widest text-gray-100 group-hover:text-accent transition-colors">
              ICU
            </span>
            <span className="hidden sm:block text-muted text-xs font-mono ml-1">
              / I See You
            </span>
          </Link>

          <nav className="flex items-center gap-4 text-sm text-muted">
            {!isHome && (
              <Link to="/" className="hover:text-accent transition-colors font-mono text-xs">
                ← New Search
              </Link>
            )}
            <span className="font-mono text-xs text-border select-none">v1.0.0</span>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border py-4 text-center">
        <p className="text-xs text-border font-mono">
          ICU · Academic / PoC · For authorized use only
        </p>
      </footer>
    </div>
  )
}
