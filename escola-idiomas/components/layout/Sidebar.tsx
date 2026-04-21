'use client'
// components/layout/Sidebar.tsx
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, CalendarDays, DoorOpen, RefreshCw,
  History, Users, GraduationCap, LogOut, Menu, X
} from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { cn, ROLE_LABELS } from '@/lib/utils'

const navItems = [
  { href: '/',          label: 'Dashboard',   icon: LayoutDashboard, roles: ['admin','direction','teacher'] },
  { href: '/schedule',  label: 'Agenda',      icon: CalendarDays,    roles: ['admin','direction','teacher'] },
  { href: '/rooms',     label: 'Salas',       icon: DoorOpen,        roles: ['admin','direction'] },
  { href: '/makeups',   label: 'Reposições',  icon: RefreshCw,       roles: ['admin','direction','teacher'] },
  { href: '/history',   label: 'Histórico',   icon: History,         roles: ['direction'] },
]

const adminItems = [
  { href: '/admin/teachers', label: 'Professores', icon: GraduationCap, roles: ['admin','direction'] },
  { href: '/admin/rooms',    label: 'Salas',        icon: DoorOpen,      roles: ['admin','direction'] },
  { href: '/admin/users',    label: 'Usuários',     icon: Users,         roles: ['direction'] },
]

export default function Sidebar() {
  const pathname = usePathname()
  const { profile, signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const role = profile?.role

  const visible = (roles: string[]) => role && roles.includes(role)

  const NavLink = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) => (
    <Link
      href={href}
      onClick={() => setMobileOpen(false)}
      className={cn(
        'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
        pathname === href
          ? 'bg-blue-600 text-white'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      )}
    >
      <Icon size={18} />
      {label}
    </Link>
  )

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-slate-200">
        <h1 className="text-lg font-bold text-slate-900">🌍 Escola de Idiomas</h1>
        {profile && (
          <p className="text-xs text-slate-500 mt-1">
            {profile.name} · {ROLE_LABELS[profile.role]}
          </p>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.filter(i => visible(i.roles)).map(item => (
          <NavLink key={item.href} {...item} />
        ))}

        {visible(['admin','direction']) && (
          <>
            <div className="pt-4 pb-1 px-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Configurações</p>
            </div>
            {adminItems.filter(i => visible(i.roles)).map(item => (
              <NavLink key={item.href} {...item} />
            ))}
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="px-3 py-4 border-t border-slate-200">
        <button
          onClick={signOut}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogOut size={18} />
          Sair
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile toggle */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 bg-white border border-slate-200 rounded-lg p-2 shadow"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/40 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside className={cn(
        'lg:hidden fixed left-0 top-0 h-full w-64 bg-white border-r border-slate-200 z-40 transition-transform duration-200',
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <SidebarContent />
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-200 h-screen sticky top-0">
        <SidebarContent />
      </aside>
    </>
  )
}
