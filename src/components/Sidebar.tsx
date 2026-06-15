import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  FlaskConical,
  CalendarClock,
  BarChart3,
  Globe,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  LogOut,
  X,
} from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { getCurrentUser } from '#/platform/auth/server/get-current-user'
import { signOutUser } from '#/platform/auth/server/auth-actions'

// ── Nav definitions ───────────────────────────────────────────────────────────

interface NavItem {
  path: string
  label: string
  icon: typeof LayoutDashboard
  badge?: string | null
  permission?: string
}

const PLATFORM_NAV: NavItem[] = [
  { path: '/platform', label: 'Platform Overview', icon: Globe },
]

const OPS_NAV: NavItem[] = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/customers', label: 'Patients & CRM', icon: Users },
  { path: '/inventory', label: 'Inventory', icon: Package },
  { path: '/pos', label: 'Point of Sale', icon: ShoppingCart },
  { path: '/lab-tracker', label: 'Lab Tracker', icon: FlaskConical },
  { path: '/appointments', label: 'Appointments', icon: CalendarClock },
]

const MGMT_NAV: NavItem[] = [
  { path: '/optical', label: 'Clinical Hub', icon: Eye, permission: 'tenant.manage' },
  { path: '/reports', label: 'Reports', icon: BarChart3, permission: 'reporting.view' },
]

// ── NavSection (defined outside parent to avoid re-mount on each render) ─────

interface NavSectionProps {
  label: string
  items: NavItem[]
  collapsed: boolean
  pathname: string
  onMobileClose?: () => void
}

function NavSection({ label, items, collapsed, pathname, onMobileClose }: Readonly<NavSectionProps>) {
  if (items.length === 0) return null
  const isActive = (path: string) => pathname === path || pathname.startsWith(path + '/')

  return (
    <div className="mb-2">
      {!collapsed && (
        <p
          className="text-xs font-semibold uppercase tracking-wider px-2 mb-1.5"
          style={{ color: 'rgba(92,189,185,0.6)' }}
        >
          {label}
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon
        const active = isActive(item.path)
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onMobileClose}
            className={cn(
              'flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 relative',
              active ? 'text-white' : 'text-white/60 hover:text-white hover:bg-white/5',
            )}
            style={active ? { background: 'rgba(45,138,158,0.25)', color: 'white' } : {}}
          >
            {active && (
              <div
                className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r"
                style={{ background: '#5cbdb9' }}
              />
            )}
            <Icon
              className="w-4 h-4 shrink-0"
              style={{ color: active ? '#5cbdb9' : undefined }}
            />
            {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
            {!collapsed && item.badge && (
              <Badge
                className="text-xs px-1.5 py-0 h-4 font-semibold border-0"
                style={{ background: '#2d8a9e', color: 'white' }}
              >
                {item.badge}
              </Badge>
            )}
          </Link>
        )
      })}
    </div>
  )
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

interface SidebarProps {
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export default function Sidebar({ mobileOpen, onMobileClose }: Readonly<SidebarProps>) {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const { data: user } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => getCurrentUser(),
  })

  const handleSignOut = () => {
    signOutUser()
      .catch(() => null)
      .finally(() => globalThis.location.assign('/login'))
  }

  const isPlatformAdmin = user?.isPlatformAdmin ?? false
  const permissions = new Set(user?.permissions ?? [])

  const mgmtItems = MGMT_NAV.filter(
    (item) => !item.permission || isPlatformAdmin || permissions.has(item.permission),
  )

  const sectionProps = { collapsed, pathname, onMobileClose }

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 bg-black/50 z-40 lg:hidden w-full cursor-default"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 left-0 h-full z-50 flex flex-col transition-all duration-300',
          'lg:relative lg:z-auto',
          collapsed ? 'w-16' : 'w-64',
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0',
        )}
        style={{ background: '#0c2340' }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-4 py-7 border-b"
          style={{ borderColor: 'rgba(255,255,255,0.08)' }}
        >
          <div className={cn('rounded-lg flex items-center shrink-0', collapsed ? 'w-9 h-9' : 'w-full')}>
            <img
              src="/images/optic_logo_white.svg"
              alt="OptiCare"
              className={collapsed ? 'w-6 h-6' : 'size-24'}
            />
          </div>
          <button
            className="ml-auto lg:hidden text-white/60 hover:text-white"
            onClick={onMobileClose}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 overflow-y-auto space-y-0.5">
          {isPlatformAdmin ? (
            <>
              <NavSection label="Platform" items={PLATFORM_NAV} {...sectionProps} />
              {pathname.startsWith('/platform/tenants') && (
                <NavSection
                  label="Tenant"
                  items={[{ path: '/platform/tenants', label: 'All Tenants', icon: Building2 }]}
                  {...sectionProps}
                />
              )}
            </>
          ) : (
            <>
              <NavSection label="Operations" items={OPS_NAV} {...sectionProps} />
              {mgmtItems.length > 0 && (
                <NavSection label="Management" items={mgmtItems} {...sectionProps} />
              )}
            </>
          )}
        </nav>

        {/* Bottom */}
        <div
          className="px-2 py-3 space-y-0.5 border-t"
          style={{ borderColor: 'rgba(255,255,255,0.08)' }}
        >
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm font-medium text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>

        {/* Collapse toggle (desktop) */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full items-center justify-center shadow-sm border text-white transition-colors z-10"
          style={{ background: '#1a4a6e', borderColor: '#2d8a9e' }}
        >
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
        </button>
      </aside>
    </>
  )
}
