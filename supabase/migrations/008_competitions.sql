create table competitions(
 id uuid primary key default gen_random_uuid(), name text not null,
 sport uuid not null references sports, kind text not null check(kind in ('League','Tournament')),
 side_size integer not null check(side_size>0), created_at timestamptz not null default now(),
 unique(sport,name)
);
create table seasons(
 id uuid primary key default gen_random_uuid(),competition uuid not null references competitions,
 name text not null, first_day date not null,last_day date not null,
 rules jsonb not null, status text not null default 'Registration' check(status in ('Registration','Active','Completed','Cancelled')),
 created_at timestamptz not null default now(), unique(competition,name),check(first_day<=last_day)
);
create table season_entries(
 id uuid primary key default gen_random_uuid(),season uuid not null references seasons,
 club uuid references clubs, applicant uuid not null references sport_identities,
 partner uuid references sport_identities,name text not null,
 status text not null check(status in ('Invited','Pending','Approved','Declined','Withdrawn')),
 created_at timestamptz not null default now(),check(partner<>applicant)
);
create unique index season_team on season_entries(season,club) where status in ('Pending','Approved');
create table season_fixtures(
 id uuid primary key default gen_random_uuid(),season uuid not null references seasons,
 round_no integer not null,slot integer not null,home uuid not null references season_entries,
 away uuid references season_entries,unique(season,round_no,slot),check(home<>away)
);
alter table challenges add column fixture uuid references season_fixtures,
 alter column host drop not null,alter column guest drop not null,
 add check((host is not null and guest is not null) or (fixture is not null and host is null and guest is null));
create index challenge_fixture on challenges(fixture);
alter table challenge_lineup alter column member drop not null;
alter table match_results add column decider text check(decider in ('A','B')),
 add column explanation text;
do $$ declare t text; begin
 foreach t in array array['competitions','seasons','season_entries','season_fixtures'] loop
 execute format('alter table %I enable row level security',t);
 execute format('create policy api_only on %I for all to public using(false) with check(false)',t);
 end loop;
end $$;
