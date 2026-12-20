-- One row per signed-in, consenting user. Measurements only: never audio or video.
create table public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  consent_version text not null,
  consented_at timestamptz not null,
  profile jsonb,
  assessments jsonb not null default '[]'::jsonb,
  results jsonb not null default '[]'::jsonb,
  practice jsonb not null default '[]'::jsonb,
  client jsonb, -- coarse browser/OS family and app version, no IP address
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_data_size check (
    octet_length(coalesce(profile::text, '')) < 20000
    and octet_length(assessments::text) < 3000000
    and octet_length(results::text) < 3000000
    and octet_length(practice::text) < 1000000
  ),
  constraint user_data_arrays check (
    jsonb_typeof(assessments) = 'array' and jsonb_typeof(results) = 'array' and jsonb_typeof(practice) = 'array'
  )
);

alter table public.user_data enable row level security;

create policy "read own data" on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own data" on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own data" on public.user_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own data" on public.user_data for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.user_data from anon;
grant select, insert, update, delete on public.user_data to authenticated;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger user_data_touch before update on public.user_data
for each row execute function public.touch_updated_at();

-- Lets a signed-in user delete their own account (and, via cascade, their data).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Private analytics schema: not exposed through the API; query it in the Supabase SQL editor.
create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

create view analytics.users as
select
  d.user_id,
  d.created_at as joined_at,
  d.updated_at as last_sync_at,
  d.profile->>'experience' as experience,
  d.profile->'styles' as styles,
  d.profile->'goals' as goals,
  (d.profile->>'dailyMinutes')::int as daily_minutes,
  jsonb_array_length(d.assessments) as assessments,
  jsonb_array_length(d.results) as saved_results,
  jsonb_array_length(d.practice) as practice_items,
  d.client->>'browser' as browser,
  d.client->>'os' as os
from public.user_data d;

create view analytics.assessments as
select
  d.user_id,
  a->>'id' as assessment_id,
  (a->>'completedAt')::timestamptz as completed_at,
  d.profile->>'experience' as experience,
  a->>'noiseClass' as room_noise,
  (a->'profile'->'pitchAccuracy'->'value'->>'meanAbsCents')::numeric as pitch_error_cents,
  a->'profile'->'pitchAccuracy'->>'confidence' as pitch_confidence,
  (a->'profile'->'pitchStability'->'value'->>'cents')::numeric as stability_cents,
  (a->'profile'->'breath'->'value'->>'phonationSec')::numeric as hold_seconds,
  ((a->'profile'->'observedRange'->'value'->>'highMidi')::numeric - (a->'profile'->'observedRange'->'value'->>'lowMidi')::numeric) as range_semitones,
  (a->'profile'->'intonation'->'value'->>'medianAbsDeviationCents')::numeric as song_intonation_cents,
  (a->'profile'->'tone'->'value'->>'hnrDb')::numeric as harmonicity_db,
  jsonb_array_length(coalesce(a->'profile'->'focusAreas', '[]'::jsonb)) as focus_areas,
  a->'profile'->'focusAreas'->0->>'area' as top_focus_area,
  jsonb_array_length(coalesce(a->'skipped', '[]'::jsonb)) as steps_skipped
from public.user_data d, jsonb_array_elements(d.assessments) a;

create view analytics.daily_activity as
select
  (p->>'date')::date as day,
  count(distinct d.user_id) as active_users,
  count(*) as routine_items,
  round(sum((p->>'seconds')::numeric) / 60) as practice_minutes
from public.user_data d, jsonb_array_elements(d.practice) p
group by 1
order by 1 desc;
