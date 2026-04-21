'use client'
// app/(dashboard)/admin/users/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card, Modal, PageHeader, LoadingSpinner, EmptyState, Badge } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ROLE_LABELS, canEdit } from '@/lib/utils'
import type { Profile, Teacher, UserRole } from '@/lib/supabase/types'
import { Plus, Pencil } from 'lucide-react'

interface UserForm {
  name: string
  email: string
  password: string
  role: UserRole
  teacher_id: string
}

const defaultForm: UserForm = {
  name: '', email: '', password: '', role: 'teacher', teacher_id: ''
}

export default function AdminUsersPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [users, setUsers] = useState<Profile[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Profile | null>(null)
  const [form, setForm] = useState<UserForm>(defaultForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [uRes, tRes] = await Promise.all([
      supabase.from('profiles').select('*').order('name'),
      supabase.from('teachers').select('*').eq('active', true).order('name'),
    ])
    setUsers(uRes.data ?? [])
    setTeachers(tRes.data ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    if (profile?.role === 'direction') load()
  }, [profile, load])

  function openCreate() {
    setEditing(null); setForm(defaultForm); setError(''); setModalOpen(true)
  }

  function openEdit(u: Profile) {
    setEditing(u)
    setForm({ name: u.name, email: '', password: '', role: u.role, teacher_id: u.teacher_id ?? '' })
    setError(''); setModalOpen(true)
  }

  async function handleSave() {
    if (!form.name.trim()) { setError('Nome obrigatório.'); return }
    setSaving(true); setError('')

    if (editing) {
      // Atualiza apenas o profile (não pode trocar email/senha via client)
      const { error } = await supabase.from('profiles').update({
        name: form.name.trim(),
        role: form.role,
        teacher_id: form.role === 'teacher' ? (form.teacher_id || null) : null,
      }).eq('id', editing.id)
      if (error) { setError(error.message); setSaving(false); return }
    } else {
      // Cria usuário via Auth (requer Service Role - em produção use API Route)
      if (!form.email || !form.password) {
        setError('E-mail e senha obrigatórios para novo usuário.'); setSaving(false); return
      }
      const { data, error } = await supabase.auth.admin.createUser({
        email: form.email,
        password: form.password,
        user_metadata: {
          name: form.name.trim(),
          role: form.role,
        },
        email_confirm: true,
      })
      if (error) {
        // Fallback: sign up normal (sem admin)
        const { error: signUpErr } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: { data: { name: form.name.trim(), role: form.role } }
        })
        if (signUpErr) { setError(signUpErr.message); setSaving(false); return }
      }
    }
    setSaving(false); setModalOpen(false); load()
  }

  if (profile?.role !== 'direction') {
    return <div className="flex items-center justify-center h-64"><p className="text-slate-500">Acesso restrito à direção.</p></div>
  }

  if (loading) return <LoadingSpinner />

  const ROLE_BADGE: Record<UserRole, string> = {
    direction: 'bg-purple-100 text-purple-700',
    admin:     'bg-blue-100 text-blue-700',
    teacher:   'bg-green-100 text-green-700',
  }

  return (
    <div>
      <PageHeader
        title="Usuários"
        description="Gerenciar acessos ao sistema"
        action={
          <Button onClick={openCreate}><Plus size={16} /> Novo usuário</Button>
        }
      />

      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 rounded-lg mb-6">
        ⚠️ Para criar usuários, o Supabase deve ter a autenticação habilitada. Use o painel do Supabase para criar usuários em produção ou configure uma API Route com a Service Role Key.
      </div>

      {users.length === 0 ? (
        <EmptyState title="Nenhum usuário" icon="👤" />
      ) : (
        <div className="space-y-2">
          {users.map(u => (
            <Card key={u.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-slate-900">{u.name}</p>
                <p className="text-xs text-slate-400">{u.id}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge className={ROLE_BADGE[u.role]}>{ROLE_LABELS[u.role]}</Badge>
                <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>
                  <Pencil size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={editing ? 'Editar usuário' : 'Novo usuário'}>
        <div className="space-y-4">
          <Input label="Nome *" value={form.name}
            onChange={e => setForm(f => ({...f, name: e.target.value}))}
            placeholder="Nome completo" />
          {!editing && (
            <>
              <Input label="E-mail *" type="email" value={form.email}
                onChange={e => setForm(f => ({...f, email: e.target.value}))}
                placeholder="usuario@escola.com" />
              <Input label="Senha provisória *" type="password" value={form.password}
                onChange={e => setForm(f => ({...f, password: e.target.value}))}
                placeholder="Mínimo 6 caracteres" />
            </>
          )}
          <Select label="Perfil de acesso" value={form.role}
            onChange={e => setForm(f => ({...f, role: e.target.value as UserRole}))}>
            <option value="teacher">Professor</option>
            <option value="admin">Administração/Recepção</option>
            <option value="direction">Direção/Coordenação</option>
          </Select>
          {form.role === 'teacher' && (
            <Select label="Vincular a professor" value={form.teacher_id}
              onChange={e => setForm(f => ({...f, teacher_id: e.target.value}))}>
              <option value="">Nenhum</option>
              {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          )}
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
