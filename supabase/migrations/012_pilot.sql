alter table sport_identities add column share_roster boolean not null default false;
create table command_receipts (
 actor uuid not null references profiles,
 action text not null,
 request_id uuid not null,
 fingerprint text not null,
 response jsonb,
 created_at timestamptz not null default now(),
 primary key(actor,action,request_id)
);
alter table command_receipts enable row level security;
create policy api_only on command_receipts for all to public using(false) with check(false);
create index command_receipts_created on command_receipts(created_at);
create index sessions_expiry on sessions(expires);
create index roster_identity on bookings(identity_id,game) where status='Confirmed';
