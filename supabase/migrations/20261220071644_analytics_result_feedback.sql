-- Singers' own verdicts on saved results ("did this match what you sang?"), per exercise and reason.
-- Private analytics schema: not exposed through the API; read in the SQL editor.
create or replace view analytics.result_feedback as
select
  r->>'exercise' as exercise,
  r->'feedback'->>'verdict' as verdict,
  r->'feedback'->>'reason' as reason,
  r->'confidence'->>'level' as confidence,
  r->'conditions'->>'noiseClass' as noise_class,
  count(*) as results,
  count(distinct d.user_id) as users
from public.user_data d
cross join lateral jsonb_array_elements(coalesce(d.results, '[]'::jsonb)) r
where r ? 'feedback'
group by 1, 2, 3, 4, 5;

create or replace view analytics.result_agreement as
select
  r->>'exercise' as exercise,
  count(*) filter (where r->'feedback'->>'verdict' = 'right') as matched,
  count(*) filter (where r->'feedback'->>'verdict' = 'off') as off,
  round(100.0 * count(*) filter (where r->'feedback'->>'verdict' = 'right') / nullif(count(*), 0), 1) as agreement_pct
from public.user_data d
cross join lateral jsonb_array_elements(coalesce(d.results, '[]'::jsonb)) r
where r ? 'feedback'
group by 1;

revoke all on analytics.result_feedback, analytics.result_agreement from anon, authenticated;
