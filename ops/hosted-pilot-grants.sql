-- Run after schema 010 as the synthetic pilot's schema owner.
-- This does not grant access to uploaded files, bank credentials, or account creation.
DO $guard$
DECLARE
  runtime text;
BEGIN
  runtime := CASE current_database()
    WHEN 'livestaff_preview' THEN 'ev_runtime_preview'
    WHEN 'livestaff_production' THEN 'ev_runtime_production'
    ELSE NULL END;
  IF runtime IS NULL OR to_regclass('public.ev_preview_identity') IS NULL
      OR NOT EXISTS (SELECT 1 FROM public.ev_preview_identity)
      OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=runtime AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb) THEN
    RAISE EXCEPTION 'Sentetik pilot ve kısıtlı runtime rolü doğrulanamadı.';
  END IF;
  EXECUTE format('GRANT SELECT, INSERT, DELETE ON public.worker_favorites TO %I',runtime);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.staff_conversations, public.staff_notification_preferences TO %I',runtime);
  EXECUTE format('GRANT SELECT, INSERT ON public.staff_messages, public.staff_announcements, public.staff_delivery_receipts, public.platform_bulletins TO %I',runtime);
  EXECUTE format('GRANT USAGE ON SEQUENCE public.staff_messages_id_seq TO %I',runtime);
  EXECUTE format('GRANT SELECT (id,sample_name,category,facility_count,created,reviewed), INSERT (sample_name,category,facility_count), UPDATE (sample_name,reviewed) ON public.pilot_demo_requests TO %I',runtime);
END
$guard$;
