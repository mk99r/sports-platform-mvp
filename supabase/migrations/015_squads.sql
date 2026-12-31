alter table club_members
  add column deputy boolean not null default false check (not deputy or role='Member'),
  add column shirt smallint check (shirt between 1 and 99),
  add column assignment varchar(40) not null default '',
  add column availability text not null default 'Unconfirmed'
    check (availability in ('Available','Unavailable','Unconfirmed'));

create unique index squad_number on club_members(club,shirt)
  where left_at is null and shirt is not null;
create unique index squad_deputy on club_members(club)
  where left_at is null and deputy;
