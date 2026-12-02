-- Brand Guide Builder — Phase 2 schema.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
--
-- Design, in plain English:
--   * One studio row per login (just Casey for now). Studio-wide templates,
--     notes and settings live in its `data` column.
--   * One row per brand. The brand's colors, fonts, asset records, guides,
--     sections and blocks live together in its `data` column, the same shape
--     the app already uses in the browser, so the screens don't change.
--   * Files (logos, fonts, licences, photos) live in a private storage bucket,
--     in a folder per studio. Nothing is public; the app asks for short-lived
--     links when it needs to show or download a file.
--   * Row-level security: every table and every file is visible only to the
--     signed-in owner of that studio. The anon key alone can read nothing.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------ studios
create table public.studios (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null unique references auth.users (id) on delete cascade,
  name        text not null default 'Brand Storey Studio',
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ------------------------------------------------------------------- brands
create table public.brands (
  id          text primary key,                -- keeps the app's ids, e.g. brd_uptempo_demo
  studio_id   uuid not null references public.studios (id) on delete cascade,
  slug        text not null,
  name        text not null,
  data        jsonb not null,
  -- Bumped on every save; a save based on an older version is refused,
  -- so two open tabs can't silently overwrite each other.
  version     integer not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (studio_id, slug)
);
create index brands_studio_idx on public.brands (studio_id);

-- Keep updated_at current.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger studios_touch before update on public.studios
  for each row execute function public.touch_updated_at();
create trigger brands_touch before update on public.brands
  for each row execute function public.touch_updated_at();

-- Is this studio mine?
create or replace function public.owns_studio(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.studios s where s.id = sid and s.owner_id = auth.uid());
$$;

-- ---------------------------------------------------------------------- RLS
alter table public.studios enable row level security;
alter table public.brands  enable row level security;

create policy "own studio: read"   on public.studios for select using (owner_id = auth.uid());
create policy "own studio: create" on public.studios for insert with check (owner_id = auth.uid());
create policy "own studio: update" on public.studios for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "own brands: read"   on public.brands for select using (public.owns_studio(studio_id));
create policy "own brands: create" on public.brands for insert with check (public.owns_studio(studio_id));
create policy "own brands: update" on public.brands for update using (public.owns_studio(studio_id)) with check (public.owns_studio(studio_id));
create policy "own brands: delete" on public.brands for delete using (public.owns_studio(studio_id));

-- ------------------------------------------------------------------ storage
-- Private bucket. Paths: <studio id>/<brand id>/<asset id>/<file name>
insert into storage.buckets (id, name, public, file_size_limit)
values ('studio-files', 'studio-files', false, 52428800)  -- 50 MB per file
on conflict (id) do nothing;

create policy "own files: read" on storage.objects for select
  using (bucket_id = 'studio-files' and public.owns_studio(((storage.foldername(name))[1])::uuid));
create policy "own files: upload" on storage.objects for insert
  with check (bucket_id = 'studio-files' and public.owns_studio(((storage.foldername(name))[1])::uuid));
create policy "own files: replace" on storage.objects for update
  using (bucket_id = 'studio-files' and public.owns_studio(((storage.foldername(name))[1])::uuid));
create policy "own files: delete" on storage.objects for delete
  using (bucket_id = 'studio-files' and public.owns_studio(((storage.foldername(name))[1])::uuid));

-- ------------------------------------------------------------ storage usage
-- Total bytes stored for the signed-in studio, for the "space used" meter.
create or replace function public.studio_storage_bytes() returns bigint
language sql stable security definer set search_path = public, storage as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
  from storage.objects o
  join public.studios s on s.id::text = (storage.foldername(o.name))[1]
  where o.bucket_id = 'studio-files' and s.owner_id = auth.uid();
$$;
