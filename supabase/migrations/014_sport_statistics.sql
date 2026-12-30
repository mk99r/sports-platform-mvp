-- Missing breakdowns remain unknown for historic and score-only results.
alter table player_statistics add column details jsonb check (details is null or jsonb_typeof(details)='object');
