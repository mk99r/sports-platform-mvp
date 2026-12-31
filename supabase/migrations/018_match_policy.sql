-- Existing results retain their prior credit policy, even after a correction.
alter table match_results add column credit_policy smallint not null default 1
 check(credit_policy in (1,2));
alter table match_results alter column credit_policy set default 2;

alter table challenges add column classification text not null default 'Friendly'
 check(classification in ('Friendly','Competitive'));
alter table matches add column classification text not null default 'Friendly'
 check(classification in ('Friendly','Competitive')),
 add column published_individual boolean generated always as
 (kind='Match' and challenge is null and status in ('Open','Confirmed','In progress','Completed')) stored;
-- Keep historical timestamps intact while identifying season fixtures.
alter table challenges disable trigger touch;
update challenges set classification='Competitive' where fixture is not null;
alter table challenges enable trigger touch;
alter table matches disable trigger touch;
update matches set classification='Competitive' where challenge in (select id from challenges where fixture is not null);
alter table matches enable trigger touch;

alter table club_members add column can_challenge boolean not null default false;
alter table venue_members add column can_publish boolean not null default false;
