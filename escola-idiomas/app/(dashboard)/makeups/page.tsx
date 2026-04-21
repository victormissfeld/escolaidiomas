'use client'
// app/(dashboard)/makeups/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import {
  Card, Modal, PageHeader, LoadingSpinner, EmptyState, Badge
} from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import {
  formatDate, formatTime, STATUS_LABELS, STATUS_COLORS,
  MODALITY_LABELS, canEdit
} from '@/lib/utils'
import type { Makeup, Teacher, Room, MakeupFormData, MakeupStatus } from '@/lib/supabase/types'
import { Plus, Pencil, Trash2, CheckCircle, XCircle, Filter } from 'lucide-react'

const HOURS = ['07:00','07:30','08:00','08:30','09:00','09:30','10:00','10:30',
  '11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30',
  '15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30',
  '19:00','19:30','20:00','20:30','21:00','21:30','22:00']

const defaultForm: MakeupFormData = {
  is_group: false, teacher_id: '', room_id: '',
  date: new Date().toISOString().slice(0,10),
  start_time: '08:00', end_time: '09:00',
  modality: 'presential', status: 'scheduled',
  student_name: '', group_name: '', notes: '',
}

export default function MakeupsPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [makeups, setMakeups] = useState<Makeup[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Makeup | null>(null)
  const [form, setForm] = useState<MakeupFormData>(defaultForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Filtros
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterDate, setFilterDate] = useState<string>('')
  const [filterTeacher, setFilterTeacher] = useState<string>('all')

  const load = useCallback(async () => {
    setLoading(true)
    const q = supabase
      .from('makeups')
      .select('*, teacher:teachers(*), room:rooms(*), creator:profiles!makeups_created_by_fkey(name)')
      .order('date', { ascending: false })
      .order('start_time')

    if (profile?.role === 'teacher' && profile.teacher_id) {
      q.eq('teacher_id', profile.teacher_id)
    }

    const [mRes, tRes, rRes] = await Promise.all([
      q,
      supabase.from('teachers').select('*').eq('active', true).order('name'),
      supabase.from('rooms').select('*').eq('active', true).order('name'),
    ])
    setMakeups(mRes.data ?? [])
    setTeachers(tRes.data ?? [])
    setRooms(rRes.data ?? [])
    setLoading(false)
  }, [supabase, profile])

  useEffect(() => { if (profile) load() }, [profile, load])

  function openCreate() {
    setEditing(null)
    setForm({...defaultForm,
      teacher_id: profile?.role === 'teacher' && profile.teacher_id ? profile.teacher_id : (teachers[0]?.id ?? ''),
      room_id: rooms[0]?.id ?? '',
    })
    setError('')
    setModalOpen(true)
  }

  function openEdit(m: Makeup) {
    setEditing(m)
    setForm({
      is_group: m.is_group,
      student_name: m.student_name ?? '',
      group_name: m.group_name ?? '',
      teacher_id: m.teacher_id,
      room_id: m.room_id ?? '',
      date: m.date,
      start_time: m.start_time.slice(0,5),
      end_time: m.end_time.slice(0,5),
      modality: m.modality,
      status: m.status,
      notes: m.notes ?? '',
    })
    setError('')
    setModalOpen(true)
  }

  async function handleSave() {
    if (!form.teacher_id) { setError('Selecione um professor.'); return }
    if (!form.date) { setError('Informe a data.'); return }
    if (form.is_group && !form.group_name) { setError('Informe o nome do grupo.'); return }
    if (!form.is_group && !form.student_name) { setError('Informe o nome do aluno.'); return }

    setSaving(true)
    setError('')

    const payload: Record<string, unknown> = {
      is_group: form.is_group,
      student_name: form.is_group ? null : form.student_name,
      group_name: form.is_group ? form.group_name : null,
      teacher_id: form.teacher_id,
      room_id: form.modality === 'online' ? null : (form.room_id || null),
      date: form.date,
      start_time: form.start_time,
      end_time: form.end_time,
      modality: form.modality,
      status: form.status,
      notes: form.notes || null,
      updated_by: profile?.id,
    }

    let res
    if (editing) {
      res = await supabase.from('makeups').update(payload).eq('id', editing.id)
    } else {
      res = await supabase.from('makeups').insert({ ...payload, created_by: profile?.id })
    }

    if (res.error) {
      if (res.error.code === '23505') {
        if (res.error.message.includes('teacher'))
          setError('⚠️ Este professor já tem reposição nessa data/horário.')
        else if (res.error.message.includes('room'))
          setError('⚠️ Esta sala já está ocupada nessa data/horário.')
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
    if (!confirm('Cancelar esta reposição?')) return
    await supabase.from('makeups')
      .update({ status: 'cancelled', updated_by: profile?.id })
      .eq('id', id)
    load()
  }

  async function confirmAttendance(id: string, attended: boolean) {
    await supabase.from('makeups')
      .update({ attendance: attended, status: 'completed', updated_by: profile?.id })
      .eq('id', id)
    load()
  }

  // Aplicar filtros
  const filtered = makeups.filter(m => {
    if (filterStatus !== 'all' && m.status !== filterStatus) return false
    if (filterDate && m.date !== filterDate) return false
    if (filterTeacher !== 'all' && m.teacher_id !== filterTeacher) return false
    return true
  })

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <PageHeader
        title="Reposições"
        description={`${filtered.length} reposição(ões)`}
        action={canEdit(profile?.role) ? (
          <Button onClick={openCreate}><Plus size={16} /> Nova reposição</Button>
        ) : undefined}
      />

      {/* Filtros */}
      <Card className="p-4 mb-6">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-400" />
            <span className="text-sm font-medium text-slate-600">Filtros:</span>
          </div>
          {profile?.role !== 'teacher' && (
            <select
              value={filterTeacher}
              onChange={e => setFilterTeacher(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">Todos professores</option>
              {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          >
            <option value="all">Todos status</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          />
          {(filterStatus !== 'all' || filterDate || filterTeacher !== 'all') && (
            <button
              onClick={() => { setFilterStatus('all'); setFilterDate(''); setFilterTeacher('all') }}
              className="text-xs text-red-500 hover:underline"
            >
              Limpar
            </button>
          )}
        </div>
      </Card>

      {/* Lista */}
      {filtered.length === 0 ? (
        <EmptyState title="Nenhuma reposição encontrada" icon="📋" />
      ) : (
        <div className="space-y-3">
          {filtered.map(m => (
            <Card key={m.id} className="p-4">
              <div className="flex flex-wrap items-start gap-3">
                {/* Data/hora */}
                <div className="text-center min-w-[64px]">
                  <p className="text-xs text-slate-400">{formatDate(m.date, 'dd/MM')}</p>
                  <p className="text-sm font-mono font-semibold text-slate-700">
                    {formatTime(m.start_time)}
                  </p>
                  <p className="text-xs text-slate-400">{formatTime(m.end_time)}</p>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <p className="font-semibold text-slate-900">
                      {m.is_group ? `👥 ${m.group_name}` : `👤 ${m.student_name}`}
                    </p>
                    <Badge className={STATUS_COLORS[m.status]}>{STATUS_LABELS[m.status]}</Badge>
                    <Badge className={m.modality === 'online' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}>
                      {MODALITY_LABELS[m.modality]}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600">
                    🧑‍🏫 {m.teacher?.name}
                    {m.room && ` · 🚪 ${m.room.name}`}
                  </p>
                  {m.notes && <p className="text-xs text-slate-400 mt-1 italic">{m.notes}</p>}
                  {m.attendance !== null && (
                    <p className={`text-xs mt-1 font-medium ${m.attendance ? 'text-green-600' : 'text-red-600'}`}>
                      {m.attendance ? '✅ Compareceu' : '❌ Não compareceu'}
                    </p>
                  )}
                </div>

                {/* Ações */}
                <div className="flex items-center gap-1 flex-wrap">
                  {/* Confirmação de comparecimento — professor vê suas próprias */}
                  {profile?.role === 'teacher' &&
                    m.teacher_id === profile.teacher_id &&
                    m.status !== 'cancelled' &&
                    m.attendance === null && (
                    <>
                      <Button
                        size="sm" variant="secondary"
                        onClick={() => confirmAttendance(m.id, true)}
                        className="text-green-700 border-green-300"
                      >
                        <CheckCircle size={14} /> Confirmei
                      </Button>
                      <Button
                        size="sm" variant="secondary"
                        onClick={() => confirmAttendance(m.id, false)}
                        className="text-red-700 border-red-300"
                      >
                        <XCircle size={14} /> Não fui
                      </Button>
                    </>
                  )}

                  {/* Admin: confirmar comparecimento de qualquer reposição */}
                  {canEdit(profile?.role) && m.status !== 'cancelled' && m.attendance === null && (
                    <>
                      <Button size="sm" variant="secondary"
                        className="text-green-700 border-green-300"
                        onClick={() => confirmAttendance(m.id, true)}>
                        <CheckCircle size={14} /> Presente
                      </Button>
                      <Button size="sm" variant="secondary"
                        className="text-red-700 border-red-300"
                        onClick={() => confirmAttendance(m.id, false)}>
                        <XCircle size={14} /> Falta
                      </Button>
                    </>
                  )}

                  {canEdit(profile?.role) && (
                    <>
                      <button onClick={() => openEdit(m)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded">
                        <Pencil size={16} />
                      </button>
                      {m.status !== 'cancelled' && (
                        <button onClick={() => handleDelete(m.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar reposição' : 'Nova reposição'}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          {/* Tipo: individual ou grupo */}
          <div className="flex gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={!form.is_group}
                onChange={() => setForm(f => ({...f, is_group: false}))} />
              <span className="text-sm">Individual</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={form.is_group}
                onChange={() => setForm(f => ({...f, is_group: true}))} />
              <span className="text-sm">Grupo</span>
            </label>
          </div>

          {form.is_group ? (
            <Input label="Nome do grupo" value={form.group_name ?? ''}
              onChange={e => setForm(f => ({...f, group_name: e.target.value}))}
              placeholder="Ex: Turma Avançado A" />
          ) : (
            <Input label="Nome do aluno" value={form.student_name ?? ''}
              onChange={e => setForm(f => ({...f, student_name: e.target.value}))}
              placeholder="Nome completo" />
          )}

          <Select label="Professor" value={form.teacher_id}
            onChange={e => setForm(f => ({...f, teacher_id: e.target.value}))}
            disabled={profile?.role === 'teacher'}
          >
            <option value="">Selecione...</option>
            {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Data" type="date" value={form.date}
              onChange={e => setForm(f => ({...f, date: e.target.value}))} />
            <Select label="Modalidade" value={form.modality}
              onChange={e => setForm(f => ({...f, modality: e.target.value as 'presential'|'online'}))}>
              <option value="presential">Presencial</option>
              <option value="online">Online</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Início" value={form.start_time}
              onChange={e => setForm(f => ({...f, start_time: e.target.value}))}>
              {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
            </Select>
            <Select label="Fim" value={form.end_time}
              onChange={e => setForm(f => ({...f, end_time: e.target.value}))}>
              {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
            </Select>
          </div>

          {form.modality === 'presential' && (
            <Select label="Sala" value={form.room_id ?? ''}
              onChange={e => setForm(f => ({...f, room_id: e.target.value}))}>
              <option value="">Nenhuma</option>
              {rooms.map(r => <option key={r.id} value={r.id}>{r.name} ({r.capacity} pessoas)</option>)}
            </Select>
          )}

          <Select label="Status" value={form.status}
            onChange={e => setForm(f => ({...f, status: e.target.value as MakeupStatus}))}>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>

          <Textarea label="Observações" value={form.notes ?? ''} rows={3}
            onChange={e => setForm(f => ({...f, notes: e.target.value}))}
            placeholder="Informações adicionais..." />

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? 'Salvar' : 'Criar reposição'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
