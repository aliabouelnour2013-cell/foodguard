-- FoodGuard cloud database schema (Supabase / PostgreSQL)
-- Run this in the Supabase SQL Editor after creating a project.

create extension if not exists pgcrypto;

create table if not exists public.experiments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sample_name text not null,
  category text not null default 'Other',
  notes text not null default '',
  barcode text,
  product_name text,
  product_brand text,
  ingredient_text text,
  declared_allergens text,
  traces text,
  product_snapshot jsonb not null default '{}'::jsonb,
  usda_snapshot jsonb not null default '[]'::jsonb,
  fda_recall_snapshot jsonb not null default '[]'::jsonb,
  sensor_readings jsonb not null default '[]'::jsonb,
  data_sources text[] not null default '{}',
  data_retrieved_at timestamptz,
  food_photo_path text,
  sample_photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists experiments_user_created_idx
  on public.experiments (user_id, created_at desc);

alter table public.experiments enable row level security;

drop policy if exists "Users can view their own FoodGuard experiments" on public.experiments;
create policy "Users can view their own FoodGuard experiments"
  on public.experiments for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own FoodGuard experiments" on public.experiments;
create policy "Users can create their own FoodGuard experiments"
  on public.experiments for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own FoodGuard experiments" on public.experiments;
create policy "Users can update their own FoodGuard experiments"
  on public.experiments for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own FoodGuard experiments" on public.experiments;
create policy "Users can delete their own FoodGuard experiments"
  on public.experiments for delete to authenticated
  using (auth.uid() = user_id);

-- Private storage bucket for the two experiment photos.
insert into storage.buckets (id, name, public)
values ('foodguard-photos', 'foodguard-photos', false)
on conflict (id) do nothing;

drop policy if exists "Users can view their own FoodGuard photos" on storage.objects;
create policy "Users can view their own FoodGuard photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'foodguard-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can upload their own FoodGuard photos" on storage.objects;
create policy "Users can upload their own FoodGuard photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'foodguard-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update their own FoodGuard photos" on storage.objects;
create policy "Users can update their own FoodGuard photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'foodguard-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'foodguard-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own FoodGuard photos" on storage.objects;
create policy "Users can delete their own FoodGuard photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'foodguard-photos' and (storage.foldername(name))[1] = auth.uid()::text);