import React, { useState, useEffect } from "react";
import {
  Award,
  Flame,
  Flag,
  Medal,
  Target,
  Trophy,
  Star,
  ChevronRight,
} from "lucide-react";
import { day } from "./domain";
import "./rankings.css";

const icons = [Flag, Trophy, Medal, Flame, Star, Award, Target];
const average = (r) => (r.points / r.played).toFixed(2);
export function RankingLink({ db, go, run }) {
  const { progress, boards } = db.rankings;
  const ranks = boards
    .filter((b) => !b.season)
    .flatMap((b) =>
      b.players.ranked
        .filter((r) => r.mine)
        .map((r) => ({ rank: r.rank, size: b.size })),
    )
    .sort((a, b) => a.rank - b.rank);
  const top = ranks[0];
  return (
    <button
      className="competitionLink rankLink"
      onClick={() => {
        go("Rankings");
        run("state");
      }}
    >
      <Trophy />
      <span>
        Rankings & achievements
        <small>
          {top
            ? "#" + top.rank + " · " + top.size + "v" + top.size
            : progress.played + " verified games"}{" "}
          · {progress.awards.filter((a) => a.proof).length}/
          {progress.awards.length} earned
        </small>
      </span>
      <ChevronRight />
    </button>
  );
}
function Proof({ entry, db, open }) {
  const g = db.games.find((g) => g.id === entry.game);
  const text =
    day(entry.starts) +
    " · " +
    entry.competition +
    " · " +
    entry.outcome +
    " +" +
    entry.points;
  return g ? (
    <button className="rankProof" onClick={() => open(g)}>
      {text}
      <ChevronRight />
    </button>
  ) : (
    <p>{text}</p>
  );
}
export function Rankings({ db, open, go, refresh }) {
  useEffect(() => {
    const update = () => refresh();
    window.addEventListener("focus", update);
    const timer = setInterval(update, 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [refresh]);
  const { me, rankings, seasons } = db;
  const { boards, policy, progress, pending } = rankings;
  const formats = boards.filter((b) => !b.season).map((b) => b.size);
  const [size, choose] = useState(
    () =>
      boards.find((b) => !b.season && b.players.ranked.some((r) => r.mine))
        ?.size ||
      boards.find((b) => !b.season && b.players.placements.length)?.size ||
      formats.find((n) =>
        seasons.some((s) => s.side_size === n && s.fixtures.length),
      ) ||
      formats[0],
  );
  const [season, period] = useState("");
  const [team, mode] = useState(false);
  const selected = boards.find(
    (b) => b.size === size && b.season === (season || null),
  );
  const subject = selected?.[team ? "teams" : "players"];
  const ranked = subject?.ranked || [];
  const mine = [
    ...ranked.filter((r) => r.mine),
    ...(subject?.placements || []),
  ];
  const events = seasons.filter(
    (s) => s.side_size === size && ["Active", "Completed"].includes(s.status),
  );
  const rules = events.find((s) => !season || s.id === season)?.rules;
  const earned = progress.awards.filter((a) => a.proof);
  const teamLabel =
    size === 1
      ? ""
      : rules?.racket || ["Tennis", "Badminton"].includes(me.identity.name)
        ? "Pairs"
        : "Teams";
  return (
    <div className="rankHub">
      <div className="rankFilters">
        <label>
          {me.identity.name}
          <select
            aria-label="Ranking format"
            value={size}
            onChange={(e) => {
              choose(+e.target.value);
              period("");
              mode(false);
            }}
          >
            {formats.map((n) => (
              <option key={n} value={n}>
                {n}v{n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Period
          <select
            aria-label="Ranking period"
            value={season}
            onChange={(e) => period(e.target.value)}
          >
            <option value="">Last {policy.days} days</option>
            {events.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {teamLabel && (
        <div className="rankTabs">
          {["Players", teamLabel].map((t, k) => (
            <button
              key={t}
              aria-pressed={team === !!k}
              onClick={() => mode(!!k)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      <section className="rankPanel">
        <h2>
          {team ? teamLabel : "Players"} · {size}v{size}
        </h2>
        {mine.map((r, k) => (
          <div className="rankMe" key={k}>
            <strong>
              {team ? r.name : "Your ranking"} ·{" "}
              {r.rank ? "#" + r.rank : "Qualifying"}
            </strong>
            <p>
              {r.played} played · {r.wins}W {r.draws}D {r.losses}L ·{" "}
              {average(r)} PPG
            </p>
            {!r.rank && (
              <>
                <progress value={r.played} max={policy.minimum} />
                <p>{policy.minimum - r.played} more to qualify</p>
              </>
            )}
            <details>
              <summary>Counted fixtures</summary>
              {r.games.map((e) => (
                <Proof key={e.game} entry={e} db={db} open={open} />
              ))}
            </details>
          </div>
        ))}
        {!mine.length && (
          <div className="rankMe">
            <strong>
              {team
                ? "No team results yet"
                : "Your qualification · 0 / " + policy.minimum}
            </strong>
            {!team && <progress value={0} max={policy.minimum} />}
            <p>
              {policy.minimum} independently verified competition games are
              needed in this format and period.
            </p>
            <button className="link" onClick={() => go("Competitions")}>
              View competitions <ChevronRight />
            </button>
          </div>
        )}
        {ranked.length ? (
          <table>
            <caption>Points per game</caption>
            <thead>
              <tr>
                {[
                  "#",
                  team ? "Entry" : "Player",
                  "P",
                  "W",
                  "D",
                  "L",
                  "PPG",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, k) => (
                <tr key={k} className={r.mine ? "rankSelf" : ""}>
                  <td>{r.rank}</td>
                  <td>
                    {r.name}
                    {r.mine ? " •" : ""}
                  </td>
                  <td>{r.played}</td>
                  <td>{r.wins}</td>
                  <td>{r.draws}</td>
                  <td>{r.losses}</td>
                  <td>{average(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No qualifying entries yet.</p>
        )}
        <details>
          <summary>How rankings work · v{policy.version}</summary>
          <p>
            {season
              ? "All completed fixtures in this season."
              : "Played in the past " +
                policy.days +
                " days, starting " +
                day(rankings.cutoff) +
                "."}{" "}
            {rules
              ? rules.win +
                " points per win, " +
                (rules.ties ? rules.draw + " per draw, " : "") +
                "zero per loss."
              : "Points follow the published season rules."}{" "}
            Points divided by games played give PPG. Equal ratios share a rank
            before rounding.
          </p>
          <p>
            Only checked-in players count. Each team result counts once.
            Friendlies, no-shows and unverified scores are excluded. XP and
            season standings are separate.
          </p>
        </details>
      </section>
      <section className="rankPanel">
        <h2>{me.identity.name} achievements</h2>
        <p>
          All formats · Lifetime · {earned.length} of {progress.awards.length}{" "}
          earned
        </p>
        <div className="rankMetrics">
          {[
            [progress.played, "Played"],
            [progress.points, "Points"],
            [progress.best, "Best streak"],
          ].map(([value, label]) => (
            <div key={label}>
              <b>{value}</b>
              {label}
            </div>
          ))}
        </div>
        <div className="rankMe">
          <strong>
            {progress.level
              ? "Competition level " + progress.level
              : "Unlock competition level 1"}
          </strong>
          {progress.level > 0 ? (
            <>
              <progress
                aria-label="Competition level progress"
                value={progress.step - progress.remaining}
                max={progress.step}
              />
              <p>
                {progress.remaining} more points to level {progress.level + 1}.
                Each level takes {progress.step} points, equal to five wins.
              </p>
            </>
          ) : (
            <p>
              Play one verified competition match to start. Then earn a level
              for every five wins’ worth of points. This doesn’t change your XP
              tier.
            </p>
          )}
        </div>
        {progress.awards.map(({ name, description, goal, count, proof }, k) => {
          const Icon = icons[k];
          return (
            <div className={"rankAward" + (proof ? " earned" : "")} key={name}>
              <Icon />
              <div>
                <strong>{name}</strong>
                <p>{description}</p>
                {proof ? (
                  <Proof entry={proof} db={db} open={open} />
                ) : (
                  <progress aria-label={name} value={count} max={goal} />
                )}
              </div>
              <small>{proof ? "Earned" : count + "/" + goal}</small>
            </div>
          );
        })}
        {!!pending.length && (
          <details>
            <summary>Awaiting verification ({pending.length})</summary>
            <p>
              These matches do not count yet. Another official must verify the
              result after the scheduled finish.
            </p>
            {pending.map((e) => (
              <button
                key={e.game}
                className="rankProof"
                onClick={() => open(db.games.find((g) => g.id === e.game))}
              >
                {day(e.starts)} · {e.competition}
                <ChevronRight />
              </button>
            ))}
          </details>
        )}
      </section>
    </div>
  );
}
