alter table sport_identities
 add column player_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)),
 add column discoverable boolean not null default false;
alter table clubs add column recruiting boolean not null default false,
 add column opening text not null default '';
alter table notifications add column identity_id uuid,
 add foreign key (player,identity_id) references sport_identities(player,id);
create table team_requests (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 club uuid not null references clubs,
 candidate uuid not null references sport_identities,
 sender uuid not null references sport_identities,
 kind text not null check(kind in ('Invite','Application')),
 status text not null default 'Pending' check(status in ('Pending','Accepted','Declined','Revoked','Withdrawn','Expired','Superseded')),
 message text not null default ''
);
create unique index one_pending_team_request on team_requests(club,candidate) where status='Pending';
create index team_inbox on team_requests(candidate,created_at);
create trigger touch before update on team_requests for each row execute function touch_row();
alter table team_requests enable row level security;
create policy api_only on team_requests for all to public using (false) with check(false);
