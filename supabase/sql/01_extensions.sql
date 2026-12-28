-- =====================================================================
-- Extensions & Search Path
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions;
