create table opponent_search (
 id uuid primary key default gen_random_uuid(),
 host uuid not null references clubs, sport uuid not null references sports,
 venue uuid not null references venues, proposer uuid not null references sport_identities,
 starts timestamptz not null, ends timestamptz not null check(ends>starts),
 side_size integer not null check(side_size>0), price numeric(10,2) not null check(price>=0),
 classification text not null check(classification in ('Friendly','Competitive')),
 level text not null check(level in ('All levels','Beginner','Amateur','Semi-Pro','Pro','Superstar')),
 closed boolean not null default false, challenge uuid unique references challenges
);
create unique index open_team_time on opponent_search(host,starts) where not closed;
create index opponent_feed on opponent_search(sport,starts) where not closed;
create table opponent_requests (
 search uuid not null references opponent_search, guest uuid not null references clubs,
 responder uuid not null references sport_identities, primary key(search,guest)
);
alter table opponent_search enable row level security;
alter table opponent_requests enable row level security;
create policy api_only on opponent_search for all to public using(false) with check(false);
create policy api_only on opponent_requests for all to public using(false) with check(false);
