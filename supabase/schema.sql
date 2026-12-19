-- VocalIQ — planned cloud schema (NOT yet applied; cloud sync is Phase 5 and opt-in).
-- Local-first: the app works fully without this. Apply with the Supabase CLI when enabling sync.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  experience text not null check (experience in ('beginner','intermediate','advanced','professional')),
  styles text[] not null default '{}',
  goals text[] not null default '{}',
  daily_minutes int not null default 20,
  camera_analysis boolean not null default false,
  a4 real not null default 440,
  sa_midi int,
  notation text not null default 'western',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  -- Recording conditions, used to separate real progress from setup changes.
  mic_label text,
  noise_floor_dbfs real,
  sample_rate int,
  camera_used boolean not null default false,
  summary jsonb, -- aggregated profile metrics with confidence
  app_version text
);

create table if not exists public.exercise_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  assessment_id uuid references public.assessments on delete cascade,
  exercise_id text not null,
  metrics jsonb not null, -- e.g. {"meanAbsCents": 18.2, "confidence": 0.8, ...}
  created_at timestamptz not null default now()
);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  for_date date not null,
  plan jsonb not null,
  source_assessment_id uuid references public.assessments on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  routine_id uuid references public.routines on delete set null,
  exercise_id text not null,
  duration_sec int not null,
  completed boolean not null default false,
  metrics jsonb,
  created_at timestamptz not null default now()
);

-- Recordings are only stored when the user explicitly saves one. Files live in a PRIVATE bucket.
create table if not exists public.recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  exercise_result_id uuid references public.exercise_results on delete set null,
  storage_path text not null,
  duration_sec real,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.assessments enable row level security;
alter table public.exercise_results enable row level security;
alter table public.routines enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.recordings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['profiles','assessments','exercise_results','routines','practice_sessions','recordings'] loop
    execute format('create policy "own rows" on public.%I for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);', t);
  end loop;
end $$;
