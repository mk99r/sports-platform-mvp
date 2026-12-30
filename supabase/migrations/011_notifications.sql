alter table sport_identities add column muted_topics text[] not null default '{}';
alter table notifications
 add column topic text not null default 'Updates',
 add column read_at timestamptz,
 add column game uuid references matches,
 add column event_key text,
 add column expires_at timestamptz,
 add column suppressed boolean not null default false,
 add unique(player,event_key);
create index notification_feed on notifications(player,identity_id,created_at desc);
-- Record muted event keys so refreshing or unmuting cannot replay them.
create function apply_inbox_preferences() returns trigger language plpgsql as $$
begin
 if new.identity_id is not null then
  select new.topic=any(i.muted_topics) into new.suppressed from sport_identities i
   where i.id=new.identity_id and i.player=new.player;
 end if;
 return new;
end $$;
create trigger inbox_preferences before insert on notifications for each row execute function apply_inbox_preferences();
