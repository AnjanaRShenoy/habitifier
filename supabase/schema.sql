create extension if not exists "pgcrypto";

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cue text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.habit_entries (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  entry_date date not null,
  done boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint habit_entries_habit_id_entry_date_key unique (habit_id, entry_date)
);

create or replace function public.set_habit_entry_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_habit_entry_updated_at on public.habit_entries;

create trigger set_habit_entry_updated_at
before update on public.habit_entries
for each row
execute function public.set_habit_entry_updated_at();

alter table public.habits enable row level security;
alter table public.habit_entries enable row level security;

drop policy if exists "Allow all habit access" on public.habits;
create policy "Allow all habit access"
on public.habits
for all
using (true)
with check (true);

drop policy if exists "Allow all habit entry access" on public.habit_entries;
create policy "Allow all habit entry access"
on public.habit_entries
for all
using (true)
with check (true);
