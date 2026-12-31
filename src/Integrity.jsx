import React, { useState } from "react";
import { Field, Form } from "./ui";
import { day, time } from "./domain";

export function AppealHistory({ items }) {
  return items.map((a) => (
    <article key={a.id} style={{ overflowWrap: "anywhere" }}>
      <h4>
        {a.decision ? "Score " + a.decision.toLowerCase() : "Open appeal"} ·{" "}
        {a.a} – {a.b} {a.decider && "· " + a.decider + " won"}
      </h4>
      <small>
        {day(a.created_at)} · {time(a.created_at)} · Revision {a.revision}
      </small>
      <p>{a.reason}</p>
      {a.decision && (
        <>
          <p>{a.resolution}</p>
          <small>
            {a.reviewer} · {day(a.resolved_at)} · {time(a.resolved_at)}
          </small>
        </>
      )}
    </article>
  ));
}

export function PlayerAppeal({ db, g, b, result, run }) {
  if (!b?.checked || b.status !== "Confirmed" || b.participation !== "identity")
    return null;
  if (b.identity_id !== db.me.identity?.id)
    return <p>Switch to {g.sport} to review this score.</p>;
  const items = db.appeals.filter((x) => x.game === g.id);
  return (
    <>
      <AppealHistory items={items} />
      {!result.disputed &&
        !items.some((a) => a.revision === result.revision) && (
          <details>
            <summary>Appeal this score</summary>
            <p>
              Tell the administrator what needs correcting. Ranking and
              achievement credit pauses during review.
            </p>
            <Form
              label="Submit appeal"
              on={({ reason }) =>
                run(
                  "appeal.open",
                  { game: g.id, version: result.updated_at, reason },
                  null,
                  "Appeal sent for review",
                )
              }
            >
              <Field name="reason" label="Reason for appeal" maxLength={160} />
            </Form>
          </details>
        )}
    </>
  );
}

export function IntegrityReport({ db, games, open }) {
  const [query, setQuery] = useState("");
  const byId = new Map(games.map((g) => [g.id, g]));
  const cases = db.appeals.filter((a) => byId.has(a.game));
  const pending = cases.filter((a) => !a.decision);
  const corrected = cases.filter((a) => a.decision === "Corrected").length;
  const events = db.integrityLog.filter(
    (a) =>
      byId.has(a.game) &&
      [
        a.action,
        a.actor,
        a.reason,
        byId.get(a.game).competition || byId.get(a.game).format,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section>
      <h3>Score appeals ({pending.length})</h3>
      <p>
        {cases.length - pending.length - corrected} upheld · {corrected}{" "}
        corrected · Current match filters
      </p>
      {pending.map((a) => {
        const g = byId.get(a.game);
        return (
          <button className="line" key={a.id} onClick={() => open(g)}>
            <b>
              {g.sport} · {g.competition || g.format}
              <small>
                {day(g.starts)} · {g.format} · {a.a} – {a.b}
              </small>
            </b>
            Review
          </button>
        );
      })}
      <details>
        <summary>Competition audit history</summary>
        <Field
          optional
          name="history"
          label="Search action, official, reason or competition"
          current={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!events.length && <p>No matching events.</p>}
        {events.map((a) => {
          const g = byId.get(a.game);
          return (
            <button className="line" key={a.id} onClick={() => open(g)}>
              <b>
                {a.action} · {g.sport}
                <small>
                  {g.competition || g.format} · {day(a.created_at)} ·{" "}
                  {time(a.created_at)} · {a.actor}
                </small>
                {a.reason && (
                  <small style={{ overflowWrap: "anywhere" }}>{a.reason}</small>
                )}
              </b>
            </button>
          );
        })}
      </details>
    </section>
  );
}
