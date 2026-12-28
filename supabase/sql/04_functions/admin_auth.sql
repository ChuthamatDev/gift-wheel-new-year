-- =====================================================================
-- Admin Authentication RPCs (Login / Verify Session / Logout)
-- Uses pgcrypto bcrypt verification and 30-day opaque server-issued tokens.
-- =====================================================================

create or replace function public.admin_login(
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin record;
  v_token text;
begin
  select username, password_hash, role
  into v_admin
  from public.app_admin_credentials
  where lower(username) = lower(btrim(coalesce(p_username, '')))
    and role = 'admin'
  limit 1;

  if v_admin is null or v_admin.password_hash <> crypt(coalesce(p_password, ''), v_admin.password_hash) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_credentials');
  end if;

  -- Clean up expired sessions before issuing a new token
  delete from public.app_admin_sessions where expires_at <= now();

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.app_admin_sessions (token, username, expires_at)
  values (v_token, v_admin.username, now() + interval '30 days');

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'username', v_admin.username,
    'role', v_admin.role
  );
end;
$$;

grant execute on function public.admin_login(text, text) to anon, authenticated;

create or replace function public.admin_verify_session(p_token text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(p_token, '') <> ''
    and exists (
      select 1
      from public.app_admin_sessions s
      join public.app_admin_credentials a on a.username = s.username
      where s.token = p_token
        and s.expires_at > now()
        and a.role = 'admin'
    );
$$;

grant execute on function public.admin_verify_session(text) to anon, authenticated;

create or replace function public.admin_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(p_token, '') <> '' then
    delete from public.app_admin_sessions where token = p_token;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_logout(text) to anon, authenticated;
