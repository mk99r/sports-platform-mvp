// MVP weights in performance points. Cap each game before averaging.
const definitions = {
  Cricket: [
    ["runs", "Runs", 0.1, 999],
    ["wickets", "Wickets", 2, 10],
    ["catches", "Catches", 1, 10],
  ],
  Basketball: [
    ["points", "Points", 0.2, 999],
    ["rebounds", "Rebounds", 0.25, 100],
    ["assists", "Assists", 0.5, 100],
  ],
  Badminton: [
    ["smashes", "Smash winners", 0.5, 90],
    ["netWinners", "Net winners", 0.5, 90],
    ["aces", "Aces", 1, 90],
  ],
  Tennis: [
    ["aces", "Aces", 0.5, 200],
    ["winners", "Winners (excluding aces)", 0.2, 500],
    ["breaks", "Break points converted", 1, 30],
  ],
};
export function fields(sport) {
  return definitions[sport] || [];
}
export function totals(sport, rows) {
  return fields(sport).map(([key, label]) => {
    const recorded = rows.filter((r) => r.details?.[key] != null);
    return [
      label,
      recorded.length ? recorded.reduce((n, r) => n + r.details[key], 0) : "—",
    ];
  });
}
export function impact(sport, details) {
  return Math.min(
    5,
    Math.round(
      fields(sport).reduce(
        (n, [key, , weight]) => n + (details?.[key] || 0) * weight,
        0,
      ),
    ),
  );
}
export function rules(sport) {
  const specs = fields(sport);
  return specs.length
    ? specs.map(([, label, weight]) => label + " × " + weight).join(" · ") +
        ". Round each match to the nearest point, up to 5. Each average point per verified match adds 3 to your rating, up to 100 overall."
    : "";
}
export function validateDetails(sport, players, score, input, check) {
  const schema = fields(sport);
  const result = new Map();
  const sideTotals = { A: {}, B: {} };
  const valid = (v) => v && typeof v === "object" && !Array.isArray(v);
  check(input === undefined || valid(input), "Invalid player statistics");
  for (const key of Object.keys(input || {}))
    check(
      players.some((p) => p.id === key && p.participation !== "casual"),
      "Use a checked-in player from this match.",
    );
  for (const p of players) {
    if (p.participation === "casual") continue;
    const values = input?.[p.id] ?? p.details ?? {};
    check(
      valid(values) &&
        Object.keys(values).every((k) => schema.some(([key]) => key === k)),
      "Invalid statistics for this sport.",
    );
    const stats = {},
      team = sideTotals[p.side];
    for (const [key, label, , max] of schema) {
      const raw = values[key];
      if (raw == null || raw === "") continue;
      const value =
        typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
      check(
        Number.isInteger(value) && value >= 0 && value <= max,
        label + " must be a whole number from 0 to " + max,
      );
      stats[key] = value;
      team[key] = (team[key] || 0) + value;
    }
    result.set(p.id, Object.keys(stats).length ? stats : null);
  }
  for (const side of ["A", "B"]) {
    const t = sideTotals[side],
      limit = side === "A" ? score.a : score.b;
    if (sport === "Cricket")
      check(
        (t.runs || 0) <= limit &&
          (t.wickets || 0) <= 10 &&
          (t.catches || 0) <= 10,
        "Check the team runs, wickets and catches.",
      );
    if (sport === "Basketball") {
      check(
        (t.points || 0) <= limit && 2 * (t.assists || 0) <= limit,
        "Player points or assists exceed the team score.",
      );
      for (const p of players.filter((p) => p.side === side)) {
        const line = result.get(p.id);
        check(
          (line?.points || 0) + 2 * (line?.assists || 0) <= limit,
          "An assist requires a teammate’s basket.",
        );
      }
    }
    if (sport === "Badminton")
      check(
        (t.smashes || 0) + (t.aces || 0) + (t.netWinners || 0) <= 90,
        "Check the winning rallies.",
      );
  }
  return result;
}
