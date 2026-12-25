-- ============================================================
-- THE GIRLS — Missing RPCs for hosted Supabase database
-- Migration 005.
-- Adds:
--   - tuition_dashboard_today_stats()
--   - tuition_my_children()
--   - tuition_generate_monthly_fees(p_month date)
--   - tuition_mark_attendance(p_session_id uuid, p_rows jsonb)
-- Preserves existing tables and payment RPCs untouched.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Dashboard: today's attendance counts (teacher-only, workspace-scoped)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tuition_dashboard_today_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_workspace_id uuid;
    v_present bigint := 0;
    v_absent bigint := 0;
    v_late bigint := 0;
    v_total bigint := 0;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT p.workspace_id
    INTO v_workspace_id
    FROM public.tuition_profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE;

    IF v_workspace_id IS NULL OR NOT public.tuition_is_teacher(v_workspace_id) THEN
        RAISE EXCEPTION 'Teacher access denied';
    END IF;

    SELECT
        COALESCE(COUNT(*) FILTER (WHERE ar.status = 'present'), 0),
        COALESCE(COUNT(*) FILTER (WHERE ar.status = 'absent'), 0),
        COALESCE(COUNT(*) FILTER (WHERE ar.status = 'late'), 0),
        COUNT(*)
    INTO v_present, v_absent, v_late, v_total
    FROM public.tuition_attendance_records ar
    JOIN public.tuition_attendance_sessions ase
      ON ase.id = ar.session_id
    WHERE ase.workspace_id = v_workspace_id
      AND ase.session_date = CURRENT_DATE;

    RETURN jsonb_build_object(
        'present', v_present,
        'absent', v_absent,
        'late', v_late,
        'total', v_total
    );
END;
$$;

-- ------------------------------------------------------------
-- 2. Parent portal: children of the signed-in parent (teachers see all active)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tuition_my_children()
RETURNS SETOF public.tuition_students
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_workspace_id uuid;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT p.workspace_id
    INTO v_workspace_id
    FROM public.tuition_profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE;

    IF v_workspace_id IS NULL THEN
        RETURN;
    END IF;

    IF public.tuition_is_teacher(v_workspace_id) THEN
        RETURN QUERY
        SELECT s.*
        FROM public.tuition_students s
        WHERE s.workspace_id = v_workspace_id
          AND s.status = 'active'
        ORDER BY s.full_name;
    ELSIF public.tuition_is_parent(v_workspace_id) THEN
        RETURN QUERY
        SELECT s.*
        FROM public.tuition_students s
        WHERE s.workspace_id = v_workspace_id
          AND s.status = 'active'
          AND public.tuition_parent_has_student(s.id)
        ORDER BY s.full_name;
    END IF;

    RETURN;
END;
$$;

-- ------------------------------------------------------------
-- 3. Generate monthly fee periods for active students (idempotent, teacher-only)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tuition_generate_monthly_fees(
    p_month date DEFAULT date_trunc('month', CURRENT_DATE)::date
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_workspace_id uuid;
    v_month_start date;
    v_month_end date;
    v_count integer := 0;
    s record;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT p.workspace_id
    INTO v_workspace_id
    FROM public.tuition_profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE;

    IF v_workspace_id IS NULL OR NOT public.tuition_is_teacher(v_workspace_id) THEN
        RAISE EXCEPTION 'Teacher access denied';
    END IF;

    v_month_start := date_trunc('month', COALESCE(p_month, CURRENT_DATE))::date;
    v_month_end := (v_month_start + interval '1 month - 1 day')::date;

    FOR s IN
        SELECT id, monthly_fee
        FROM public.tuition_students
        WHERE workspace_id = v_workspace_id
          AND status = 'active'
          AND monthly_fee > 0
          AND admission_date <= v_month_end
    LOOP
        INSERT INTO public.tuition_fee_periods (
            workspace_id,
            student_id,
            label,
            period_start,
            period_end,
            amount,
            due_date,
            status
        )
        VALUES (
            v_workspace_id,
            s.id,
            to_char(v_month_start, 'FMMonth YYYY'),
            v_month_start,
            v_month_end,
            s.monthly_fee,
            (v_month_start + interval '14 days')::date,
            'pending'
        )
        ON CONFLICT (student_id, period_start, period_end) DO NOTHING;

        IF FOUND THEN
            v_count := v_count + 1;
        END IF;
    END LOOP;

    INSERT INTO public.tuition_audit_logs (
        workspace_id,
        actor_id,
        action,
        entity,
        details
    )
    VALUES (
        v_workspace_id,
        auth.uid(),
        'fees_generated',
        'tuition_fee_periods',
        jsonb_build_object('month', v_month_start, 'created', v_count)
    );

    RETURN v_count;
END;
$$;

-- ------------------------------------------------------------
-- 4. Mark attendance for a session in one transaction (teacher-only)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tuition_mark_attendance(
    p_session_id uuid,
    p_rows jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_ws uuid;
    v_session_date date;
    r jsonb;
    v_student_id uuid;
    v_status text;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT workspace_id, session_date
    INTO v_ws, v_session_date
    FROM public.tuition_attendance_sessions
    WHERE id = p_session_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Attendance session not found';
    END IF;

    IF NOT public.tuition_is_teacher(v_ws) THEN
        RAISE EXCEPTION 'Teacher access denied';
    END IF;

    IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
        RAISE EXCEPTION 'Attendance rows must be a JSON array';
    END IF;

    FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
        v_student_id := (r->>'student_id')::uuid;
        v_status := r->>'status';

        IF v_status IS NULL OR v_status NOT IN ('present', 'absent', 'late', 'leave') THEN
            RAISE EXCEPTION 'Invalid attendance status';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM public.tuition_students s
            WHERE s.id = v_student_id
              AND s.workspace_id = v_ws
        ) THEN
            RAISE EXCEPTION 'Student does not belong to workspace';
        END IF;

        INSERT INTO public.tuition_attendance_records (
            session_id,
            student_id,
            status,
            remarks
        )
        VALUES (
            p_session_id,
            v_student_id,
            v_status,
            NULLIF(BTRIM(COALESCE(r->>'remarks', '')), '')
        )
        ON CONFLICT (session_id, student_id)
        DO UPDATE SET
            status = EXCLUDED.status,
            remarks = EXCLUDED.remarks,
            updated_at = now();

        IF v_status = 'leave' THEN
            UPDATE public.tuition_leave_requests
            SET
                status = 'approved',
                reviewed_by = auth.uid(),
                reviewed_at = now(),
                updated_at = now()
            WHERE workspace_id = v_ws
              AND student_id = v_student_id
              AND status = 'pending'
              AND v_session_date BETWEEN start_date AND end_date;
        END IF;
    END LOOP;
END;
$$;

-- ------------------------------------------------------------
-- Function grants: authenticated + service_role only (no PUBLIC or anon)
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION public.tuition_dashboard_today_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tuition_dashboard_today_stats() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.tuition_my_children() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tuition_my_children() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.tuition_generate_monthly_fees(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tuition_generate_monthly_fees(date) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.tuition_mark_attendance(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tuition_mark_attendance(uuid, jsonb) TO authenticated, service_role;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
