-- ============================================================
-- THE GIRLS — helper RPCs + private storage bucket
-- Migration 003.
-- ============================================================

-- ------------------------------------------------------------
-- Mark attendance for a session in one transaction.
-- Only teachers may call. Prevents duplicate rows via upsert.
-- ------------------------------------------------------------
create or replace function tuition_mark_attendance(
  p_session_id uuid,
  p_rows jsonb
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_ws uuid;
  r jsonb;
begin
  if not is_teacher() then
    raise exception 'forbidden';
  end if;

  select workspace_id into v_ws from tuition_attendance_sessions where id = p_session_id;
  if v_ws is null or v_ws <> auth_workspace_id() then
    raise exception 'session not found';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    insert into tuition_attendance_records (session_id, student_id, status, remarks)
    values (
      p_session_id,
      (r->>'student_id')::uuid,
      (r->>'status')::attendance_status,
      nullif(r->>'remarks','')
    )
    on conflict (session_id, student_id)
    do update set status = excluded.status,
                  remarks = excluded.remarks,
                  updated_at = now();

    if (r->>'status') = 'leave' then
      update tuition_leave_requests
        set status = 'approved', reviewed_at = now()
      where student_id = (r->>'student_id')::uuid
        and status = 'pending'
        and current_date between start_date and end_date;
    end if;
  end loop;
end;
$$;

-- ------------------------------------------------------------
-- Parent submits a payment with proof (always pending).
-- ------------------------------------------------------------
create or replace function tuition_submit_parent_payment(
  p_student_id uuid,
  p_fee_period_id uuid,
  p_amount numeric,
  p_method payment_method,
  p_paid_on date,
  p_reference text default null,
  p_notes text default null,
  p_proof_path text default null,
  p_proof_content_type text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_ws uuid;
  v_period tuition_fee_periods%rowtype;
  v_verified_paid numeric;
  v_pending_paid numeric;
  v_payment_id uuid;
begin
  if not is_parent_of(p_student_id) then
    raise exception 'forbidden';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid amount';
  end if;

  v_ws := auth_workspace_id();
  if v_ws is null then
    raise exception 'workspace not found';
  end if;

  if p_fee_period_id is not null then
    select * into v_period from tuition_fee_periods
      where id = p_fee_period_id and student_id = p_student_id and workspace_id = v_ws;
    if v_period is null then
      raise exception 'fee period mismatch';
    end if;

    select coalesce(sum(amount), 0) into v_verified_paid
      from tuition_payments
      where fee_period_id = p_fee_period_id and verification = 'verified';
    select coalesce(sum(amount), 0) into v_pending_paid
      from tuition_payments
      where fee_period_id = p_fee_period_id and verification = 'pending';

    if (v_verified_paid + v_pending_paid + p_amount) > greatest(0, v_period.amount - v_period.discount) then
      raise exception 'amount exceeds remaining balance';
    end if;
  end if;

  insert into tuition_payments (
    workspace_id, student_id, fee_period_id, amount, method, paid_on,
    reference, notes, verification, submitted_by
  ) values (
    v_ws, p_student_id, p_fee_period_id, p_amount, p_method, coalesce(p_paid_on, current_date),
    nullif(trim(coalesce(p_reference, '')), ''),
    nullif(trim(coalesce(p_notes, '')), ''),
    'pending', auth.uid()
  ) returning id into v_payment_id;

  if nullif(trim(coalesce(p_proof_path, '')), '') is not null then
    insert into tuition_payment_proofs (payment_id, storage_path, content_type, uploaded_by)
    values (v_payment_id, p_proof_path, p_proof_content_type, auth.uid());
  end if;

  insert into tuition_audit_logs (workspace_id, actor_id, action, entity, entity_id, details)
  values (v_ws, auth.uid(), 'payment_submitted', 'tuition_payments', v_payment_id::text,
          jsonb_build_object('amount', p_amount, 'method', p_method, 'fee_period_id', p_fee_period_id));

  return v_payment_id;
end;
$$;

-- ------------------------------------------------------------
-- Teacher records an offline cash/UPI payment (immediately verified).
-- ------------------------------------------------------------
create or replace function tuition_teacher_record_offline_payment(
  p_student_id uuid,
  p_fee_period_id uuid,
  p_amount numeric,
  p_method payment_method,
  p_paid_on date,
  p_reference text default null,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_ws uuid;
  v_period tuition_fee_periods%rowtype;
  v_total_paid numeric;
  v_payment_id uuid;
begin
  if not is_teacher() then
    raise exception 'forbidden';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid amount';
  end if;

  v_ws := auth_workspace_id();
  if not exists (select 1 from tuition_students where id = p_student_id and workspace_id = v_ws) then
    raise exception 'student not found';
  end if;

  if p_fee_period_id is not null then
    select * into v_period from tuition_fee_periods
      where id = p_fee_period_id and student_id = p_student_id and workspace_id = v_ws;
    if v_period is null then
      raise exception 'fee period mismatch';
    end if;

    select coalesce(sum(amount), 0) into v_total_paid
      from tuition_payments
      where fee_period_id = p_fee_period_id and verification = 'verified';

    if (v_total_paid + p_amount) > greatest(0, v_period.amount - v_period.discount) then
      raise exception 'amount exceeds remaining balance';
    end if;
  end if;

  insert into tuition_payments (
    workspace_id, student_id, fee_period_id, amount, method, paid_on,
    reference, notes, verification, submitted_by, verified_by, verified_at
  ) values (
    v_ws, p_student_id, p_fee_period_id, p_amount, p_method, coalesce(p_paid_on, current_date),
    nullif(trim(coalesce(p_reference, '')), ''),
    nullif(trim(coalesce(p_notes, '')), ''),
    'verified', auth.uid(), auth.uid(), now()
  ) returning id into v_payment_id;

  if p_fee_period_id is not null then
    select coalesce(sum(amount), 0) into v_total_paid
      from tuition_payments
      where fee_period_id = p_fee_period_id and verification = 'verified';

    update tuition_fee_periods
      set status = case
        when v_total_paid >= greatest(0, v_period.amount - v_period.discount) then 'paid'
        when v_total_paid > 0 then 'partial'
        when current_date > v_period.due_date then 'overdue'
        else 'pending'
      end
      where id = p_fee_period_id;
  end if;

  insert into tuition_audit_logs (workspace_id, actor_id, action, entity, entity_id, details)
  values (v_ws, auth.uid(), 'payment_recorded', 'tuition_payments', v_payment_id::text,
          jsonb_build_object('amount', p_amount, 'method', p_method, 'fee_period_id', p_fee_period_id));

  return v_payment_id;
end;
$$;

-- ------------------------------------------------------------
-- Teacher reviews (approves or rejects) a pending parent payment.
-- Rejection requires a non-empty reason.
-- ------------------------------------------------------------
create or replace function tuition_teacher_review_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_reason text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_payment tuition_payments%rowtype;
  v_total_paid numeric;
  v_period tuition_fee_periods%rowtype;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if not is_teacher() then
    raise exception 'forbidden';
  end if;
  if not p_approve and v_reason is null then
    raise exception 'rejection reason required';
  end if;

  select * into v_payment from tuition_payments where id = p_payment_id;
  if v_payment is null or v_payment.workspace_id <> auth_workspace_id() then
    raise exception 'payment not found';
  end if;
  if v_payment.verification <> 'pending' then
    raise exception 'payment already processed';
  end if;

  update tuition_payments
    set verification = case when p_approve then 'verified' else 'rejected' end,
        verified_by = auth.uid(),
        verified_at = now(),
        notes = case when not p_approve then v_reason else coalesce(v_reason, notes) end
    where id = p_payment_id;

  if v_payment.fee_period_id is not null then
    select coalesce(sum(amount), 0) into v_total_paid
      from tuition_payments
     where fee_period_id = v_payment.fee_period_id
       and verification = 'verified';

    select * into v_period from tuition_fee_periods where id = v_payment.fee_period_id;

    update tuition_fee_periods
      set status = case
        when v_total_paid >= greatest(0, v_period.amount - v_period.discount) then 'paid'
        when v_total_paid > 0 then 'partial'
        when current_date > v_period.due_date then 'overdue'
        else 'pending'
      end
      where id = v_payment.fee_period_id;
  end if;

  insert into tuition_audit_logs (workspace_id, actor_id, action, entity, entity_id, details)
  values (auth_workspace_id(), auth.uid(), 'payment_verified', 'tuition_payments', p_payment_id::text,
          jsonb_build_object('approved', p_approve, 'reason', v_reason));
end;
$$;

-- ------------------------------------------------------------
-- Generate this month's fee periods for active students (idempotent).
-- ------------------------------------------------------------
create or replace function tuition_generate_monthly_fees(p_month date default date_trunc('month', current_date)::date)
  returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_ws uuid;
  v_end date;
  v_count integer := 0;
  s record;
begin
  if not is_teacher() then
    raise exception 'forbidden';
  end if;
  v_ws := auth_workspace_id();
  v_end := (p_month + interval '1 month - 1 day')::date;

  for s in select id, monthly_fee, full_name, admission_date from tuition_students
           where workspace_id = v_ws and status = 'active' and monthly_fee > 0 and admission_date <= v_end
  loop
    insert into tuition_fee_periods (workspace_id, student_id, label, period_start, period_end, amount, due_date, status)
    values (v_ws, s.id, to_char(p_month, 'FMMonth YYYY'), p_month, v_end,
            s.monthly_fee, (p_month + interval '14 days')::date, 'pending')
    on conflict (student_id, period_start, period_end) do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;

  insert into tuition_audit_logs (workspace_id, actor_id, action, entity, details)
  values (v_ws, auth.uid(), 'fees_generated', 'tuition_fee_periods',
          jsonb_build_object('month', p_month, 'created', v_count));
  return v_count;
end;
$$;

-- ------------------------------------------------------------
-- Storage bucket (private). Run via Supabase SQL editor or CLI.
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('tuition-private', 'tuition-private', false, 10485760, array['image/png','image/jpeg','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy "tuition_storage_read_member" on storage.objects for select
  using (bucket_id = 'tuition-private'
         and (storage.foldername(name))[1] = auth_workspace_id()::text);
create policy "tuition_storage_write_member" on storage.objects for insert
  with check (bucket_id = 'tuition-private'
              and (storage.foldername(name))[1] = auth_workspace_id()::text);
create policy "tuition_storage_update_member" on storage.objects for update
  using (bucket_id = 'tuition-private'
         and (storage.foldername(name))[1] = auth_workspace_id()::text);
create policy "tuition_storage_delete_member" on storage.objects for delete
  using (bucket_id = 'tuition-private'
         and (storage.foldername(name))[1] = auth_workspace_id()::text
         and (is_teacher() or owner = auth.uid()));

-- ---------------------------------------------------------------------------
-- Dashboard: today's attendance counts (computed, never hardcoded)
-- ---------------------------------------------------------------------------
create or replace function tuition_dashboard_today_stats()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_workspace uuid := auth_workspace_id();
  v_present bigint := 0;
  v_absent bigint := 0;
  v_late bigint := 0;
  v_total bigint := 0;
begin
  if v_workspace is null then
    return jsonb_build_object('present', 0, 'absent', 0, 'late', 0, 'total', 0);
  end if;

  select
    coalesce(count(*) filter (where ar.status = 'present'), 0),
    coalesce(count(*) filter (where ar.status = 'absent'), 0),
    coalesce(count(*) filter (where ar.status = 'late'), 0),
    count(*)
  into v_present, v_absent, v_late, v_total
  from tuition_attendance_records ar
  join tuition_attendance_sessions ase on ase.id = ar.session_id
  where ase.workspace_id = v_workspace
    and ase.session_date = current_date;

  return jsonb_build_object(
    'present', v_present,
    'absent', v_absent,
    'late', v_late,
    'total', v_total
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Parent portal: children of the signed-in parent (teachers see all active)
-- ---------------------------------------------------------------------------
create or replace function tuition_my_children()
returns setof tuition_students
language sql stable security definer set search_path = public as $$
  select s.*
  from tuition_students s
  where s.workspace_id = auth_workspace_id()
    and s.status = 'active'
    and (
      is_teacher()
      or (
        is_parent()
        and exists (
          select 1 from tuition_parent_students ps
          where ps.student_id = s.id and ps.parent_id = auth.uid()
        )
      )
    )
  order by s.full_name;
$$;
