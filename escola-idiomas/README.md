# 🌍 Escola de Idiomas — Sistema de Gestão

Sistema web responsivo para gerenciamento de professores, salas e reposições.

## Stack
- **Next.js 14** (App Router + TypeScript)
- **Supabase** (PostgreSQL + Auth + RLS)
- **Tailwind CSS**

---

## 🚀 Setup Local

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar Supabase

1. Acesse [supabase.com](https://supabase.com) e crie um projeto gratuito
2. Vá em **SQL Editor** e execute o arquivo:
   ```
   supabase/migrations/001_initial.sql
   ```
3. Copie as credenciais em **Settings → API**

### 3. Variáveis de ambiente
```bash
cp .env.local.example .env.local
```
Edite `.env.local` com suas credenciais do Supabase:
```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU_PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua_anon_key
SUPABASE_SERVICE_ROLE_KEY=sua_service_role_key
```

### 4. Criar primeiro usuário (Direção)

No painel Supabase → **Authentication → Users → Add User**:
- Email: diretor@escola.com
- Password: (defina uma senha)

Após criar, vá em **Table Editor → profiles** e atualize o `role` para `direction`.

### 5. Rodar localmente
```bash
npm run dev
```
Acesse: http://localhost:3000

---

## 📁 Estrutura de pastas

```
app/
  login/                  # Página de login
  (dashboard)/            # Área autenticada
    page.tsx              # Dashboard — visão do dia
    schedule/             # Agenda semanal de professores
    rooms/                # Controle de salas (grid horário)
    makeups/              # Reposições (CRUD completo)
    history/              # Histórico de alterações
    admin/
      teachers/           # CRUD de professores
      rooms/              # CRUD de salas
      users/              # Gestão de usuários

components/
  AuthProvider.tsx        # Context de autenticação
  layout/Sidebar.tsx      # Navegação lateral responsiva
  ui/                     # Button, Input, Badge, Modal...

lib/
  supabase/
    client.ts             # Cliente browser
    server.ts             # Cliente server-side
    types.ts              # Tipos TypeScript do banco

supabase/
  migrations/001_initial.sql  # Schema completo do banco
```

---

## 🔐 Perfis de Acesso

| Perfil | Acesso |
|--------|--------|
| **teacher** | Vê sua agenda, suas reposições, confirma comparecimento |
| **admin** | Cadastra/edita reposições, visualiza agenda/salas |
| **direction** | Acesso total — incluindo usuários e histórico |

---

## 🗄️ Banco de Dados

### Tabelas principais
- `profiles` — usuários (extensão de auth.users)
- `teachers` — cadastro de professores
- `rooms` — 11 salas (já inseridas na migration)
- `schedules` — grade fixa semanal
- `makeups` — reposições com todos os campos
- `change_history` — log automático via trigger

### Regras anti-conflito
- Constraints UNIQUE impedem professor/sala duplicados no mesmo horário
- Código `23505` detectado no frontend com mensagem amigável

---

## 📱 Responsividade
- Sidebar: recolhível no mobile com overlay
- Grid de salas: scroll horizontal no mobile  
- Formulários: responsivos com grid adaptável
- Botões de confirmação de comparecimento otimizados para toque

---

## 🔧 Próximos passos sugeridos
1. API Route para criação de usuários com Service Role Key
2. Notificações por e-mail ao criar reposição
3. Exportar agenda para PDF/Excel
4. Visualização de conflitos entre grade fixa e reposições
5. Dashboard com relatórios mensais de reposições
