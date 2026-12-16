-- Trigger functions are invoked by the database, never through the public API.
revoke all on function public.guard_account_status() from public, anon, authenticated;
alter function public.guard_account_status() security invoker;
