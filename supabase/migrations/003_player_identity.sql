alter table profiles
  add column birth_date date,
  add column instagram text not null default '',
  add column tiktok text not null default '';

-- A persistent team is independent of the existing per-match teams(game,side).
create table clubs (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 name text not null check (length(trim(name)) between 2 and 60),
 sport uuid not null references sports,
 invite_code text not null unique default gen_random_uuid()::text
);
create unique index club_name_per_sport on clubs(sport,lower(name));
create table club_members (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 club uuid not null references clubs,
 player uuid not null references profiles,
 role text not null check(role in ('Captain','Member')),
 left_at timestamptz
);
create unique index club_active_member on club_members(player,club) where left_at is null;
create unique index club_active_captain on club_members(club) where role='Captain' and left_at is null;
create index club_roster on club_members(club) where left_at is null;
create trigger touch before update on clubs for each row execute function touch_row();
create trigger touch before update on club_members for each row execute function touch_row();
alter table clubs enable row level security;
alter table club_members enable row level security;
create policy api_only on clubs for all to public using (false) with check(false);
create policy api_only on club_members for all to public using (false) with check(false);
