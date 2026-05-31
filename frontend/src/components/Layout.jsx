import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Eye, Menu, Network, Layers } from 'lucide-react'
import Sidebar from './Sidebar'
import { useInvestigationStore } from '../store/investigationStore'

export default function Layout({ children }) {
  const location = useLocation()
  const isHome = location.pathname === '/'
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const investigationCount = useInvestigationStore(
    (s) => Object.keys(s.investigations).length
  )

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <header className="border-b border-border sticky top-0 z-50 bg-surface/95 backdrop-blur-sm h-14">
        <div className="px-4 sm:px-6 h-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            {!isHome && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden text-muted hover:text-accent transition-colors p-1 -ml-1"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <Link to="/" className="flex items-center gap-2 group">
              <Eye className="w-5 h-5 text-accent group-hover:text-cyan-300 transition-colors" />
              <span className="font-mono font-bold text-lg tracking-widest text-gray-100 group-hover:text-accent transition-colors">
                ICU
              </span>
              <span className="hidden sm:block text-muted text-xs font-mono ml-1">
                / I See You
              </span>
            </Link>
          </div>

          <nav className="flex items-center gap-1 sm:gap-3 text-sm">
            <Link
              to="/batch"
              className={`flex items-center gap-1.5 px-2 py-1 rounded font-mono text-xs transition-colors ${
                location.pathname === '/batch'
                  ? 'text-accent bg-accent/10'
                  : 'text-muted hover:text-gray-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Batch</span>
            </Link>
            <Link
              to="/graph"
              className={`flex items-center gap-1.5 px-2 py-1 rounded font-mono text-xs transition-colors ${
                location.pathname === '/graph'
                  ? 'text-accent bg-accent/10'
                  : 'text-muted hover:text-gray-200'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Graph</span>
              {investigationCount > 0 && (
                <span className="text-border">({investigationCount})</span>
              )}
            </Link>
            <Link
              to="/about"
              className={`px-2 py-1 rounded font-mono text-xs transition-colors ${
                location.pathname === '/about'
                  ? 'text-accent bg-accent/10'
                  : 'text-muted hover:text-gray-200'
              }`}
            >
              About
            </Link>
            <span className="font-mono text-xs text-border select-none hidden md:inline ml-2">v1.1.0</span>
          </nav>
        </div>
      </header>

      <div className="flex flex-1">
        {!isHome && <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />}
        <main className="flex-1 min-w-0">{children}</main>
      </div>

      <footer className="border-t border-border py-3 text-center">
        <p className="text-[11px] text-border font-mono">
          ICU · Academic / PoC · For authorized research only
        </p>
      </footer>
    </div>
  )
}
