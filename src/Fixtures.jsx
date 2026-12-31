import React, { useState } from "react";
import { Lineup } from "./Challenges";
import { day, time, options } from "./domain";
import { Field } from "./ui";
import "./fixtures.css";

function outcome(c, club) {
  if (
    c.status !== "Completed" ||
    c.classification !== "Competitive" ||
    !c.verified ||
    c.disputed ||
    c.a == null ||
    c.b == null
  )
    return null;
  const winner = c.a === c.b ? c.decider : c.a > c.b ? "A" : "B";
  return !winner
    ? "Draw"
    : winner === (club === c.host ? "A" : "B")
      ? "Win"
      : "Loss";
}

export function Fixtures({ db, go, open, run }) {
  const { teams } = db.me;
  const [selected, choose] = useState("");
  const team = teams.find((t) => t.id === selected) || teams[0];
  const club = team.id;
  const rows = db.challenges.filter((c) => c.host === club || c.guest === club);
  const records = rows.map((c) => outcome(c, club)).filter(Boolean);
  const past = (c) =>
    ["Completed", "Cancelled"].includes(c.status) ||
    Date.parse(c.ends) <= Date.now();
  const upcoming = rows.filter((c) => c.game && !past(c)).reverse();
  const history = rows.filter((c) => c.game && past(c));
  const pending = rows.filter(
    (c) => !c.game && ["Proposed", "Accepted"].includes(c.status),
  );
  const competitions = db.seasons.filter((s) =>
    s.entries.some((e) => e.club === club && e.status === "Approved"),
  );
  function fixture(c) {
    const home = c.host === club;
    const other = home ? c.guest_name : c.host_name;
    const league = competitions.find((s) =>
      s.fixtures.some((f) => f.id === c.fixture),
    );
    const result = outcome(c, club);
    const state =
      c.status === "Cancelled"
        ? "Cancelled"
        : c.disputed
          ? "Under review"
          : c.status === "Completed"
            ? c.classification === "Friendly"
              ? "Finished · Participation only"
              : result || "Awaiting verification"
            : past(c)
              ? "Ended · Awaiting closure"
              : c.status === "Open"
                ? "Roster open"
                : c.status;
    return (
      <article key={c.id}>
        <strong>vs {other}</strong>
        <small>
          {day(c.starts)} · {time(c.starts)} GST · {c.venue_name} · {c.pitch}
        </small>
        <small>
          {c.classification} · {league?.title || "Team challenge"} ·{" "}
          {c.side_size}v{c.side_size}
        </small>
        <b>
          {state}
          {c.a != null &&
            c.classification === "Competitive" &&
            " · " + (home ? c.a : c.b) + "–" + (home ? c.b : c.a)}
        </b>
        <Lineup c={c} db={db} run={run} open={open} />
      </article>
    );
  }
  return (
    <section className="teamFixtures teamTools">
      {teams.length > 1 ? (
        <Field
          label="Team fixtures"
          name="fixtureTeam"
          current={club}
          items={options(teams)}
          onChange={(e) => choose(e.target.value)}
        />
      ) : (
        <h2>{team.name} · Fixtures</h2>
      )}
      {pending.map((c) => (
        <button
          className="link"
          key={c.id}
          onClick={() => go(c.fixture ? "Tournaments" : "Challenges")}
        >
          {c.status === "Accepted" ? "Awaiting venue" : "Challenge"} ·{" "}
          {c.host === club ? c.guest_name : c.host_name} · {day(c.starts)} →
        </button>
      ))}
      {upcoming.length ? upcoming.map(fixture) : <p>No upcoming fixtures.</p>}
      {competitions.map((s) => {
        const entry = s.entries.find(
          (e) => e.club === club && e.status === "Approved",
        );
        const row = s.table?.find((r) => r.id === entry.id);
        const games = s.fixtures.filter(
          (f) => f.home === entry.id || f.away === entry.id,
        );
        return (
          <button className="link" key={s.id} onClick={() => go("Tournaments")}>
            {s.title} · {s.name} ·{" "}
            {row
              ? "#" + row.rank + " · " + row.points + " pts"
              : s.champion
                ? "Winner · " + s.champion
                : "Round " + Math.max(1, ...games.map((f) => f.round_no))}{" "}
            →
          </button>
        );
      })}
      <details>
        <summary>Fixture history · {history.length}</summary>
        <p>
          Verified competitive record · {records.length} played ·{" "}
          {records.filter((x) => x === "Win").length} wins ·{" "}
          {records.filter((x) => x === "Draw").length} draws ·{" "}
          {records.filter((x) => x === "Loss").length} losses
        </p>
        {history.length ? history.map(fixture) : <p>No past fixtures.</p>}
      </details>
    </section>
  );
}
