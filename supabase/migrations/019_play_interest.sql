create table play_interest (
  id uuid primary key default gen_random_uuid(),
  identity_id uuid not null references sport_identities(id) on delete cascade,
  venue uuid not null references venues(id),
  starts timestamptz not null,
  unique(identity_id, venue, starts)
);
create index play_interest_schedule on play_interest(venue, starts);
alter table play_interest enable row level security;
create policy api_only on play_interest for all to public using (false) with check(false);
