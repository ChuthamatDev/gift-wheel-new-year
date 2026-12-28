-- =====================================================================
-- Table: public.wheel_state
-- Stores shared New Year wheel room state (participants, color assignments,
-- gift exchange draws, grand prize eliminations, and host rev counter).
-- =====================================================================
create table if not exists public.wheel_state (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
