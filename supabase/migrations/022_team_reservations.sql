alter table venues
 add column hold_minutes integer not null default 0 check(hold_minutes>=0),
 add column team_payment text not null default 'Per player' check(team_payment in ('Per player','Free'));
alter table opponent_search add column team_payment text not null default 'Per player'
 check(team_payment='Per player' or (team_payment='Free' and price=0));
alter table challenges
 add column team_payment text not null default 'Per player' check(team_payment='Per player' or (team_payment='Free' and price=0)),
 add column held_facility uuid references facilities,
 add column hold_until timestamptz,
 add check((held_facility is null)=(hold_until is null) and (hold_until is null or hold_until<=starts));
create index challenge_holds on challenges(held_facility,hold_until) where held_facility is not null;
create view active_team_holds with (security_invoker=true) as
 select id,held_facility facility,venue,starts,ends,hold_until,side_size
 from challenges where status in ('Proposed','Accepted') and hold_until>now();
