-- ============================================================
-- THE GIRLS — first-teacher onboarding (one-time)
-- Migration 004.
-- ============================================================

create extension if not exists pgcrypto;

create table tuition_onboarding_claims (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  used_at timestamptz,
  used_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now()
);

alter table tuition_onboarding_claims enable row level security;
-- No client policies: only service role can touch this table.

create or replace function tuition_claim_first_teacher(p_user_id uuid, p_token text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_hash text := encode(digest(p_token, 'sha256'), 'hex');
  v_claim tuition_onboarding_claims%rowtype;
  v_ws uuid;
begin
  select * into v_claim from tuition_onboarding_claims where token_hash = v_hash;
  if v_claim is null or v_claim.used_at is not null then
    raise exception 'invalid or already-used onboarding token';
  end if;

  insert into tuition_workspaces (name, slug)
  values ('The Girls Tuition', 'the-girls')
  returning id into v_ws;

  insert into tuition_profiles (id, workspace_id, role, full_name)
  values (p_user_id, v_ws, 'teacher', 'Teacher');

  insert into tuition_teachers (id, workspace_id) values (p_user_id, v_ws);

  update tuition_onboarding_claims set used_at = now(), used_by = p_user_id where id = v_claim.id;

  insert into tuition_audit_logs (workspace_id, actor_id, action, entity, entity_id, details)
  values (v_ws, p_user_id, 'claim_first_teacher', 'tuition_profiles', p_user_id::text, '{}');
end;
$$;
