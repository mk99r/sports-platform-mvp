-- Optional venue declarations. Existing match classifications and credit stay intact.
alter table matches
 add column recording_scheduled boolean not null default false,
 add column minimum_tier text check (minimum_tier in ('Amateur','Semi-Pro','Pro','Superstar')),
 add check (minimum_tier is null or (classification='Competitive' and challenge is null and kind='Match'));
