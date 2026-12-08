-- Run this in Supabase Dashboard → SQL Editor.
create table if not exists public.debate_user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  history jsonb not null default '[]'::jsonb,
  custom_motions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.debate_user_data enable row level security;

create policy "Users can read their own debate data"
  on public.debate_user_data for select
  using (auth.uid() = user_id);

create policy "Users can insert their own debate data"
  on public.debate_user_data for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own debate data"
  on public.debate_user_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
