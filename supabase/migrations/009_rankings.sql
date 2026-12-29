-- Existing results need explicit review. No automatic credit on upgrade.
alter table match_results
 add column ranking_verified_at timestamptz,
 add column ranking_verified_by uuid references profiles,
 add constraint independent_verification check(
  (ranking_verified_at is null and ranking_verified_by is null) or
  (ranking_verified_at is not null and ranking_verified_by is not null and scorer is not null and ranking_verified_by<>scorer)
 );
alter table seasons add column ranking_version integer not null default 1;
create index verified_competition_results on match_results(game) where ranking_verified_at is not null;
create index completed_sport_games on matches(sport_id,starts) where status='Completed' and challenge is not null;
