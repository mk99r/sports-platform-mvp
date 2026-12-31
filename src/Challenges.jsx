import React from "react";
import { Form, Field } from "./ui";
import { date, time, day, money, options } from "./domain";
import "./challenges.css";

function Terms({ c }) {
  return (
    <>
      <b>
        {c.host_name} vs {c.guest_name}
      </b>
      <small>
        {c.classification} · {c.sport_name} · {c.side_size}v{c.side_size} ·{" "}
        {money(c.price)} per player
      </small>
      <small>
        {day(c.starts)} · {time(c.starts)}–{time(c.ends)} GST
      </small>
      <small>
        {c.venue_name}
        {c.pitch && " · " + c.pitch}
      </small>
    </>
  );
}
export function VenueChallenges({ db, run, go }) {
  if (!db.challenges.length) return null;
  return (
    <section className="fixtureQueue">
      <h2>Fixture requests</h2>
      {db.challenges.map((c) => (
        <article key={c.id} className="challengePanel">
          <strong>{c.fixture ? "Competition" : "Challenge"}</strong>
          <Terms c={c} />
          <Form
            label="Schedule fixture"
            on={(d) =>
              run(
                "schedule",
                { ...d, challenge: c.id },
                (r) => go("Details", r.id),
                "Fixture scheduled",
              )
            }
          >
            <Field
              name="facility"
              label="Match facility"
              items={options(
                db.facilities.filter(
                  (f) =>
                    f.active &&
                    f.venue === c.venue &&
                    f.sport === c.sport &&
                    f.capacity >= c.side_size * 2,
                ),
              )}
            />
            <Field
              name="referee"
              label="Official"
              optional={c.classification !== "Competitive"}
              items={[
                [
                  "",
                  c.classification === "Competitive"
                    ? "Choose official"
                    : "Unassigned",
                ],
                ["self", "I will officiate"],
                ...options(
                  db.users.filter(
                    (u) =>
                      u.role === "staff" &&
                      u.venue === c.venue &&
                      u.active &&
                      (c.classification !== "Competitive" || u.can_score),
                  ),
                ),
              ]}
            />
          </Form>
          <button
            onClick={() =>
              confirm("Reject this proposed fixture?") &&
              run("challenge.respond", { challenge: c.id, status: "Rejected" })
            }
          >
            Reject proposal
          </button>
        </article>
      ))}
    </section>
  );
}
function Proposal({ db, run }) {
  const { me } = db;
  const hosts = me.teams.filter((t) => t.role === "Captain" || t.can_challenge);
  const sizes =
    db.sports.find((s) => s.id === me.identity.sport)?.side_sizes || [];
  if (!hosts.length) return null;
  return (
    <details>
      <summary>Challenge a team</summary>
      {!me.opponents.length ? (
        <p>No other {me.identity.name} captains are available yet.</p>
      ) : (
        <Form
          label="Send challenge"
          on={(d) =>
            run(
              "challenge.propose",
              { ...d, starts: new Date(d.starts + ":00+04:00") },
              null,
              "Challenge sent",
            )
          }
        >
          <Field name="host" label="Your team" items={options(hosts)} />
          <Field
            name="classification"
            label="Match type"
            items={["Friendly", "Competitive"]}
          />
          <p>
            Friendly games record participation only. Competitive games require
            a scoring official and independent review for XP.
          </p>
          <Field name="guest" label="Opponent" items={options(me.opponents)} />
          <Field
            name="venue"
            label="Venue"
            items={options(me.challengeVenues)}
          />
          <Field
            name="size"
            label="Format"
            items={sizes.map((n) => [n, n + "v" + n])}
          />
          <Field
            name="starts"
            label="Proposed start (Dubai)"
            type="datetime-local"
            min={date(Date.now()) + "T" + time(Date.now())}
          />
          <Field
            type="number"
            name="duration"
            label="Minutes"
            min={15}
            max={240}
            value={60}
          />
          <Field
            type="number"
            name="price"
            label="Proposed AED per player"
            min={0}
            step=".01"
          />
          <p>
            Both captains agree first. The venue must then approve the slot and
            price.
          </p>
        </Form>
      )}
    </details>
  );
}

