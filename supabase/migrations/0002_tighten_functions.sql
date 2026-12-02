-- Tidy-up after Supabase's security check (Dec 2, 2026).
-- Helper functions: callable only by signed-in users (the privacy rules need
-- owns_studio; the storage meter needs studio_storage_bytes), never by visitors.
revoke execute on function public.owns_studio(uuid) from public, anon;
grant execute on function public.owns_studio(uuid) to authenticated;
revoke execute on function public.studio_storage_bytes() from public, anon;
grant execute on function public.studio_storage_bytes() to authenticated;
-- Pin the timestamp helper's search path.
alter function public.touch_updated_at() set search_path = '';
