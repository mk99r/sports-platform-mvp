alter table sports add column records_goals boolean not null default false;
update sports set records_goals=true where name='Football';
alter table sports add column display_order integer not null default 100;
update sports set display_order=coalesce(array_position(array['Football','Cricket','Basketball','Badminton','Tennis'],name),100);
create table sport_identities (
 id uuid primary key default gen_random_uuid(),
 player uuid not null references profiles,
 sport uuid not null references sports,
 is_primary boolean not null default false,
 position text not null default '',
 created_at timestamptz not null default now(),
 unique(player,sport),
 unique(player,id)
);
create unique index one_primary_identity on sport_identities(player) where is_primary;
alter table sport_identities enable row level security;
create policy api_only on sport_identities for all to public using (false) with check(false);

-- Snapshot on every insert, including imports and demo schedules.
alter table matches add column sport_id uuid references sports;
update matches m set sport_id=f.sport from facilities f where f.id=m.facility;
alter table matches alter column sport_id set not null;
create function set_fixture_sport() returns trigger language plpgsql as $$
begin
 select sport into new.sport_id from facilities where id=new.facility;
 if tg_op='UPDATE' and old.sport_id is distinct from new.sport_id then
   raise exception 'Fixture sport cannot change';
 end if;
 return new;
end $$;
create trigger fixture_sport before insert or update of facility,sport_id on matches
 for each row execute function set_fixture_sport();

-- Existing entries are reconciled once, on explicit primary sport confirmation.
alter table bookings add column identity_id uuid,
 add column participation text not null default 'legacy',
 add foreign key(player,identity_id) references sport_identities(player,id),
 add check (participation in ('legacy','casual','identity') and
   ((participation='identity')=(identity_id is not null)) and
   (identity_id is null or player is not null));
alter table bookings alter column participation set default 'casual';
alter table club_members add column identity_id uuid,
 add foreign key(player,identity_id) references sport_identities(player,id);
create index bookings_identity on bookings(identity_id,game);
create index memberships_identity on club_members(identity_id) where left_at is null;
