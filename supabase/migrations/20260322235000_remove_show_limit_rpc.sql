-- Remove unused debug utility RPC
-- Guarded, 2026-09-08: on hosted Supabase pg_trgm lives in the `extensions` schema, so
-- public.show_limit() there is a hand-written wrapper and dropping it is correct. In a local
-- stack pg_trgm installs into `public`, so the same name belongs to the extension and the bare
-- DROP fails with 2BP01 — which stopped the whole migration history from replaying. Only drop
-- the function when it is not owned by an extension.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'show_limit'
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e'
      )
  ) THEN
    DROP FUNCTION public.show_limit();
  END IF;
END $$;
