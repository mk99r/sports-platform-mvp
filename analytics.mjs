import { fields, impact } from "./sportStats.mjs";

export function statLabels(sport) {
  return sport === "Football"
    ? ["Goals", "Assists", "G/A"]
    : fields(sport).map(([, label]) => label);
}
export function values(sport, row) {
  if (sport === "Football") {
    const goals = row.goals || 0,
      assists = row.assists || 0;
    return [goals, assists, goals + assists];
  }
  return fields(sport).map(([key]) => row.details?.[key] ?? null);
}
const round = (n) => Math.round(n * 10) / 10;
const mean = (rows) =>
  round(rows.reduce((n, x) => n + x.rating, 0) / rows.length);
export function summary(rows) {
  const wins = rows.filter((x) => x.outcome === "Win").length;
  const draws = rows.filter((x) => x.outcome === "Draw").length;
  const stats = (rows[0]?.stats || []).map((_, i) => {
    const recorded = rows.map((r) => r.stats[i]).filter((v) => v != null);
    return recorded.length ? recorded.reduce((a, b) => a + b, 0) : null;
  });
  return {
    played: rows.length,
    wins,
    draws,
    losses: rows.length - wins - draws,
    stats,
    winRate: rows.length ? Math.round((100 * wins) / rows.length) : 0,
    average: rows.length ? mean(rows) : null,
    improved:
      rows.length >= 6
        ? round(mean(rows.slice(-3)) - mean(rows.slice(-6, -3)))
        : null,
    awards: rows.filter((r) => r.star).length,
  };
}
export function headToHead(a, b) {
  const other = new Map(b.map((x) => [x.index, x.side]));
  return a.filter((x) => other.has(x.index) && other.get(x.index) !== x.side);
}
const thresholds = {
  Football: [3, 3, 4],
  Cricket: [50, 3, 2],
  Basketball: [20, 10, 10],
  Badminton: [8, 5, 3],
  Tennis: [5, 15, 3],
};
export function badges(rows, sport) {
  const result = [];
  const add = (title, line) => {
    if (line) result.push({ title, game: line.game });
  };
  add("Ten verified appearances", rows[9]);
  add(
    "Perfect 10",
    rows.find((x) => x.rating === 10),
  );
  add(
    "Player of the Match",
    rows.find((x) => x.star),
  );
  let streak = 0;
  add(
    "Five straight wins",
    rows.find((x) => {
      streak = x.outcome === "Win" ? streak + 1 : 0;
      return streak === 5;
    }),
  );
  statLabels(sport).forEach((label, i) => {
    const target = thresholds[sport]?.[i];
    if (target)
      add(
        label + " · " + target + " in a match",
        rows.find((x) => x.stats[i] >= target),
      );
  });
  return result;
}

// Only pass rows already qualified for ranking credit. Never serialize raw identity IDs.
export function analyze(rows, sport, viewer) {
  const games = new Map(),
    histories = new Map(),
    reports = [];
  for (const r of rows) {
    if (!games.has(r.game)) games.set(r.game, []);
    games.get(r.game).push(r);
  }
  let index = 0;
  for (const [game, group] of games) {
    const f = group[0];
    const players = group.map((r) => {
      const bonus =
        sport === "Football"
          ? Math.min(5, 3 * (r.goals || 0) + 2 * (r.assists || 0))
          : impact(sport, r.details);
      const rating = round(
        5 +
          (r.outcome === "Win" ? 2 : r.outcome === "Draw" ? 1 : 0) +
          bonus * 0.6,
      );
      return {
        side: r.side,
        stats: values(sport, r),
        outcome: r.outcome,
        rating,
        bonus,
      };
    });
    const best = Math.max(...players.map((p) => p.rating));
    const winners = players.filter((p) => p.rating === best);
    const complete = players.every(
      (p) => p.stats.length && p.stats.every((v) => v !== null),
    );
    group.forEach((r, i) => {
      const p = players[i];
      p.star = complete && winners.length === 1 && p.rating === best;
      if (!histories.has(r.identity)) histories.set(r.identity, []);
      histories.get(r.identity).push({
        ...p,
        index,
        starts: r.starts,
        season: r.season,
        ...(r.identity === viewer ? { game } : {}),
      });
    });
    if (group.some((r) => r.identity === viewer)) {
      const sideName = (side) =>
        group.find((r) => r.side === side && r.club)?.entrant || "Side " + side;
      const lineup = players.map((p, i) => {
        const r = group[i];
        return {
          ...p,
          name:
            r.identity === viewer
              ? "You"
              : r.share_roster && r.active
                ? r.display
                : "Player " + (i + 1),
        };
      });
      const highlights = [];
      statLabels(sport).forEach((label, i) => {
        const high = Math.max(...players.map((p) => p.stats[i] ?? 0));
        if (high)
          highlights.push(
            label +
              " · " +
              high +
              " · " +
              lineup
                .filter((p) => p.stats[i] === high)
                .map((p) => p.name)
                .join(", "),
          );
      });
      reports.push({
        game,
        starts: f.starts,
        competition: f.competition,
        season: f.season_name,
        format: f.size ? f.size + "v" + f.size : "Match",
        home: sideName("A"),
        away: sideName("B"),
        a: f.a,
        b: f.b,
        decider: f.decider,
        explanation: f.explanation,
        lineup,
        highlights,
        complete,
      });
    }
    index++;
  }
  return { histories, reports };
}
