create table if not exists public.field_guide_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  checks jsonb not null default '{}'::jsonb check (jsonb_typeof(checks) = 'object'),
  check_timestamps jsonb not null default '{}'::jsonb check (jsonb_typeof(check_timestamps) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.field_guide_progress enable row level security;

grant select, insert, update on public.field_guide_progress to authenticated;

drop policy if exists "Users can read their own field guide progress" on public.field_guide_progress;
create policy "Users can read their own field guide progress"
  on public.field_guide_progress for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own field guide progress" on public.field_guide_progress;
create policy "Users can create their own field guide progress"
  on public.field_guide_progress for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own field guide progress" on public.field_guide_progress;
create policy "Users can update their own field guide progress"
  on public.field_guide_progress for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
