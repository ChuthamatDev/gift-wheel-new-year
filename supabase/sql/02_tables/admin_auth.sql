-- =====================================================================
-- Tables: public.app_admin_credentials & public.app_admin_sessions
-- Single-role, single-person Admin auth (enforced by single_admin_guard UNIQUE)
-- with bcrypt password hashes and server-issued opaque session tokens.
-- =====================================================================
create table if not exists public.app_admin_credentials (
  username text primary key,
  password_hash text not null,
  role text not null default 'admin' check (role = 'admin'),
  single_admin_guard boolean not null default true unique check (single_admin_guard = true),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_admin_sessions (
  token text primary key,
  username text not null references public.app_admin_credentials(username) on update cascade on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
