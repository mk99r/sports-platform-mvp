import { AnalysisTools } from "./Analytics";
import { totals, rules } from "../sportStats.mjs";
import React, { useState } from "react";
import "./playerBoard.css";
function Avatar({ player: p }) {
  if (!p.portrait) return <span className="boardFace">{p.name[0]}</span>;
  const [col, row] = p.portrait;
  const h = [60, 61, 61, 60, 60, 56, 55, 48, 46, 43][row];
  const top = [0, 60, 121, 182, 242, 302, 358, 413, 461, 507][row];
  return (
    <span
      className="boardFace"
      role="img"
      aria-label={p.name}
      style={{
        backgroundImage: "url(/players.jpg)",
        backgroundSize: "505% " + (550 / h) * 101 + "%",
        backgroundPosition: col * 25 + "% " + (top / (550 - h)) * 100 + "%",
      }}
    />
  );
}
export function PlayerBoard({ db, area }) {
  const scoped = (rows) =>
    area === "city"
      ? rows.filter((p) => p.local).map((p) => ({ ...p, rank: p.cityRank }))
      : rows;
  const players = scoped(db.rankings.players),
    demo = scoped(db.rankings.demo);
  const [preview, show] = useState(null);
  const sample = demo.length > 0 && (preview ?? !db.rankings.players.length);
  const list = sample ? demo : players;
  const sport = db.me.identity.name;
  const football = sport === "Football";
  const mine = players.find((p) => p.mine);
  return (
    <>
      <div className="playerBoard">
        <div className="boardTop">
          <div>
            <small>{sport} · All formats</small>
            <h2>Player leaderboard</h2>
          </div>
          <strong>Your tier · {db.me.progress.tier}</strong>
        </div>
        <div className="boardSwitch">
          <button aria-pressed={!sample} onClick={() => show(false)}>
            Verified · {players.length}
          </button>
          {!!demo.length && (
            <button aria-pressed={sample} onClick={() => show(true)}>
              Demo · {demo.length}
            </button>
          )}
        </div>
        <p>
          {sample
            ? "Sample profiles · Fictional UAE players"
            : mine
              ? "Your position · #" +
                mine.rank +
                " · " +
                mine.points +
                " points"
              : !players.length && area === "city"
                ? "No verified players in your city yet. Select Whole country to see the UAE leaderboard."
                : "Play a verified competition match to join the board."}
        </p>
        <details className="pointRules">
          <summary>How points work</summary>
          <p>
            Each verified game adds 2 points. A win adds 5 more and a draw adds
            2.
            {football ? " A goal adds 3 and an assist adds 2." : ""} Your rating
            adds up to 100 points. {rules(sport)}
          </p>
          <p>
            Base rating is 100 × (wins + half the draws + 1) ÷ (games + 2),
            rounded. The two extra games give new players a neutral starting
            average. Tied scores share a place.
          </p>
        </details>
        {list.map((p, i) => (
          <details
            className="boardRow"
            key={(sample ? "demo" : "real") + i + p.name}
          >
            <summary>
              <b>{p.rank}</b>
              <Avatar player={p} />
              <span>
                {p.mine ? "You" : p.name}
                <small>
                  {p.tier} · {p.played} games
                </small>
              </span>
              <strong>
                {p.points}
                <small>PTS</small>
              </strong>
            </summary>
            <div className="playerFacts">
              {[
                ["Rating", p.rating + "/100"],
                ["Wins", p.wins],
                ["Losses", p.losses],
                ["Draws", p.draws],
                ...(football
                  ? [
                      ["Goals", p.goals],
                      ["Assists", p.assists],
                      ["G/A", p.goals + p.assists],
                    ]
                  : totals(sport, [p])),
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
      <AnalysisTools key={area + String(sample)} {...{ db, list, sample }} />
    </>
  );
}
