create table fixture_availability (
 game uuid not null references matches(id),
 member uuid not null references club_members(id),
 response text not null check(response in ('Available','Maybe','Unavailable')),
 primary key(game,member)
);
create table fixture_help (
 game uuid not null references matches(id),
 club uuid not null references clubs(id),
 primary key(game,club)
);
alter table fixture_availability enable row level security;
alter table fixture_help enable row level security;
create policy api_only on fixture_availability for all to public using(false) with check(false);
create policy api_only on fixture_help for all to public using(false) with check(false);
