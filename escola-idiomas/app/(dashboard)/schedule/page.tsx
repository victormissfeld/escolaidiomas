'use client'
// app/(dashboard)/schedule/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card, Modal, PageHeader, LoadingSpinner, EmptyState } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import {
  DAY_LABELS, DAYS_ORDER, formatTime, canEdit
} from '@/lib/utils'
import type { Schedule, Teacher, Room, ScheduleFormData, DayOfWeek } from '@/lib/supabase/types'
import { Plus, Pencil, Trash2 } from 'lucide-react'

const HOURS = ['07:00','07:30','08:00','08:30','09:00','09:30','10:00','10:30',
  '11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30',
  '15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30',
  '19:00','19:30','20:00','20:30','21:00','21:30','22:00']

const defaultForm: ScheduleFormData = {
  teacher_id: '', room_id: '', day_of_week: 'monday',
  start_time: '08:00', end_time: '09:00', subject: '', notes: '',
}

export default function SchedulePage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Schedule | null>(null)
  const [form, setForm] = useState<ScheduleFormData>(defaultForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [filterTeacher, setFilterTeacher] = useState<string>('all')

  const load = useCallback(async () => {
    setLoading(true)
    const [sRes, tRes, rRes] = await Promise.all([
      supabase.from('schedules').select('*, teacher:teachers(*), room:rooms(*)')
        .eq('active', true).order('start_time'),
      supabase.from('teachers').select('*').eq('active', true).order('name'),
      supabase.from('rooms').select('*').eq('active', true).order('name'),
    ])
    setSchedules(sRes.data ?? [])
    setTeachers(tRes.data ?? [])
    setRooms(rRes.data ?? [])

    // Teacher profile: pre-select filter
    if (profile?.role === 'teacher' && profile.teacher_id) {
      setFilterTeacher(profile.teacher_id)
    }
    setLoading(false)
  }, [supabase, profile])

  useEffect(() => { if (profile) load() }, [profile, load])

  function openCreate() {
    setEditing(null)
    setForm({...defaultForm, teacher_id: teachers[0]?.id ?? '', room_id: rooms[0]?.id ?? ''})
    setError('')
    setModalOpen(true)
  }

  function openEdit(s: Schedule) {
    setEditing(s)
    setForm({
      teacher_id: s.teacher_id, room_id: s.room_id,
      day_of_week: s.day_of_week, start_time: s.start_time.slice(0,5),
      end_time: s.end_time.slice(0,5), subject: s.subject ?? '', notes: s.notes ?? '',
    })
    setError('')
    setModalOpen(true)
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    const payload = { ...form }

    let res
    if (editing) {
      res = await supabase.from('schedules').update(payload).eq('id', editing.id)
    } else {
      res = await supabase.from('schedules').insert(payload)
    }

    if (res.error) {
      if (res.error.code === '23505') {
        if (res.error.message.includes('teacher')) setError('⚠️ Este professor já tem aula nesse dia/horário.')
        else if (res.error.message.includes('room')) setError('⚠️ Esta sala já está ocupada nesse dia/horário.')
        else setError('Conflito de horário detectado.')
      } else {
        setError(res.error.message)
      }
      setSaving(false)
      return
    }
    setSaving(false)
    setModalOpen(false)
    load()
  }

  async function handleDelete(id: string) {
    if (!confirm('Remover esta aula da grade?')) return
    await supabase.from('schedules').update({ active: false }).eq('id', id)
    load()
  }

  const filtered = filterTeacher === 'all'
    ? schedules
    : schedules.filter(s => s.teacher_id === filterTeacher)

  // Organiza por dia
  const byDay = DAYS_ORDER.reduce((acc, day) => {
    acc[day] = filtered.filter(s => s.day_of_week === day)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
    return acc
  }, {} as Record<DayOfWeek, Schedule[]>)

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <PageHeader
        title="Agenda de Professores"
        description="Grade semanal de aulas fixas"
        action={canEdit(profile?.role) ? (
          <Button onClick={openCreate}><Plus size={16} /> Nova aula</Button>
        ) : undefined}
      />

      {/* Filtro de professor */}
      {profile?.role !== 'teacher' && (
        <div className="mb-6 flex items-center gap-3">
          <label className="text-sm font-medium text-slate-600">Filtrar professor:</label>
          <select
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            value={filterTeacher}
            onChange={e => setFilterTeacher(e.target.value)}
          >
            <option value="all">Todos</option>
            {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      )}

      {/* Grade semanal */}
      <div className="grid gap-4">
        {DAYS_ORDER.map(day => (
          <Card key={day} className="overflow-hidden">
            <div className="bg-slate-50 px-5 py-3 border-b border-slate-200">
              <h2 className="font-semibold text-slate-700">{DAY_LABELS[day]}</h2>
            </div>
            {byDay[day].length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-5">Nenhuma aula</p>
            ) : (
              <div className="divide-y divide-slate-50">
                {byDay[day].map(s => (
                  <div key={s.id} className="px-5 py-3 flex items-center gap-4">
                    <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                      {formatTime(s.start_time)} – {formatTime(s.end_time)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{s.teacher?.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.subject ?? '—'} · {s.room?.name}
                      </p>
                    </div>
                    {canEdit(profile?.role) && (
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(s)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 rounded">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => handleDelete(s.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Modal criar/editar */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar aula' : 'Nova aula na grade'}
      >
        <div className="space-y-4">
          <Select
            label="Professor"
            value={form.teacher_id}
            onChange={e => setForm(f => ({...f, teacher_id: e.target.value}))}
          >
            <option value="">Selecione...</option>
            {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>

          <Select
            label="Sala"
            value={form.room_id}
            onChange={e => setForm(f => ({...f, room_id: e.target.value}))}
          >
            <option value="">Selecione...</option>
            {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>

          <Select
            label="Dia da semana"
            value={form.day_of_week}
            onChange={e => setForm(f => ({...f, day_of_week: e.target.value as DayOfWeek}))}
          >
            {DAYS_ORDER.map(d => <option key={d} value={d}>{DAY_LABELS[d]}</option>)}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Início"
              value={form.start_time}
              onChange={e => setForm(f => ({...f, start_time: e.target.value}))}
            >
              {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
            </Select>
            <Select
              label="Fim"
              value={form.end_time}
              onChange={e => setForm(f => ({...f, end_time: e.target.value}))}
            >
              {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
            </Select>
          </div>

          <Input
            label="Disciplina (opcional)"
            value={form.subject ?? ''}
            onChange={e => setForm(f => ({...f, subject: e.target.value}))}
            placeholder="Ex: Inglês Avançado"
          />

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
