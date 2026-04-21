'use client'
// app/(dashboard)/admin/rooms/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card, Modal, PageHeader, LoadingSpinner, EmptyState, Badge } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { Room } from '@/lib/supabase/types'
import { Plus, Pencil, Power } from 'lucide-react'

const emptyForm = { name: '', capacity: '' }

export default function AdminRoomsPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Room | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const q = supabase.from('rooms').select('*').order('name')
    if (!showInactive) q.eq('active', true)
    const { data } = await q
    setRooms(data ?? [])
    setLoading(false)
  }, [supabase, showInactive])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditing(null); setForm(emptyForm); setError(''); setModalOpen(true)
  }
  function openEdit(r: Room) {
    setEditing(r)
    setForm({ name: r.name, capacity: r.capacity?.toString() ?? '' })
    setError(''); setModalOpen(true)
  }

  async function handleSave() {
    if (!form.name.trim()) { setError('Nome obrigatório.'); return }
    setSaving(true); setError('')
    const payload = { name: form.name.trim(), capacity: form.capacity ? parseInt(form.capacity) : null }
    const res = editing
      ? await supabase.from('rooms').update(payload).eq('id', editing.id)
      : await supabase.from('rooms').insert(payload)
    if (res.error) {
      setError(res.error.code === '23505' ? 'Já existe uma sala com este nome.' : res.error.message)
      setSaving(false); return
    }
    setSaving(false); setModalOpen(false); load()
  }

  async function toggleActive(r: Room) {
    await supabase.from('rooms').update({ active: !r.active }).eq('id', r.id)
    load()
  }

  if (profile?.role === 'teacher') {
    return <div className="flex items-center justify-center h-64"><p className="text-slate-500">Acesso restrito.</p></div>
  }

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <PageHeader
        title="Salas"
        description="Gerenciar as 11 salas"
        action={
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
              <input type="checkbox" checked={showInactive}
                onChange={e => setShowInactive(e.target.checked)} />
              Inativos
            </label>
            <Button onClick={openCreate}><Plus size={16} /> Nova sala</Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {rooms.map(r => (
          <Card key={r.id} className="p-4">
            <div className="flex items-start justify-between mb-3">
              <p className="text-4xl">🚪</p>
              <Badge className={r.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}>
                {r.active ? 'Ativa' : 'Inativa'}
              </Badge>
            </div>
            <p className="font-bold text-slate-900">{r.name}</p>
            {r.capacity && <p className="text-sm text-slate-500">Capacidade: {r.capacity}</p>}
            <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
              <Button size="sm" variant="ghost" onClick={() => openEdit(r)}>
                <Pencil size={14} />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => toggleActive(r)}
                className={r.active ? 'text-red-600' : 'text-green-600'}>
                <Power size={14} />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {rooms.length === 0 && (
        <EmptyState title="Nenhuma sala cadastrada" icon="🚪"
          description="As 11 salas são criadas via migration SQL." />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={editing ? 'Editar sala' : 'Nova sala'}>
        <div className="space-y-4">
          <Input label="Nome da sala *" value={form.name}
            onChange={e => setForm(f => ({...f, name: e.target.value}))}
            placeholder="Ex: Sala 1" />
          <Input label="Capacidade" type="number" value={form.capacity}
            onChange={e => setForm(f => ({...f, capacity: e.target.value}))}
            placeholder="Ex: 10" />
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">{error}</div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} loading={saving}>{editing ? 'Salvar' : 'Criar'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
