alter table match_results add column revision integer not null default 1;
create table result_appeals (
 id uuid primary key default gen_random_uuid(),
 game uuid not null references matches,
 identity_id uuid not null references sport_identities,
 revision integer not null,
 evidence jsonb not null,
 reason text not null check(length(trim(reason)) between 1 and 160),
 created_at timestamptz not null default now(),
 decision text check(decision in ('Upheld','Corrected')),
 reviewer uuid references profiles,
 resolution text,
 resolved_at timestamptz,
 unique(game,revision,identity_id),
 check((decision is null and reviewer is null and resolution is null and resolved_at is null)
 or (decision is not null and reviewer is not null and resolution is not null and resolved_at is not null))
);
create unique index one_pending_appeal on result_appeals(game) where decision is null;
alter table result_appeals enable row level security;
create policy api_only on result_appeals for all to public using(false) with check(false);
