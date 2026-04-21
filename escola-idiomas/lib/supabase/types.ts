// lib/supabase/types.ts
// Tipos gerados manualmente com base no schema do banco

export type UserRole = 'admin' | 'direction' | 'teacher'
export type ModalityType = 'presential' | 'online'
export type MakeupStatus = 'scheduled' | 'confirmed' | 'cancelled' | 'completed'
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday'
export type HistoryAction = 'create' | 'update' | 'delete'

export interface Profile {
  id: string
  name: string
  role: UserRole
  teacher_id: string | null
  created_at: string
  updated_at: string
}

export interface Teacher {
  id: string
  name: string
  email: string | null
  phone: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export interface Room {
  id: string
  name: string
  capacity: number | null
  active: boolean
  created_at: string
  updated_at: string
}

export interface Schedule {
  id: string
  teacher_id: string
  room_id: string
  day_of_week: DayOfWeek
  start_time: string  // "HH:MM:SS"
  end_time: string
  subject: string | null
  notes: string | null
  active: boolean
  created_at: string
  updated_at: string
  // Joins
  teacher?: Teacher
  room?: Room
}

export interface Makeup {
  id: string
  student_name: string | null
  group_name: string | null
  is_group: boolean
  teacher_id: string
  room_id: string | null
  date: string           // "YYYY-MM-DD"
  start_time: string     // "HH:MM:SS"
  end_time: string
  modality: ModalityType
  status: MakeupStatus
  attendance: boolean | null
  notes: string | null
  created_by: string
  updated_by: string | null
  created_at: string
  updated_at: string
  // Joins
  teacher?: Teacher
  room?: Room
  creator?: Profile
  updater?: Profile
}

export interface ChangeHistory {
  id: string
  table_name: string
  record_id: string
  action: HistoryAction
  old_data: Record<string, unknown> | null
  new_data: Record<string, unknown> | null
  user_id: string | null
  created_at: string
  user?: Profile
}

// Forms
export interface MakeupFormData {
  student_name?: string
  group_name?: string
  is_group: boolean
  teacher_id: string
  room_id?: string
  date: string
  start_time: string
  end_time: string
  modality: ModalityType
  status: MakeupStatus
  notes?: string
}

export interface ScheduleFormData {
  teacher_id: string
  room_id: string
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  subject?: string
  notes?: string
}
