import { PlayerBoard } from "./PlayerBoard";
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
  const { progress, players } = db.rankings;
  const top = players.find((p) => p.mine);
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
            ? "#" + top.rank + " · " + top.points + " pts"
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
function TeamComparison({ entries }) {
  const [first, pick] = useState(
    Math.max(
      0,
      entries.findIndex((r) => r.mine),
    ),
  );
  const [second, compareWith] = useState(first === 0 ? 1 : 0);
  const a = entries[first] ? first : 0;
  const b = entries[second] && second !== a ? second : a === 0 ? 1 : 0;
  const metrics = [
    ["Win rate", (r) => r.winRate + "%"],
    ["Points per game", average],
    ["Points", (r) => r.points],
    ["Played", (r) => r.played],
    ["W / D / L", (r) => [r.wins, r.draws, r.losses].join(" / ")],
    ["For / against", (r) => r.scored + " / " + r.conceded],
    ["Best win streak", (r) => r.best],
    [
      "Last five",
      (r) => (
        <span className="formRun">
          {r.form.map((o, k) => (
            <b key={k} data-outcome={o}>
              {o}
            </b>
          ))}
        </span>
      ),
    ],
  ];
  return (
    <details open className="teamCompare">
      <summary>{entries.length > 1 ? "Compare records" : "Team form"}</summary>
      <div className="rankFilters">
        {[a, b].map(
          (value, i) =>
            entries[value] && (
              <label key={i}>
                {i ? "Compare with" : "Selected entry"}
                <select
                  value={value}
                  onChange={(e) => {
                    const n = +e.target.value;
                    if (i) compareWith(n);
                    else {
                      pick(n);
                      compareWith(n === b ? a : b);
                    }
                  }}
                >
                  {entries.map((r, k) => (
                    <option key={k} value={k} disabled={!!i && k === a}>
                      {r.rank ? "#" + r.rank : "Qualifying"} · {r.name}
                      {r.mine ? " •" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ),
        )}
      </div>
      {metrics.map(([label, render]) => (
        <div className="compareLine" key={label}>
          <strong>{render(entries[a])}</strong>
          <span>{label}</span>
          <strong>{entries[b] && render(entries[b])}</strong>
        </div>
      ))}
      <p>
        Form runs from oldest to newest. Scores use the recorded match units for
        this sport.
      </p>
    </details>
  );
}
export function Rankings({ db, open, go, refresh, teamsOnly = false }) {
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
  const formats = boards
    .filter((b) => !b.season && (!teamsOnly || b.size > 1))
    .map((b) => b.size);
  const [size, choose] = useState(() =>
    teamsOnly
      ? boards.find(
          (b) => !b.season && b.size > 1 && b.teams.ranked.some((r) => r.local),
        )?.size ||
        boards.find((b) => !b.season && b.size > 1 && b.teams.ranked.length)
          ?.size ||
        formats[0]
      : boards.find((b) => !b.season && b.players.ranked.some((r) => r.mine))
          ?.size ||
        boards.find((b) => !b.season && b.players.placements.length)?.size ||
        formats.find((n) =>
          seasons.some((s) => s.side_size === n && s.fixtures.length),
        ) ||
        formats[0],
  );
  const [season, period] = useState("");
  const [team, mode] = useState(teamsOnly);
  const [area, setArea] = useState(me.city?.trim() ? "city" : "uae");
  const selected = boards.find(
    (b) => b.size === size && b.season === (season || null),
  );
  const [windowDays, setDays] = useState(policy.days);
  const full =
    team && !season && windowDays !== policy.days
      ? rankings.teamHistory?.find(
          (b) => b.size === size && b.days === windowDays,
        )?.teams
      : selected?.[team ? "teams" : "players"];
  const subject =
    teamsOnly && area === "city"
      ? {
          ranked: full?.ranked
            .filter((r) => r.local)
            .map((r) => ({ ...r, rank: r.cityRank })),
          placements: full?.placements.filter((r) => r.local),
        }
      : full;
  const entries = [...(subject?.ranked || []), ...(subject?.placements || [])];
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
      {teamsOnly ? (
        <label className="teamArea">
          Ranking area
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            {me.city?.trim() && (
              <option value="city">My city · {me.city}</option>
            )}
            <option value="uae">Whole country · UAE</option>
          </select>
        </label>
      ) : (
        <>
          <PlayerBoard db={db} />
          <h2>Competition records</h2>
        </>
      )}
      <div className="rankFilters">
        <label>
          {me.identity.name}
          <select
            aria-label="Ranking format"
            value={size}
            onChange={(e) => {
              choose(+e.target.value);
              period("");
              mode(teamsOnly);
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
            value={
              season ||
              (team && windowDays !== policy.days ? String(windowDays) : "")
            }
            onChange={(e) => {
              const v = e.target.value;
              const span = team && ["0", "30"].includes(v);
              setDays(span ? Number(v) : policy.days);
              period(span ? "" : v);
            }}
          >
            <option value="">Last {policy.days} days</option>
            {team && (
              <>
                <option value="30">Last 30 days</option>
                <option value="0">All time</option>
              </>
            )}
            {events.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!teamsOnly && teamLabel && (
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
        {!mine.length &&
          (!teamsOnly || (!ranked.length && me.teams.length > 0)) && (
            <div className="rankMe">
              <strong>
                {team
                  ? teamsOnly
                    ? "No results for your team in this selection"
                    : "No team results yet"
                  : "Your qualification · 0 / " + policy.minimum}
              </strong>
              {!team && <progress value={0} max={policy.minimum} />}
              <p>
                {policy.minimum} independently verified competition games are
                needed in this format and period.
              </p>
              <button className="link" onClick={() => go("Tournaments")}>
                View tournaments <ChevronRight />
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
                    {teamsOnly && r.city && (
                      <small className="teamCity">{r.city}</small>
                    )}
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
          <p>
            {teamsOnly
              ? "No qualifying " +
                teamLabel.toLowerCase() +
                " yet in " +
                (area === "city" ? me.city : "the UAE") +
                ". A ranking requires " +
                policy.minimum +
                " verified games in this format and period."
              : "No qualifying entries yet."}
          </p>
        )}
        {team && entries.length > 0 && (
          <TeamComparison
            key={JSON.stringify([
              size,
              season,
              windowDays,
              entries.map((r) => r.name),
            ])}
            entries={entries}
          />
        )}
        <details>
          <summary>How rankings work · v{policy.version}</summary>
          {teamsOnly && (
            <p>
              {teamLabel === "Pairs"
                ? "Pairs count in either partner’s profile city."
                : "Local rankings use the team home city set by its captain."}{" "}
              Change your city in Edit profile.
            </p>
          )}
          <p>
            {season
              ? "All completed fixtures in this season."
              : team && windowDays !== policy.days
                ? windowDays
                  ? "Last 30 days."
                  : "All verified seasons."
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
      {!teamsOnly && (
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
          {progress.awards.map(
            ({ name, description, goal, count, proof }, k) => {
              const Icon = icons[k];
              return (
                <div
                  className={"rankAward" + (proof ? " earned" : "")}
                  key={name}
                >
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
            },
          )}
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
      )}
    </div>
  );
}
