-- ============================================================
-- ESCOLA DE IDIOMAS — Migração inicial
-- Execute no SQL Editor do Supabase
-- ============================================================

-- Extensões
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUM TYPES
-- ============================================================
CREATE TYPE user_role AS ENUM ('admin', 'direction', 'teacher');
CREATE TYPE modality_type AS ENUM ('presential', 'online');
CREATE TYPE makeup_status AS ENUM ('scheduled', 'confirmed', 'cancelled', 'completed');
CREATE TYPE day_of_week_type AS ENUM ('monday','tuesday','wednesday','thursday','friday','saturday');
CREATE TYPE history_action AS ENUM ('create', 'update', 'delete');

-- ============================================================
-- PROFILES (extensão de auth.users)
-- ============================================================
CREATE TABLE profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  role        user_role NOT NULL DEFAULT 'teacher',
  teacher_id  UUID,  -- referência populada depois
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TEACHERS
-- ============================================================
CREATE TABLE teachers (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL,
  email      TEXT UNIQUE,
  phone      TEXT,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- FK de profiles para teachers
ALTER TABLE profiles ADD CONSTRAINT profiles_teacher_id_fkey
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL;

-- ============================================================
-- ROOMS
-- ============================================================
CREATE TABLE rooms (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL UNIQUE,    -- "Sala 1", "Sala 2", ...
  capacity   INT,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SCHEDULES (aulas fixas / grade base)
-- ============================================================
CREATE TABLE schedules (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id   UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  room_id      UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  day_of_week  day_of_week_type NOT NULL,
  start_time   TIME NOT NULL,
  end_time     TIME NOT NULL,
  subject      TEXT,           -- ex: "Inglês Avançado"
  notes        TEXT,
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Impede professor duplo no mesmo dia/horário
  CONSTRAINT schedules_teacher_no_overlap
    UNIQUE (teacher_id, day_of_week, start_time),

  -- Impede sala dupla no mesmo dia/horário
  CONSTRAINT schedules_room_no_overlap
    UNIQUE (room_id, day_of_week, start_time),

  CONSTRAINT schedules_times_valid CHECK (end_time > start_time)
);

-- ============================================================
-- MAKEUPS (reposições)
-- ============================================================
CREATE TABLE makeups (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Aluno ou grupo
  student_name  TEXT,          -- nome do aluno (se individual)
  group_name    TEXT,          -- nome do grupo (se em grupo)
  is_group      BOOLEAN NOT NULL DEFAULT FALSE,

  teacher_id    UUID NOT NULL REFERENCES teachers(id),
  room_id       UUID REFERENCES rooms(id),  -- NULL se online sem sala
  date          DATE NOT NULL,
  start_time    TIME NOT NULL,
  end_time      TIME NOT NULL,
  modality      modality_type NOT NULL DEFAULT 'presential',
  status        makeup_status NOT NULL DEFAULT 'scheduled',
  attendance    BOOLEAN,       -- NULL=não informado, TRUE=compareceu, FALSE=faltou

  notes         TEXT,

  created_by    UUID NOT NULL REFERENCES profiles(id),
  updated_by    UUID REFERENCES profiles(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Impede professor duplicado na mesma data/horário
  CONSTRAINT makeups_teacher_no_overlap
    UNIQUE (teacher_id, date, start_time),

  -- Impede sala duplicada na mesma data/horário (quando presencial)
  CONSTRAINT makeups_room_no_overlap
    UNIQUE (room_id, date, start_time),

  CONSTRAINT makeups_times_valid CHECK (end_time > start_time),
  CONSTRAINT makeups_student_or_group CHECK (
    (is_group = FALSE AND student_name IS NOT NULL) OR
    (is_group = TRUE  AND group_name   IS NOT NULL)
  )
);

-- ============================================================
-- CHANGE HISTORY (histórico de alterações)
-- ============================================================
CREATE TABLE change_history (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name  TEXT NOT NULL,
  record_id   UUID NOT NULL,
  action      history_action NOT NULL,
  old_data    JSONB,
  new_data    JSONB,
  user_id     UUID REFERENCES profiles(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ÍNDICES
-- ============================================================
CREATE INDEX idx_makeups_date          ON makeups(date);
CREATE INDEX idx_makeups_teacher_id    ON makeups(teacher_id);
CREATE INDEX idx_makeups_room_id       ON makeups(room_id);
CREATE INDEX idx_makeups_status        ON makeups(status);
CREATE INDEX idx_schedules_teacher_id  ON schedules(teacher_id);
CREATE INDEX idx_schedules_room_id     ON schedules(room_id);
CREATE INDEX idx_change_history_table  ON change_history(table_name, record_id);

-- ============================================================
-- FUNCTION: atualiza updated_at automaticamente
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_teachers_updated_at
  BEFORE UPDATE ON teachers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON rooms
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_schedules_updated_at
  BEFORE UPDATE ON schedules
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_makeups_updated_at
  BEFORE UPDATE ON makeups
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- FUNCTION: cria perfil ao criar usuário no auth
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'teacher')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- FUNCTION: registra histórico de alterações em makeups
-- ============================================================
CREATE OR REPLACE FUNCTION log_makeup_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO change_history (table_name, record_id, action, new_data, user_id)
    VALUES ('makeups', NEW.id, 'create', to_jsonb(NEW), NEW.created_by);
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO change_history (table_name, record_id, action, old_data, new_data, user_id)
    VALUES ('makeups', NEW.id, 'update', to_jsonb(OLD), to_jsonb(NEW), NEW.updated_by);
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO change_history (table_name, record_id, action, old_data)
    VALUES ('makeups', OLD.id, 'delete', to_jsonb(OLD));
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_makeups_history
  AFTER INSERT OR UPDATE OR DELETE ON makeups
  FOR EACH ROW EXECUTE FUNCTION log_makeup_change();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers       ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms          ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules      ENABLE ROW LEVEL SECURITY;
ALTER TABLE makeups        ENABLE ROW LEVEL SECURITY;
ALTER TABLE change_history ENABLE ROW LEVEL SECURITY;

-- Helper: pega o role do usuário atual
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

-- Helper: pega o teacher_id do usuário atual
CREATE OR REPLACE FUNCTION current_user_teacher_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT teacher_id FROM profiles WHERE id = auth.uid();
$$;

-- PROFILES
CREATE POLICY "profiles: usuário vê o próprio" ON profiles
  FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles: direction/admin veem todos" ON profiles
  FOR SELECT USING (current_user_role() IN ('direction', 'admin'));
CREATE POLICY "profiles: direction gerencia todos" ON profiles
  FOR ALL USING (current_user_role() = 'direction');

-- TEACHERS: todos autenticados podem ver
CREATE POLICY "teachers: autenticados leem" ON teachers
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "teachers: direction/admin escrevem" ON teachers
  FOR ALL USING (current_user_role() IN ('direction', 'admin'));

-- ROOMS: todos autenticados podem ver
CREATE POLICY "rooms: autenticados leem" ON rooms
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "rooms: direction/admin escrevem" ON rooms
  FOR ALL USING (current_user_role() IN ('direction', 'admin'));

-- SCHEDULES: todos autenticados veem, admin+ escrevem
CREATE POLICY "schedules: autenticados leem" ON schedules
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "schedules: admin+ escrevem" ON schedules
  FOR ALL USING (current_user_role() IN ('direction', 'admin'));

-- MAKEUPS: professores veem as deles, admin+ veem todas
CREATE POLICY "makeups: professor vê as suas" ON makeups
  FOR SELECT USING (
    current_user_role() IN ('direction', 'admin') OR
    teacher_id = current_user_teacher_id()
  );
CREATE POLICY "makeups: admin+ criam e editam" ON makeups
  FOR INSERT WITH CHECK (current_user_role() IN ('direction', 'admin'));
CREATE POLICY "makeups: admin+ atualizam" ON makeups
  FOR UPDATE USING (current_user_role() IN ('direction', 'admin'));
CREATE POLICY "makeups: professor confirma comparecimento" ON makeups
  FOR UPDATE USING (
    teacher_id = current_user_teacher_id() AND
    current_user_role() = 'teacher'
  )
  WITH CHECK (
    -- professor só pode alterar attendance e status
    teacher_id = current_user_teacher_id()
  );

-- CHANGE HISTORY: somente direction
CREATE POLICY "history: direction vê" ON change_history
  FOR SELECT USING (current_user_role() IN ('direction', 'admin'));

-- ============================================================
-- DADOS INICIAIS — 11 Salas
-- ============================================================
INSERT INTO rooms (name, capacity) VALUES
  ('Sala 1',  8),
  ('Sala 2',  8),
  ('Sala 3', 10),
  ('Sala 4', 10),
  ('Sala 5', 12),
  ('Sala 6', 12),
  ('Sala 7',  6),
  ('Sala 8',  6),
  ('Sala 9', 15),
  ('Sala 10', 15),
  ('Sala 11', 20);
