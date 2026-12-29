-- Apply once, after 001_core. Preserve any facilities and sport IDs.
insert into sports(name,active) values ('Badminton',true),('Tennis',true)
on conflict(name) do update set active=true;
-- Legacy self-assessments stay archived. Player tier is derived on read.
alter table profiles alter column skill drop default;
