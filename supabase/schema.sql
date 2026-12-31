-- FoodGuard database. Safe to run more than once.
create table if not exists public.experiments (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('test', 'teach', 'fresh', 'mold')),
  food text not null default '' check (char_length(food) <= 200),
  photo_path text,
  sample_path text,
  data jsonb not null check (pg_column_size(data) < 200000)
);
create index if not exists experiments_user_time on public.experiments (user_id, created_at desc);

-- One row per person: research notes and the sensor zero readings.
create table if not exists public.project (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'
);

-- Everyone can only see and change their own rows.
alter table public.experiments enable row level security;
alter table public.project enable row level security;
drop policy if exists "own experiments" on public.experiments;
create policy "own experiments" on public.experiments for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own project" on public.project;
create policy "own project" on public.project for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.experiments, public.project from anon;
grant select, insert, update, delete on public.experiments, public.project to authenticated;

-- Private photo storage. Each person's photos live in a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2000000, array['image/jpeg']) on conflict (id) do update set public = false, file_size_limit = 2000000, allowed_mime_types = array['image/jpeg'];
drop policy if exists "own photos" on storage.objects;
create policy "own photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
