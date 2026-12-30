export const levels = ["Beginner", "Amateur", "Semi-Pro", "Pro", "Superstar"];
const awards = { played: 10, win: 5, draw: 2 };

// One statistics record per checked-in player and completed match.
// Use outcomes common to all sports so playing position never changes the rule.
export function progression(played, wins, draws) {
  const points =
    played * awards.played + wins * awards.win + draws * awards.draw;
  return { tier: levels[0], points, awards, levels };
}

export const earnedStats = `
  select ps.*,i.id identity_id from player_statistics ps
  join matches m on m.id=ps.game and m.status='Completed'
  join match_results r on r.game=m.id
  join bookings b on b.game=m.id and b.player=ps.player and b.status='Confirmed'
  join sport_identities i on i.id=b.identity_id and i.player=ps.player and i.sport=m.sport_id and b.participation='identity'
  join match_players mp on mp.booking=b.id and mp.checked
`;
