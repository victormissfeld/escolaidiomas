// lib/utils.ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { DayOfWeek, MakeupStatus, ModalityType, UserRole } from './supabase/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date, fmt = 'dd/MM/yyyy') {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, fmt, { locale: ptBR })
}

export function formatTime(time: string) {
  // "HH:MM:SS" -> "HH:MM"
  return time.slice(0, 5)
}

export const DAY_LABELS: Record<DayOfWeek, string> = {
  monday:    'Segunda',
  tuesday:   'Terça',
  wednesday: 'Quarta',
  thursday:  'Quinta',
  friday:    'Sexta',
  saturday:  'Sábado',
}

export const DAYS_ORDER: DayOfWeek[] = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday',
]

export const STATUS_LABELS: Record<MakeupStatus, string> = {
  scheduled:  'Agendada',
  confirmed:  'Confirmada',
  cancelled:  'Cancelada',
  completed:  'Concluída',
}

export const STATUS_COLORS: Record<MakeupStatus, string> = {
  scheduled:  'bg-yellow-100 text-yellow-800',
  confirmed:  'bg-blue-100 text-blue-800',
  cancelled:  'bg-red-100 text-red-800',
  completed:  'bg-green-100 text-green-800',
}

export const MODALITY_LABELS: Record<ModalityType, string> = {
  presential: 'Presencial',
  online:     'Online',
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin:     'Administração',
  direction: 'Direção/Coord.',
  teacher:   'Professor',
}

export function canEdit(role: UserRole | undefined): boolean {
  return role === 'admin' || role === 'direction'
}

export function isDirection(role: UserRole | undefined): boolean {
  return role === 'direction'
}

// Converte day_of_week do banco para número JS (0=Dom, 1=Seg...)
export const DAY_TO_JS: Record<DayOfWeek, number> = {
  monday: 1, tuesday: 2, wednesday: 3,
  thursday: 4, friday: 5, saturday: 6,
}
