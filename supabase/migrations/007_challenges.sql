alter table sports add column side_sizes integer[] not null default '{}';
update sports set side_sizes=case name
 when 'Football' then array[5,6,7] when 'Cricket' then array[8]
 when 'Basketball' then array[3,5] when 'Badminton' then array[1,2]
 when 'Tennis' then array[1,2] else '{}'::integer[] end;

create table challenges(
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 sport uuid not null references sports, venue uuid not null references venues,
 host uuid not null references clubs, guest uuid not null references clubs,
 host_name text not null,guest_name text not null,
 proposer uuid not null references sport_identities, responder uuid references sport_identities,
 starts timestamptz not null, ends timestamptz not null,
 side_size integer not null check(side_size>0), price numeric(10,2) not null check(price>=0),
 status text not null default 'Proposed' check(status in ('Proposed','Accepted','Declined','Withdrawn','Rejected','Scheduled')),
 check(host<>guest and starts<ends)
);
create trigger touch before update on challenges for each row execute function touch_row();
create unique index one_challenge_per_pair on challenges(least(host,guest),greatest(host,guest),starts)
 where status in ('Proposed','Accepted');
alter table matches add column challenge uuid unique references challenges;
create table challenge_lineup(
 id uuid primary key default gen_random_uuid(),
 game uuid not null references matches, member uuid not null references club_members,
 identity_id uuid not null references sport_identities, side text not null check(side in ('A','B')),
 name text not null, booking uuid unique references bookings,
 unique(game,identity_id)
);
-- A departure releases invitations only. Paid places retain their historical side.
create function release_pending_lineup() returns trigger language plpgsql as $$
begin
 delete from challenge_lineup where member=new.id and booking is null;
 return new;
end $$;
create trigger release_pending_lineup after update of left_at on club_members
 for each row when(old.left_at is null and new.left_at is not null)
 execute function release_pending_lineup();
create index lineup_identity on challenge_lineup(identity_id);
alter table challenges enable row level security;
alter table challenge_lineup enable row level security;
create policy api_only on challenges for all to public using(false) with check(false);
create policy api_only on challenge_lineup for all to public using(false) with check(false);
