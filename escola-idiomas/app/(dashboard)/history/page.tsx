'use client'
// app/(dashboard)/history/page.tsx
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Card, PageHeader, LoadingSpinner, EmptyState, Badge } from '@/components/ui/Badge'
import { formatDate } from '@/lib/utils'
import type { ChangeHistory } from '@/lib/supabase/types'
import { format } from 'date-fns'

const ACTION_COLORS = {
  create: 'bg-green-100 text-green-700',
  update: 'bg-blue-100 text-blue-700',
  delete: 'bg-red-100 text-red-700',
}
const ACTION_LABELS = {
  create: 'Criado',
  update: 'Atualizado',
  delete: 'Removido',
}

export default function HistoryPage() {
  const { profile } = useAuth()
  const supabase = createClient()
  const [history, setHistory] = useState<ChangeHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('change_history')
      .select('*, user:profiles(name)')
      .order('created_at', { ascending: false })
      .limit(200)
    setHistory(data ?? [])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    if (profile?.role === 'direction' || profile?.role === 'admin') load()
  }, [profile, load])

  if (profile?.role === 'teacher') {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-slate-500">Acesso restrito.</p>
      </div>
    )
  }

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <PageHeader
        title="Histórico de Alterações"
        description="Todas as modificações no sistema"
      />

      {history.length === 0 ? (
        <EmptyState title="Sem histórico ainda" icon="📋" />
      ) : (
        <div className="space-y-2">
          {history.map(h => {
            const isOpen = expanded === h.id
            const data = isOpen && h.new_data ? h.new_data : null
            return (
              <Card key={h.id} className="overflow-hidden">
                <button
                  className="w-full px-5 py-3 flex items-center gap-4 text-left hover:bg-slate-50 transition-colors"
                  onClick={() => setExpanded(isOpen ? null : h.id)}
                >
                  <Badge className={ACTION_COLORS[h.action]}>
                    {ACTION_LABELS[h.action]}
                  </Badge>
                  <span className="text-sm font-medium text-slate-700 flex-1">
                    {h.table_name === 'makeups' ? '🔄 Reposição' : h.table_name}
                  </span>
                  <span className="text-xs text-slate-400">
                    {h.user && `${(h.user as { name?: string }).name} · `}
                    {format(new Date(h.created_at), 'dd/MM/yyyy HH:mm')}
                  </span>
                  <span className="text-slate-300 text-xs">{isOpen ? '▲' : '▼'}</span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-4 border-t border-slate-100">
                    <div className="grid md:grid-cols-2 gap-4 mt-3">
                      {h.old_data && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 mb-2">ANTES</p>
                          <pre className="text-xs bg-red-50 border border-red-100 rounded-lg p-3 overflow-auto max-h-48">
                            {JSON.stringify(h.old_data, null, 2)}
                          </pre>
                        </div>
                      )}
                      {h.new_data && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 mb-2">DEPOIS</p>
                          <pre className="text-xs bg-green-50 border border-green-100 rounded-lg p-3 overflow-auto max-h-48">
                            {JSON.stringify(h.new_data, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
