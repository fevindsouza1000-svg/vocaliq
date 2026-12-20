-- Tester feedback form (/feedback). Write-only from the app: anyone may submit,
-- nobody can read through the API; the team reads it in the SQL editor
-- (analytics.tester_feedback). Never audio or video.
create table public.tester_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  answers jsonb not null,
  device_report text,
  match_feedback jsonb, -- the tester's "Did this match?" verdicts, only if they ticked the box
  contact text,         -- optional, only if the tester typed one
  client jsonb,         -- coarse browser / OS family, no IP address
  constraint tester_feedback_size check (
    octet_length(answers::text) < 20000
    and octet_length(coalesce(device_report, '')) < 20000
    and octet_length(coalesce(match_feedback::text, '')) < 50000
    and octet_length(coalesce(contact, '')) < 200
    and octet_length(coalesce(client::text, '')) < 500
  ),
  constraint tester_feedback_shape check (
    jsonb_typeof(answers) = 'object'
    and (match_feedback is null or jsonb_typeof(match_feedback) = 'array')
  )
);

alter table public.tester_feedback enable row level security;

create policy "anyone can submit feedback" on public.tester_feedback
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));

revoke all on public.tester_feedback from anon, authenticated;
grant insert on public.tester_feedback to anon, authenticated;

create view analytics.tester_feedback as
select
  f.created_at,
  f.client->>'browser' as browser,
  f.client->>'os' as os,
  f.answers->>'device' as device,
  f.answers->>'headphones' as headphones,
  f.answers->>'background' as background,
  f.answers->>'tradition' as tradition,
  f.answers->>'pitchFollowed' as pitch_followed,
  f.answers->>'wrongResult' as wrong_result,
  f.answers->>'unclear' as unclear,
  f.answers->>'camera' as camera,
  f.answers->>'profileFair' as profile_fair,
  f.answers->>'broken' as broken,
  f.answers->>'other' as other,
  jsonb_array_length(coalesce(f.match_feedback, '[]'::jsonb)) as match_answers,
  f.device_report,
  f.contact,
  f.user_id is not null as signed_in
from public.tester_feedback f
order by f.created_at desc;

revoke all on analytics.tester_feedback from anon, authenticated;
