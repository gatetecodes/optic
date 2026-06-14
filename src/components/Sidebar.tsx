import { useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  FlaskConical,
  ChevronLeft,
  ChevronRight,
  Settings,
  Bell,
  LogOut,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { signOutUser } from '#/platform/auth/server/auth-actions'

const navItems = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    badge: null,
  },
  { path: '/customers', label: 'Patients & CRM', icon: Users, badge: '12' },
  { path: '/inventory', label: 'Inventory', icon: Package, badge: '3' },
  { path: '/pos', label: 'Point of Sale', icon: ShoppingCart, badge: null },
  {
    path: '/lab-tracker',
    label: 'Lab Tracker',
    icon: FlaskConical,
    badge: '7',
  },
] as const

// Placeholder destinations — these routes are not built yet, so they render as
// inert buttons rather than TanStack <Link>s until Phase 1 adds the screens.
const bottomItems = [
  { label: 'Settings', icon: Settings },
  { label: 'Notifications', icon: Bell },
] as const

interface SidebarProps {
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export default function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  const handleSignOut = () => {
    void signOutUser().finally(() => window.location.assign('/login'))
  }

  const isActive = (path: string) =>
    pathname === path || pathname.startsWith(path + '/')

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 left-0 h-full z-50 flex flex-col transition-all duration-300',
          'lg:relative lg:z-auto',
          collapsed ? 'w-16' : 'w-64',
          // Mobile
          mobileOpen
            ? 'translate-x-0 w-64'
            : '-translate-x-full lg:translate-x-0',
        )}
        style={{ background: '#0c2340' }}
      >
        {/* Logo / Brand */}
        <div
          className="flex items-center gap-3 px-4 py-7 border-b"
          style={{ borderColor: 'rgba(255,255,255,0.08)' }}
        >
          <div
            className={cn(
              'rounded-lg flex items-center flex-shrink-0',
              collapsed ? 'w-9 h-9' : 'w-full',
            )}
          >
            <img
              src="/images/optic_logo_white.svg"
              alt="OptiCare"
              className={collapsed ? 'w-6 h-6' : 'size-24'}
            />
          </div>

          {/* Mobile close */}
          <button
            className="ml-auto lg:hidden text-white/60 hover:text-white"
            onClick={onMobileClose}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
          <p
            className={cn(
              'text-xs font-semibold uppercase tracking-wider px-2 mb-2',
              collapsed && 'hidden',
            )}
            style={{ color: 'rgba(92,189,185,0.6)' }}
          >
            Operations
          </p>
          {navItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item.path)
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onMobileClose}
                className={cn(
                  'flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group relative',
                  active
                    ? 'text-white'
                    : 'text-white/60 hover:text-white hover:bg-white/5',
                )}
                style={
                  active
                    ? { background: 'rgba(45,138,158,0.25)', color: 'white' }
                    : {}
                }
              >
                {active && (
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r"
                    style={{ background: '#5cbdb9' }}
                  />
                )}
                <Icon
                  className="w-4 h-4 flex-shrink-0"
                  style={{ color: active ? '#5cbdb9' : undefined }}
                />
                {!collapsed && (
                  <span className="flex-1 truncate">{item.label}</span>
                )}
                {!collapsed && item.badge && (
                  <Badge
                    className="text-xs px-1.5 py-0 h-4 font-semibold"
                    style={{
                      background: '#2d8a9e',
                      color: 'white',
                      border: 'none',
                    }}
                  >
                    {item.badge}
                  </Badge>
                )}
              </Link>
            )
          })}
        </nav>

        {/* Bottom section */}
        <div
          className="px-2 py-3 space-y-0.5 border-t"
          style={{ borderColor: 'rgba(255,255,255,0.08)' }}
        >
          {bottomItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                type="button"
                className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm font-medium text-white/50 hover:text-white hover:bg-white/5 transition-all"
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </button>
            )
          })}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm font-medium text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>

        {/* Collapse toggle (desktop only) */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full items-center justify-center shadow-sm border text-white transition-colors z-10"
          style={{ background: '#1a4a6e', borderColor: '#2d8a9e' }}
        >
          {collapsed ? (
            <ChevronRight className="w-3 h-3" />
          ) : (
            <ChevronLeft className="w-3 h-3" />
          )}
        </button>
      </aside>
    </>
  )
}
