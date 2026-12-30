import React, { useState } from "react";
import { ChartNoAxesCombined, Star, ChevronRight } from "lucide-react";
import { summary, headToHead, values, statLabels } from "../analytics.mjs";
import { day, date } from "./domain";
import "./analytics.css";

const periodOptions = [
  ["", "All time"],
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
];
function period(rows, key, now) {
  return rows.filter(
    (r) =>
      !key ||
      (key === "7" || key === "30"
        ? +new Date(r.starts) >= now - Number(key) * 86400000
        : r.season === key),
  );
}
function Period({ db, value, onChange }) {
  return (
    <label>
      Period
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {periodOptions.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
        {db.seasons.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title} · {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Rules() {
  return (
    <details>
      <summary>How match ratings work</summary>
      <p>
        Start at 5. Add 2 for a win or 1 for a draw. Each sport performance
        point adds 0.6, up to 3 extra. Unrecorded actions add nothing. Only a
        unique top rating with complete player stats earns Player of the Match.
      </p>
    </details>
  );
}
function Trend({ rows }) {
  const recent = rows.slice(-10);
  const x = (i) =>
    recent.length === 1 ? 150 : 10 + (280 * i) / (recent.length - 1);
  const y = (r) => 12 + 13 * (10 - r.rating);
  return (
    <>
      <h4>Match ratings · last {recent.length}</h4>
      <svg
        viewBox="0 0 300 92"
        role="img"
        aria-label={
          "Ratings out of ten, oldest first " +
          recent.map((x) => x.rating).join(", ")
        }
      >
        {[12, 45, 77].map((n) => (
          <path key={n} d={"M0 " + n + "H300"} stroke="#294059" />
        ))}
        <polyline
          fill="none"
          stroke="#17dce6"
          strokeWidth="2.5"
          points={recent.map((r, i) => x(i) + "," + y(r)).join(" ")}
        />
        {recent.map((r, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(r)}
            r="4"
            fill={r.star ? "#ffd26c" : "#1ae4ee"}
          >
            <title>
              {day(r.starts)} · {r.rating}
            </title>
          </circle>
        ))}
      </svg>
    </>
  );
}
export function Performance({ db, open }) {
  const [scope, set] = useState("");
  const { players, now, badges, reports } = db.rankings;
  const rows = period(players.find((p) => p.mine)?.history || [], scope, now);
  const stats = summary(rows);
  const labels = statLabels(db.me.identity.name);
  const best = rows.reduce((a, b) => (!a || a.rating < b.rating ? b : a), null);
  return (
    <section className="analysisBox">
      <h3>
        <ChartNoAxesCombined /> Performance
      </h3>
      <Period db={db} value={scope} onChange={set} />
      {!rows.length ? (
        <p>No verified matches in this period yet.</p>
      ) : (
        <>
          <div className="statTiles">
            {[
              ["Avg / 10", stats.average],
              ["Win rate", stats.winRate + "%"],
              ["Best / 10", best.rating],
              ["Played", stats.played],
              ["Wins", stats.wins],
              ["Awards", stats.awards],
            ].map(([k, v]) => (
              <div key={k}>
                <b>{v}</b>
                {k}
              </div>
            ))}
          </div>
          <p>
            Recent form{" "}
            {rows.slice(-5).map((r) => (
              <b className={"formChip " + r.outcome} key={r.game}>
                {r.outcome[0]}
              </b>
            ))}
          </p>
          <Trend rows={rows} />
          <h4>Totals and personal bests</h4>
          {labels.map((label, i) => {
            const recorded = rows
              .map((r) => r.stats[i])
              .filter((n) => n != null);
            return (
              <div className="dataRow" key={label}>
                <span>{label}</span>
                <b>
                  {stats.stats[i] ?? "—"} total ·{" "}
                  {recorded.length ? Math.max(...recorded) : "—"} best
                </b>
              </div>
            );
          })}
          <h4>Match reports · newest first</h4>
          {rows
            .slice()
            .reverse()
            .map((r) => {
              const match = reports.find((x) => x.game === r.game);
              return (
                <button
                  key={r.game}
                  className="dataRow"
                  onClick={() => open(db.games.find((g) => g.id === r.game))}
                >
                  <span>
                    {day(r.starts)} · {r.outcome}
                    <small>{match?.competition}</small>
                  </span>
                  <b>
                    {r.star ? "★ " : ""}
                    {r.rating.toFixed(1)} / 10 <ChevronRight />
                  </b>
                </button>
              );
            })}
        </>
      )}
      <Rules />
      <h4>Career badges · {badges.length}</h4>
      {!badges.length && (
        <p>Earn badges for standout performances and winning streaks.</p>
      )}
      {badges.map((b) => (
        <button
          className="earnedBadge"
          key={b.title}
          onClick={() => open(db.games.find((g) => g.id === b.game))}
        >
          <Star />
          {b.title}
        </button>
      ))}
    </section>
  );
}

function Radar({ a, b, sport }) {
  const axes = [
    "Win %",
    "Rating",
    ...statLabels(sport).map((s) => s.split(" ")[0]),
  ];
  const scores = (p) => [
    p.winRate / 100,
    p.rating / 100,
    ...p.stats.map(
      (v, i) => (v ?? 0) / Math.max(a.stats[i] ?? 0, b.stats[i] ?? 0, 1),
    ),
  ];
  const xy = (i, r) => [
    155 + Math.sin((i * 2 * Math.PI) / 5) * r,
    109 - Math.cos((i * 2 * Math.PI) / 5) * r,
  ];
  const poly = (list) => list.map((n, i) => xy(i, n * 76).join(",")).join(" ");
  return (
    <svg
      viewBox="0 0 310 210"
      aria-label="Comparison radar. Individual statistics scale to the larger value."
      role="img"
    >
      {[0.25, 0.5, 0.75, 1].map((n) => (
        <polygon
          key={n}
          fill="none"
          stroke="#314661"
          points={poly(axes.map(() => n))}
        />
      ))}
      {axes.map((t, i) => (
        <text
          key={t}
          x={xy(i, 102)[0]}
          y={xy(i, 102)[1] + 5}
          textAnchor="middle"
          fontSize="12"
          fill="#cbdbee"
        >
          {t}
        </text>
      ))}
      {[a, b].map((p, i) => (
        <polygon
          key={i}
          stroke={i ? "#ffc369" : "#17e8ef"}
          strokeWidth="2"
          fill={i ? "#ffc36935" : "#17e8ef35"}
          points={poly(scores(p))}
        />
      ))}
    </svg>
  );
}
function Compare({ list, sport, demo }) {
  const [left, A] = useState(0),
    [right, B] = useState(1);
  if (list.length < 2)
    return <p>Two ranked players are needed in this sport.</p>;
  const a = list[left] || list[0],
    b =
      list[right] !== a && list[right]
        ? list[right]
        : list.find((p) => p !== a);
  const vs = headToHead(a.history || [], b.history || []);
  const rows = [
    ["Rating", a.rating, b.rating],
    ["Win %", a.winRate, b.winRate],
    ["Games", a.played, b.played],
    ["Wins", a.wins, b.wins],
    ["Draws", a.draws, b.draws],
    ["Losses", a.losses, b.losses],
    ...statLabels(sport).map((k, i) => [k, a.stats[i], b.stats[i]]),
  ];
  return (
    <>
      <div className="compareSelect">
        {[a, b].map((p, k) => (
          <label key={k}>
            Player {k + 1}
            <select
              value={list.indexOf(p)}
              onChange={(e) => {
                const index = Number(e.target.value);
                if (list[index] === (k ? a : b)) (k ? A : B)(list.indexOf(p));
                (k ? B : A)(index);
              }}
            >
              {list.map((q, i) => (
                <option key={i} value={i}>
                  {q.mine ? "You" : q.name} · #{q.rank}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <Radar a={a} b={b} sport={sport} />
      <div className="versus">
        {rows.map(([key, v, w]) => (
          <div key={key}>
            <b>{v ?? "—"}</b>
            {key}
            <b>{w ?? "—"}</b>
          </div>
        ))}
      </div>
      <h4>Head to head</h4>
      {demo ? (
        <p>Sample profiles have no verified history.</p>
      ) : vs.length ? (
        vs
          .slice()
          .reverse()
          .map((r) => (
            <div className="dataRow" key={r.index}>
              <span>{date(r.starts)}</span>
              <b>Player 1 · {r.outcome}</b>
            </div>
          ))
      ) : (
        <p>No verified games on opposing sides.</p>
      )}
    </>
  );
}
export function AnalysisTools({ db, list, sample }) {
  const [mode, change] = useState("Leaders"),
    [scope, set] = useState(""),
    [metric, pick] = useState(sample ? "wins" : "average");
  const sport = db.me.identity.name;
  const labels = statLabels(sport);
  const options = [
    ["average", "Match rating"],
    ["improved", "Most improved"],
    ["awards", "Player of the Match"],
    ["wins", "Wins"],
    ...labels.map((v, i) => ["stat" + i, v]),
  ];
  const players = list.map((p) => ({
    ...p,
    stats: values(sport, p),
    winRate: Math.round((100 * p.wins) / p.played),
  }));
  const leaders = players
    .flatMap((p) => {
      const rows = period(p.history || [], scope, db.rankings.now);
      if (!sample && !rows.length) return [];
      const s = sample ? p : summary(rows);
      const score = metric.startsWith("stat")
        ? s.stats[Number(metric.slice(4))]
        : s[metric];
      return score == null || score <= 0 ? [] : [{ ...p, score }];
    })
    .sort((a, b) => b.score - a.score);
  return (
    <section className="analysisBox">
      <h3>
        {sport} · {sample ? "Demo" : "Verified"}
      </h3>
      <div className="boardSwitch">
        {["Leaders", "Compare"].map((t) => (
          <button key={t} aria-pressed={mode === t} onClick={() => change(t)}>
            {t}
          </button>
        ))}
      </div>
      {mode === "Compare" ? (
        <Compare list={players} sport={sport} demo={sample} />
      ) : (
        <>
          {!sample && <Period db={db} value={scope} onChange={set} />}
          <label>
            Statistic
            <select value={metric} onChange={(e) => pick(e.target.value)}>
              {options
                .filter(
                  ([k]) =>
                    !sample || !["average", "improved", "awards"].includes(k),
                )
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </label>
          {metric === "improved" && (
            <p>
              Average rating gain over the last three matches compared with the
              previous three in this period.
            </p>
          )}
          {!leaders.length && <p>No qualifying performances yet.</p>}
          {leaders.map((p, i) => (
            <div key={i} className="dataRow">
              <span>
                #{leaders.findIndex((q) => q.score === p.score) + 1} ·{" "}
                {p.mine ? "You" : p.name}
              </span>
              <b>
                {metric === "improved" ? "+" : ""}
                {p.score}
              </b>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
