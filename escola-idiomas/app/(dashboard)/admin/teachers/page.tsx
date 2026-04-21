'use client'
// app/(dashboard)/admin/teachers/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card, Modal, PageHeader, LoadingSpinner, EmptyState, Badge } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { Teacher } from '@/lib/supabase/types'
import { Plus, Pencil, Power } from 'lucide-react'

const emptyForm = { name: '', email: '', phone: '' }

export default function AdminTeachersPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Teacher | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const q = supabase.from('teachers').select('*').order('name')
    if (!showInactive) q.eq('active', true)
    const { data } = await q
    setTeachers(data ?? [])
    setLoading(false)
  }, [supabase, showInactive])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setError('')
    setModalOpen(true)
  }

  function openEdit(t: Teacher) {
    setEditing(t)
    setForm({ name: t.name, email: t.email ?? '', phone: t.phone ?? '' })
    setError('')
    setModalOpen(true)
  }

  async function handleSave() {
    if (!form.name.trim()) { setError('Nome obrigatório.'); return }
    setSaving(true)
    setError('')
    const payload = { name: form.name.trim(), email: form.email || null, phone: form.phone || null }
    const res = editing
      ? await supabase.from('teachers').update(payload).eq('id', editing.id)
      : await supabase.from('teachers').insert(payload)
    if (res.error) { setError(res.error.message); setSaving(false); return }
    setSaving(false)
    setModalOpen(false)
    load()
  }

  async function toggleActive(t: Teacher) {
    await supabase.from('teachers').update({ active: !t.active }).eq('id', t.id)
    load()
  }

  if (profile?.role === 'teacher') {
    return <div className="flex items-center justify-center h-64"><p className="text-slate-500">Acesso restrito.</p></div>
  }

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <PageHeader
        title="Professores"
        description="Cadastro de professores"
        action={
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
              <input type="checkbox" checked={showInactive}
                onChange={e => setShowInactive(e.target.checked)} />
              Inativos
            </label>
            <Button onClick={openCreate}><Plus size={16} /> Novo professor</Button>
          </div>
        }
      />

      {teachers.length === 0 ? (
        <EmptyState title="Nenhum professor cadastrado" icon="👩‍🏫"
          description="Clique em 'Novo professor' para começar." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {teachers.map(t => (
            <Card key={t.id} className="p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-semibold text-slate-900">{t.name}</p>
                  {t.email && <p className="text-xs text-slate-500">{t.email}</p>}
                  {t.phone && <p className="text-xs text-slate-500">{t.phone}</p>}
                </div>
                <Badge className={t.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}>
                  {t.active ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button size="sm" variant="ghost" onClick={() => openEdit(t)}>
                  <Pencil size={14} /> Editar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => toggleActive(t)}
                  className={t.active ? 'text-red-600' : 'text-green-600'}>
                  <Power size={14} /> {t.active ? 'Desativar' : 'Ativar'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={editing ? 'Editar professor' : 'Novo professor'}>
        <div className="space-y-4">
          <Input label="Nome *" value={form.name}
            onChange={e => setForm(f => ({...f, name: e.target.value}))}
            placeholder="Nome completo" />
          <Input label="E-mail" type="email" value={form.email}
            onChange={e => setForm(f => ({...f, email: e.target.value}))}
            placeholder="professor@email.com" />
          <Input label="Telefone" value={form.phone}
            onChange={e => setForm(f => ({...f, phone: e.target.value}))}
            placeholder="(47) 99999-9999" />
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