export function Lineup({ db, c, run, open }) {
  const unlocked = c.status === "Open" && Date.parse(c.starts) > Date.now();
  return (
    <details open={unlocked}>
      <summary>
        Lineups · {c.lineup.filter((l) => l.confirmed).length}/{c.side_size * 2}{" "}
        confirmed
      </summary>
      {["A", "B"].map((side) => {
        const club = side === "A" ? c.host : c.guest;
        const captain = db.me.teams.some(
          (t) => t.id === club && t.role === "Captain",
        );
        const entries = c.lineup.filter((l) => l.side === side);
        const answers = new Map(
          (c.responses || []).map((r) => [r.member, r.response]),
        );
        const mine = db.me.community.roster.find(
          (m) => m.club === club && m.self,
        );
        const requested = c.help?.includes(club);
        const members = db.me.community.roster.filter(
          (m) => m.club === club && !entries.some((l) => l.member === m.id),
        );
        const eligible = members.filter(
          (m) => answers.get(m.id) !== "Unavailable",
        );
        return (
          <div className="fixtureSide" key={side}>
            <b>
              {side} · {side === "A" ? c.host_name : c.guest_name} ·{" "}
              {entries.filter((l) => l.confirmed).length}/{c.side_size}
            </b>
            {unlocked && mine && !c.lineup.some((l) => l.self) && (
              <Field
                name="fixtureResponse"
                label="My availability for this fixture"
                current={answers.get(mine.id) || ""}
                items={[
                  ["", "Not answered"],
                  "Available",
                  "Maybe",
                  "Unavailable",
                ]}
                onChange={(e) =>
                  e.target.value &&
                  run(
                    "challenge.availability",
                    { game: c.game, club, response: e.target.value },
                    null,
                    "Fixture availability saved",
                  )
                }
              />
            )}
            {unlocked && captain && members.length > 0 && (
              <details>
                <summary>
                  Squad responses ·{" "}
                  {members.filter((m) => answers.has(m.id)).length}/
                  {members.length}
                </summary>
                {members.map((m) => (
                  <small key={m.id}>
                    {m.name} · {answers.get(m.id) || "Not answered"}
                  </small>
                ))}
              </details>
            )}
            {entries.map((l) => (
              <div key={l.id}>
                <small>
                  {l.name}
                  {l.self ? " (you)" : ""} ·{" "}
                  {c.status === "Cancelled"
                    ? "Cancelled"
                    : l.confirmed
                      ? "Confirmed"
                      : "Nominated"}
                </small>
                {unlocked && !l.confirmed && (captain || l.self) && (
                  <footer>
                    {l.self && (
                      <button
                        className="primary"
                        onClick={() =>
                          open(db.games.find((g) => g.id === c.game))
                        }
                      >
                        Review & confirm
                      </button>
                    )}
                    <button
                      onClick={() =>
                        run("challenge.release", {
                          game: c.game,
                          club,
                          entry: l.id,
                        })
                      }
                    >
                      {l.self ? "Decline spot" : "Release"}
                    </button>
                  </footer>
                )}
              </div>
            ))}
            {unlocked &&
              captain &&
              entries.length < c.side_size &&
              (eligible.length ? (
                <Form
                  key={eligible.map((m) => m.id).join()}
                  label="Nominate"
                  on={(d) =>
                    run(
                      "challenge.nominate",
                      { ...d, game: c.game, club },
                      null,
                      "Player nominated",
                    )
                  }
                >
                  <Field
                    name="member"
                    label="Select player"
                    items={options(
                      eligible.map((m) => ({
                        ...m,
                        name: [
                          m.name,
                          m.shirt && "#" + m.shirt,
                          m.assignment,
                          answers.get(m.id) || "Not answered",
                        ]
                          .filter(Boolean)
                          .join(" · "),
                      })),
                    )}
                  />
                </Form>
              ) : (
                <p>
                  No eligible players left. Recruit a teammate or ask the venue
                  for help.
                </p>
              ))}
            {unlocked && captain && entries.length < c.side_size && (
              <button
                onClick={() =>
                  run(
                    "challenge.help",
                    { game: c.game, club, enabled: !requested },
                    null,
                    requested ? "Request withdrawn" : "Venue notified",
                  )
                }
              >
                {requested
                  ? "Withdraw replacement request"
                  : "Ask venue for replacements"}
              </button>
            )}
          </div>
        );
      })}
    </details>
  );
}

export function Challenges({ db, run, open, go }) {
  const captain = (club) =>
    db.me.teams.some(
      (t) => (t.role === "Captain" || t.can_challenge) && t.id === club,
    );
  if (!db.me.teams.length)
    return (
      <section className="teamTools challenges">
        <h2>{db.me.identity.name}</h2>
        <p>
          Join or create a {db.me.identity.name} team to play against other
          teams. Captains and authorized teammates can send and accept
          challenges.
        </p>
        <button className="primary" onClick={() => go("Teams")}>
          Find or create a team
        </button>
      </section>
    );
  return (
    <div className="teamTools challenges">
      <h2>
        {db.me.identity.name} · {db.me.teams.map((t) => t.name).join(", ")}
      </h2>
      {!db.me.teams.some((t) => captain(t.id)) && (
        <p>
          Your captain or an authorized teammate can arrange a match. Confirm
          your place here when nominated.
        </p>
      )}
      <Proposal db={db} run={run} />
      {!db.challenges.some((c) => !c.fixture) && <p>No challenges yet.</p>}
      {db.challenges
        .filter((c) => !c.fixture)
        .map((c) => {
          const respond = (status) =>
            run(
              "challenge.respond",
              { challenge: c.id, status },
              null,
              "Challenge updated",
            );
          return (
            <article className="challengePanel" key={c.id}>
              <Terms c={c} />
              <strong>
                {c.status === "Accepted"
                  ? "Awaiting venue approval"
                  : c.status === "Completed"
                    ? c.a == null
                      ? "Finished · Participation only"
                      : "Final · " + c.a + " – " + c.b
                    : c.status === "Open"
                      ? "Scheduled · " +
                        (Date.parse(c.starts) > Date.now()
                          ? c.lineup.filter((l) => l.confirmed).length ===
                            2 * c.side_size
                            ? "Both rosters confirmed"
                            : "Roster open"
                          : "Registration closed")
                      : c.status}
              </strong>
              {c.status === "Proposed" && captain(c.guest) && (
                <footer>
                  <button
                    className="primary"
                    onClick={() => respond("Accepted")}
                  >
                    Accept challenge
                  </button>
                  <button onClick={() => respond("Declined")}>Decline</button>
                </footer>
              )}
              {((c.status === "Proposed" && captain(c.host)) ||
                (c.status === "Accepted" &&
                  (captain(c.host) || captain(c.guest)))) && (
                <button
                  onClick={() =>
                    confirm("Withdraw before venue approval?") &&
                    respond("Withdrawn")
                  }
                >
                  Withdraw challenge
                </button>
              )}
              {c.game && <Lineup db={db} run={run} c={c} open={open} />}
            </article>
          );
        })}
    </div>
  );
}
