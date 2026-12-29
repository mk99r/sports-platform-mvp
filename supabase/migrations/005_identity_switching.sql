-- A new login defaults to the player's primary identity.
alter table sessions add column active_identity uuid,
  add foreign key (player, active_identity) references sport_identities(player, id);
alter table sport_identities add column photo text;
-- A null primary portrait continues to use the existing account photo.
