alter table sport_identities add column player_tier text not null default 'Beginner'
 check(player_tier in ('Beginner','Amateur','Semi-Pro','Pro','Superstar'));
alter table player_statistics add column assists integer not null default 0 check(assists>=0);
alter table match_players add column assists integer not null default 0 check(assists>=0);
alter table player_statistics add column contributions integer generated always as (coalesce(goals,0)+assists) stored;
