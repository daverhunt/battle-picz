-- The RLS event-trigger function is invoked by PostgreSQL DDL, never from the Data API.
-- Revoke default public EXECUTE privileges without disabling the ensure_rls event trigger.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
