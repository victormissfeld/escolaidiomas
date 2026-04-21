'use client'
// app/(dashboard)/page.tsx
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card } from '@/components/ui/Badge'
import { LoadingSpinner } from '@/components/ui/Badge'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/Badge'
import {
  formatDate, formatTime, STATUS_LABELS, STATUS_COLORS,
  MODALITY_LABELS, DAY_LABELS, DAYS_ORDER
} from '@/lib/utils'
import type { Makeup, Schedule } from '@/lib/supabase/types'
import { format, getDay, isToday } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CalendarCheck, RefreshCw, DoorOpen, Users } from 'lucide-react'
import Link from 'next/link'

const JS_TO_DAY = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'] as const

export default function DashboardPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [todaySchedules, setTodaySchedules] = useState<Schedule[]>([])
  const [todayMakeups, setTodayMakeups] = useState<Makeup[]>([])
  const [counts, setCounts] = useState({ teachers: 0, rooms: 0, pending: 0 })
  const [loading, setLoading] = useState(true)

  const today = new Date()
  const todayStr = format(today, 'yyyy-MM-dd')
  const dayOfWeek = JS_TO_DAY[getDay(today)]

  useEffect(() => {
    if (!profile) return
    async function load() {
      setLoading(true)
      // Aulas de hoje (grade fixa)
      const schedulesQ = supabase
        .from('schedules')
        .select('*, teacher:teachers(*), room:rooms(*)')
        .eq('day_of_week', dayOfWeek)
        .eq('active', true)
        .order('start_time')

      if (profile.role === 'teacher' && profile.teacher_id) {
        schedulesQ.eq('teacher_id', profile.teacher_id)
      }

      // Reposições de hoje
      const makeupsQ = supabase
        .from('makeups')
        .select('*, teacher:teachers(*), room:rooms(*)')
        .eq('date', todayStr)
        .order('start_time')

      if (profile.role === 'teacher' && profile.teacher_id) {
        makeupsQ.eq('teacher_id', profile.teacher_id)
      }

      const [sRes, mRes] = await Promise.all([schedulesQ, makeupsQ])
      setTodaySchedules(sRes.data ?? [])
      setTodayMakeups(mRes.data ?? [])

      // Contadores gerais (só para admin/direction)
      if (profile.role !== 'teacher') {
        const [tRes, rRes, pRes] = await Promise.all([
          supabase.from('teachers').select('id', { count: 'exact' }).eq('active', true),
          supabase.from('rooms').select('id', { count: 'exact' }).eq('active', true),
          supabase.from('makeups').select('id', { count: 'exact' }).eq('status', 'scheduled'),
        ])
        setCounts({
          teachers: tRes.count ?? 0,
          rooms: rRes.count ?? 0,
          pending: pRes.count ?? 0,
        })
      }
      setLoading(false)
    }
    load()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])

  if (loading) return <LoadingSpinner />

  const dayLabel = format(today, "EEEE, dd 'de' MMMM", { locale: ptBR })

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1)}
      />

      {/* Stats cards — apenas para admin/direction */}
      {profile?.role !== 'teacher' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard icon={<Users size={22} className="text-blue-600" />}
            label="Professores ativos" value={counts.teachers} color="bg-blue-50" />
          <StatCard icon={<DoorOpen size={22} className="text-emerald-600" />}
            label="Salas ativas" value={counts.rooms} color="bg-emerald-50" />
          <StatCard icon={<CalendarCheck size={22} className="text-violet-600" />}
            label="Aulas hoje" value={todaySchedules.length} color="bg-violet-50" />
          <StatCard icon={<RefreshCw size={22} className="text-amber-600" />}
            label="Reposições pendentes" value={counts.pending} color="bg-amber-50" />
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Aulas de hoje */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">📅 Aulas de hoje</h2>
            <Link href="/schedule" className="text-xs text-blue-600 hover:underline">Ver agenda →</Link>
          </div>
          {todaySchedules.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-8">Nenhuma aula hoje</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {todaySchedules.map(s => (
                <div key={s.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="text-xs font-mono text-slate-500 whitespace-nowrap">
                    {formatTime(s.start_time)} – {formatTime(s.end_time)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{s.teacher?.name}</p>
                    <p className="text-xs text-slate-400">{s.subject ?? '—'} · {s.room?.name}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Reposições de hoje */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">🔄 Reposições hoje</h2>
            <Link href="/makeups" className="text-xs text-blue-600 hover:underline">Ver todas →</Link>
          </div>
          {todayMakeups.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-8">Nenhuma reposição hoje</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {todayMakeups.map(m => (
                <div key={m.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="text-xs font-mono text-slate-500 whitespace-nowrap">
                    {formatTime(m.start_time)} – {formatTime(m.end_time)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {m.is_group ? m.group_name : m.student_name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {m.teacher?.name} · {m.modality === 'online' ? '🌐 Online' : m.room?.name ?? '—'}
                    </p>
                  </div>
                  <Badge className={STATUS_COLORS[m.status]}>
                    {STATUS_LABELS[m.status]}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, color }: {
  icon: React.ReactNode; label: string; value: number; color: string
}) {
  return (
    <Card className="p-5">
      <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${color} mb-3`}>
        {icon}
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </Card>
  )
}
