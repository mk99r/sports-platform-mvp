create function touch_row() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create table roles (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 name text unique not null
);
create trigger touch before update on roles for each row execute function touch_row();
alter table roles enable row level security;
create policy api_only on roles for all to public using (false) with check(false);
create table profiles (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 email text unique not null,
 password text not null,
 name text not null,
 role text references roles(name) default 'player',
 active boolean default true,
 phone text default '',
 city text default 'Ras Al Khaimah',
 sports text default '',
 position text default '',
 skill text default 'All levels',
 photo text default ''
);
create trigger touch before update on profiles for each row execute function touch_row();
alter table profiles enable row level security;
create policy api_only on profiles for all to public using (false) with check(false);
create table sessions (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 player uuid references profiles,
 token text unique,
 expires timestamptz,
 purpose text
);
create trigger touch before update on sessions for each row execute function touch_row();
alter table sessions enable row level security;
create policy api_only on sessions for all to public using (false) with check(false);
create table venues (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 name text unique not null,
 location text not null,
 active boolean default true
);
create trigger touch before update on venues for each row execute function touch_row();
alter table venues enable row level security;
create policy api_only on venues for all to public using (false) with check(false);
create table venue_members (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 venue uuid references venues,
 player uuid unique references profiles,
 can_score boolean default false
);
create trigger touch before update on venue_members for each row execute function touch_row();
alter table venue_members enable row level security;
create policy api_only on venue_members for all to public using (false) with check(false);
create table sports (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 name text unique not null,
 active boolean default true
);
create trigger touch before update on sports for each row execute function touch_row();
alter table sports enable row level security;
create policy api_only on sports for all to public using (false) with check(false);
create table facilities (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 venue uuid references venues,
 sport uuid references sports,
 name text,
 description text,
 capacity int check(capacity>0),
 rate numeric(10,2) check(rate>=0),
 active boolean,
 unique(venue,name)
);
create trigger touch before update on facilities for each row execute function touch_row();
alter table facilities enable row level security;
create policy api_only on facilities for all to public using (false) with check(false);
create table facility_availability (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 facility uuid unique references facilities,
 opens int,
 closes int,
 check(0<=opens and opens<closes and closes<=24)
);
create trigger touch before update on facility_availability for each row execute function touch_row();
alter table facility_availability enable row level security;
create policy api_only on facility_availability for all to public using (false) with check(false);
create table matches (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 facility uuid references facilities,
 creator uuid references profiles,
 kind text check(kind in ('Match','Private','Block')),
 format text,
 starts timestamptz not null,
 ends timestamptz not null,
 deadline timestamptz,
 minimum int,
 capacity int,
 price numeric(10,2),
 skill text,
 status text check(status in ('Draft','Open','Confirmed','In progress','Completed','Cancelled')),
 check(ends>starts and deadline<=starts and minimum between 1 and capacity and price>=0)
);
create trigger touch before update on matches for each row execute function touch_row();
alter table matches enable row level security;
create policy api_only on matches for all to public using (false) with check(false);
create table staff_assignments (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 game uuid unique references matches,
 player uuid references profiles
);
create trigger touch before update on staff_assignments for each row execute function touch_row();
alter table staff_assignments enable row level security;
create policy api_only on staff_assignments for all to public using (false) with check(false);
create table teams (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 game uuid references matches,
 side text,
 unique(game,side)
);
create trigger touch before update on teams for each row execute function touch_row();
alter table teams enable row level security;
create policy api_only on teams for all to public using (false) with check(false);
create table bookings (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 game uuid references matches,
 player uuid references profiles,
 customer text,
 status text default 'Confirmed'
);
create trigger touch before update on bookings for each row execute function touch_row();
alter table bookings enable row level security;
create policy api_only on bookings for all to public using (false) with check(false);
create table match_players (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 booking uuid unique references bookings,
 checked boolean default false,
 side text check(side in ('A','B')),
 goals int default 0 check(goals>=0)
);
create trigger touch before update on match_players for each row execute function touch_row();
alter table match_players enable row level security;
create policy api_only on match_players for all to public using (false) with check(false);
create table payments (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 booking uuid unique references bookings,
 amount numeric(10,2),
 method text,
 status text check(status in ('Pending','Paid','Failed','Refund pending','Refunded')),
 commission numeric(10,2) default 0
);
create trigger touch before update on payments for each row execute function touch_row();
alter table payments enable row level security;
create policy api_only on payments for all to public using (false) with check(false);
create table refunds (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 payment uuid unique references payments,
 amount numeric(10,2),
 status text
);
create trigger touch before update on refunds for each row execute function touch_row();
alter table refunds enable row level security;
create policy api_only on refunds for all to public using (false) with check(false);
create table match_results (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 game uuid unique references matches,
 a int check(a>=0),
 b int check(b>=0),
 scorer uuid references profiles
);
create trigger touch before update on match_results for each row execute function touch_row();
alter table match_results enable row level security;
create policy api_only on match_results for all to public using (false) with check(false);
create table player_statistics (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 player uuid references profiles,
 game uuid references matches,
 goals int,
 outcome text,
 unique(player,game)
);
create trigger touch before update on player_statistics for each row execute function touch_row();
alter table player_statistics enable row level security;
create policy api_only on player_statistics for all to public using (false) with check(false);
create table notifications (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 player uuid references profiles,
 message text
);
create trigger touch before update on notifications for each row execute function touch_row();
alter table notifications enable row level security;
create policy api_only on notifications for all to public using (false) with check(false);
create table audit_logs (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 actor uuid references profiles,
 action text,
 target text
);
create trigger touch before update on audit_logs for each row execute function touch_row();
alter table audit_logs enable row level security;
create policy api_only on audit_logs for all to public using (false) with check(false);
create table subscriptions (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 venue uuid references venues,
 status text
);
create trigger touch before update on subscriptions for each row execute function touch_row();
alter table subscriptions enable row level security;
create policy api_only on subscriptions for all to public using (false) with check(false);
create table videos (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 game uuid unique references matches,
 provider text,
 external_id text,
 url text,
 thumbnail text,
 status text,
 access text
);
create trigger touch before update on videos for each row execute function touch_row();
alter table videos enable row level security;
create policy api_only on videos for all to public using (false) with check(false);
create table settings (
 id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), updated_at timestamptz default now(),
 brand text,
 commission numeric check(commission between 0 and 100)
);
create trigger touch before update on settings for each row execute function touch_row();
alter table settings enable row level security;
create policy api_only on settings for all to public using (false) with check(false);
create unique index live_booking on bookings(game,player) where status='Confirmed';
create index schedule on matches(facility,starts,ends);
create index inbox on notifications(player);
create index history on bookings(player);
insert into roles(name) values ('player'),('manager'),('staff'),('admin');
insert into settings(brand,commission) values ('PLAYRA',0);
insert into sports(name,active) values ('Football',true),('Cricket',true),('Basketball',true),('Badminton',false);
