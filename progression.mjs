import { impact, fields } from "./sportStats.mjs";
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
  select ps.*,i.id identity_id,r.credit_policy,
 (r.credit_policy=1 or (r.ranking_verified_at is not null and not exists(select 1 from result_appeals a where a.game=m.id and a.decision is null))) xp_eligible from player_statistics ps
  join matches m on m.id=ps.game and m.status='Completed'
  join match_results r on r.game=m.id and (r.credit_policy=1 or m.classification='Competitive')
  join bookings b on b.game=m.id and b.player=ps.player and b.status='Confirmed'
  join sport_identities i on i.id=b.identity_id and i.player=ps.player and i.sport=m.sport_id and b.participation='identity'
  join match_players mp on mp.booking=b.id and mp.checked
`;

export const thresholds = [
  [0, 0, 0],
  [5, 10, 45],
  [15, 35, 50],
  [30, 80, 60],
  [50, 150, 70],
].map(([played, performance, rating], index) => ({
  tier: levels[index],
  played,
  performance,
  rating,
}));

// Same rating and result weights as the overall player leaderboard.
export function metrics(r, football) {
  const base = r.played
    ? Math.round((100 * (r.wins + r.draws / 2 + 1)) / (r.played + 2))
    : 0;
  const bonus = r.impact || 0;
  const rating = Math.min(
    100,
    base + (r.played ? Math.round((3 * bonus) / r.played) : 0),
  );
  const performance =
    bonus +
    r.wins * 5 +
    r.draws * 2 +
    (football ? 3 * (r.goals || 0) + 2 * (r.assists || 0) : 0);
  return { rating, performance, points: r.played * 2 + performance + rating };
}
export function attained(played, { performance, rating }) {
  return thresholds.findLastIndex(
    (t) =>
      played >= t.played && performance >= t.performance && rating >= t.rating,
  );
}

// Replay chronological prefixes so an ordinary loss cannot revoke a milestone.
// Removing an invalid result also removes any milestone that depended on it.
export function career(history, football, sport) {
  const r = {
    details: {},
    impact: 0,
    played: 0,
    wins: 0,
    draws: 0,
    goals: 0,
    assists: 0,
  };
  let best = 0;
  for (const entry of history) {
    r.played++;
    if (entry.outcome === "Win") r.wins++;
    if (entry.outcome === "Draw") r.draws++;
    if (football) {
      r.goals += entry.goals || 0;
      r.assists += entry.assists || 0;
    }
    for (const [key] of fields(sport))
      if (entry.details?.[key] != null)
        r.details[key] = (r.details[key] || 0) + entry.details[key];
    r.impact += impact(sport, entry.details);
    best = Math.max(best, attained(r.played, metrics(r, football)));
  }
  return {
    ...r,
    ...metrics(r, football),
    tier: levels[best],
    next: thresholds[best + 1] || null,
  };
}
