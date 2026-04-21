'use client'
// app/(dashboard)/rooms/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card, PageHeader, LoadingSpinner, Badge } from '@/components/ui/Badge'
import { formatTime, STATUS_COLORS, STATUS_LABELS, DAYS_ORDER, DAY_LABELS } from '@/lib/utils'
import { format } from 'date-fns'
import type { Room, Schedule, Makeup } from '@/lib/supabase/types'

type SlotInfo = {
  type: 'schedule' | 'makeup'
  label: string
  teacher: string
  sub?: string
  status?: string
}

type RoomGrid = {
  room: Room
  slots: Record<string, SlotInfo | null>  // key = "HH:MM"
}

const HOURS = [
  '07:00','07:30','08:00','08:30','09:00','09:30','10:00','10:30',
  '11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30',
  '15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30',
  '19:00','19:30','20:00','20:30','21:00','21:30',
]

const JS_TO_DAY = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'] as const

export default function RoomsPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [rooms, setRooms] = useState<Room[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [makeups, setMakeups] = useState<Makeup[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day')

  const load = useCallback(async () => {
    setLoading(true)
    const d = new Date(selectedDate + 'T12:00:00')
    const dayOfWeek = JS_TO_DAY[d.getDay()]

    const [rRes, sRes, mRes] = await Promise.all([
      supabase.from('rooms').select('*').eq('active', true).order('name'),
      supabase.from('schedules')
        .select('*, teacher:teachers(*), room:rooms(*)')
        .eq('day_of_week', dayOfWeek).eq('active', true),
      supabase.from('makeups')
        .select('*, teacher:teachers(*), room:rooms(*)')
        .eq('date', selectedDate)
        .neq('status', 'cancelled'),
    ])
    setRooms(rRes.data ?? [])
    setSchedules(sRes.data ?? [])
    setMakeups(mRes.data ?? [])
    setLoading(false)
  }, [supabase, selectedDate])

  useEffect(() => { if (profile) load() }, [profile, load])

  // Monta grid de sala x horário
  function buildGrid(): RoomGrid[] {
    return rooms.map(room => {
      const slots: Record<string, SlotInfo | null> = {}
      for (const h of HOURS) slots[h] = null

      // Aulas fixas
      for (const s of schedules.filter(s => s.room_id === room.id)) {
        const key = s.start_time.slice(0, 5)
        if (slots[key] !== undefined) {
          slots[key] = {
            type: 'schedule',
            label: s.subject ?? 'Aula',
            teacher: s.teacher?.name ?? '',
          }
        }
      }

      // Reposições
      for (const m of makeups.filter(m => m.room_id === room.id)) {
        const key = m.start_time.slice(0, 5)
        if (slots[key] !== undefined) {
          slots[key] = {
            type: 'makeup',
            label: m.is_group ? (m.group_name ?? '') : (m.student_name ?? ''),
            teacher: m.teacher?.name ?? '',
            status: m.status,
          }
        }
      }

      return { room, slots }
    })
  }

  const grid = buildGrid()
  const occupiedCount = makeups.filter(m => m.room_id).length +
    schedules.filter(s => rooms.some(r => r.id === s.room_id)).length

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <PageHeader
        title="Controle de Salas"
        description={`${rooms.length} salas · ${occupiedCount} ocupações`}
      />

      {/* Filtro de data */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-slate-600">Data:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          />
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-blue-200 inline-block"/>Aula fixa
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-200 inline-block"/>Reposição
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-slate-100 inline-block border border-dashed border-slate-300"/>Livre
          </span>
        </div>
      </div>

      {/* Grid horizontal — scroll */}
      <div className="overflow-x-auto">
        <div className="min-w-[700px]">
          {/* Header de horários */}
          <div className="grid gap-0" style={{ gridTemplateColumns: `160px repeat(${HOURS.length}, minmax(60px, 1fr))` }}>
            <div className="text-xs font-semibold text-slate-500 px-3 py-2">Sala</div>
            {HOURS.map(h => (
              <div key={h} className="text-xs text-slate-400 text-center py-2 border-l border-slate-100">{h}</div>
            ))}
          </div>

          {/* Linhas por sala */}
          {grid.map(({ room, slots }) => (
            <div key={room.id} className="grid border-t border-slate-100"
              style={{ gridTemplateColumns: `160px repeat(${HOURS.length}, minmax(60px, 1fr))` }}>
              {/* Nome da sala */}
              <div className="px-3 py-2 flex items-center">
                <span className="text-sm font-medium text-slate-700">{room.name}</span>
                {room.capacity && (
                  <span className="ml-1.5 text-xs text-slate-400">({room.capacity})</span>
                )}
              </div>

              {/* Slots */}
              {HOURS.map(h => {
                const slot = slots[h]
                return (
                  <div key={h} className="border-l border-slate-100 px-0.5 py-1 min-h-[52px]">
                    {slot ? (
                      <div className={`rounded text-xs p-1 h-full
                        ${slot.type === 'schedule' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}
                      `}>
                        <div className="font-medium truncate">{slot.label}</div>
                        <div className="truncate opacity-75">{slot.teacher}</div>
                      </div>
                    ) : (
                      <div className="rounded border border-dashed border-slate-200 bg-slate-50 h-full min-h-[40px]"/>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Resumo de ocupação */}
      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-slate-900">{rooms.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Total de salas</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-blue-600">{schedules.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Aulas fixas hoje</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{makeups.filter(m => m.room_id).length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Reposições hoje</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">
            {rooms.length - new Set([
              ...schedules.map(s => s.room_id),
              ...makeups.filter(m => m.room_id).map(m => m.room_id),
            ]).size}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Salas sem uso</p>
        </Card>
      </div>
    </div>
  )
}
