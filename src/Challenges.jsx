import React from "react";
import { Form, Field, Toggle } from "./ui";
import { date, time, day, money, options } from "./domain";
import "./challenges.css";

function held(c) {
  return (
    c.hold_until &&
    Date.parse(c.hold_until) > Date.now() &&
    ["Proposed", "Accepted"].includes(c.status)
  );
}
function Terms({ c }) {
  return (
    <>
      <b>
        {c.host_name} vs {c.guest_name}
      </b>
      <small>
        {c.classification} · {c.sport_name} · {c.side_size}v{c.side_size} ·{" "}
        {c.team_payment === "Free" ? "Free" : money(c.price) + " per player"}
      </small>
      <small>
        {day(c.starts)} · {time(c.starts)}–{time(c.ends)} GST
      </small>
      <small>
        {c.venue_name}
        {c.pitch && " · " + c.pitch}
      </small>
      {["Proposed", "Accepted"].includes(c.status) && (
        <small>
          {held(c)
            ? "Slot held until " +
              day(c.hold_until) +
              " " +
              time(c.hold_until) +
              " GST"
            : c.hold_until
              ? "Hold expired · Availability must be checked again"
              : "Time proposed · No reservation"}
        </small>
      )}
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
                {
                  ...d,
                  recording_scheduled: !!d.recording_scheduled,
                  challenge: c.id,
                },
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
                    (!held(c) || f.id === c.held_facility) &&
                    f.active &&
                    f.venue === c.venue &&
                    f.sport === c.sport &&
                    f.capacity >= c.side_size * 2,
                ),
              )}
            />
            <Toggle
              name="recording_scheduled"
              value={false}
              label="Recording scheduled"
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
const levels = [
  "All levels",
  "Beginner",
  "Amateur",
  "Semi-Pro",
  "Pro",
  "Superstar",
];
function Proposal({ db, run }) {
  const { me } = db;
  const hosts = me.teams.filter((t) => t.role === "Captain" || t.can_challenge);
  const sizes =
    db.sports.find((s) => s.id === me.identity.sport)?.side_sizes || [];
  const [mode, setMode] = React.useState(
    me.opponents.length ? "Invite a team" : "Open challenge",
  );
  const [venue, setVenue] = React.useState("");
  const policy =
    me.challengeVenues.find((v) => v.id === venue) || me.challengeVenues[0];
  const [start, setStart] = React.useState("");
  const [slots, setSlots] = React.useState(null);
  const [dayKey, setDay] = React.useState(date(Date.now()));
  const rev = React.useRef(0);
  const publicOffer = mode === "Open challenge";
  if (!hosts.length) return null;
  function clear() {
    rev.current++;
    setSlots(null);
  }
  function lookup(e) {
    const data = Object.fromEntries(new FormData(e.currentTarget.form));
    const request = ++rev.current;
    run("challenge.slots", { ...data, day: dayKey }, (r) => {
      if (request === rev.current) setSlots(r.slots);
    });
  }
  return (
    <details>
      <summary>Challenge a team</summary>
      <Field
        label="Opponent selection"
        name="mode"
        items={["Invite a team", "Open challenge"]}
        current={mode}
        onChange={(e) => setMode(e.target.value)}
      />
      {!publicOffer && !me.opponents.length ? (
        <p>No opponents yet. Publish an open challenge to find one.</p>
      ) : (
        <div
          onChange={(e) => {
            if (
              ["venue", "size", "duration", "host", "day"].includes(
                e.target.name,
              )
            ) {
              clear();
              setStart("");
            }
          }}
        >
          <Form
            label={publicOffer ? "Publish challenge" : "Send challenge"}
            on={(d) =>
              run(
                publicOffer ? "challenge.publish" : "challenge.propose",
                { ...d, starts: new Date(d.starts + ":00+04:00") },
                () => {
                  clear();
                  setStart("");
                },
                publicOffer ? "Challenge published" : "Challenge sent",
              )
            }
          >
            <Field name="host" label="Your team" items={options(hosts)} />
            {publicOffer ? (
              <Field
                name="level"
                label="Preferred opponent level"
                items={levels}
              />
            ) : (
              <Field
                name="guest"
                label="Opponent"
                items={options(me.opponents)}
              />
            )}
            <Field
              name="classification"
              label="Match type"
              items={["Friendly", "Competitive"]}
            />
            <p>
              Friendly games record participation only. Competitive games
              require a scoring official and independent review for XP.
            </p>
            <Field
              name="venue"
              label="Venue"
              items={options(me.challengeVenues)}
              current={policy?.id || ""}
              onChange={(e) => setVenue(e.target.value)}
            />
            <Field
              name="size"
              label="Format"
              items={sizes.map((n) => [n, n + "v" + n])}
            />
            <Field
              name="duration"
              type="number"
              label="Minutes"
              min={15}
              max={240}
              value={60}
            />
            <Field
              name="day"
              type="date"
              label="Check availability on"
              current={dayKey}
              min={date(Date.now())}
              onChange={(e) => setDay(e.target.value)}
            />
            <button type="button" disabled={!dayKey} onClick={lookup}>
              Find free times
            </button>
            {slots && (
              <div className="slotTimes">
                {!slots.length
                  ? "No free times for this selection."
                  : slots.map((s) => (
                      <button
                        key={s.start}
                        type="button"
                        aria-pressed={start === dayKey + "T" + time(s.start)}
                        onClick={() => setStart(dayKey + "T" + time(s.start))}
                      >
                        {time(s.start)}
                      </button>
                    ))}
              </div>
            )}
            <Field
              name="starts"
              type="datetime-local"
              label="Proposed start (Dubai)"
              current={start}
              onChange={(e) => setStart(e.target.value)}
              min={date(Date.now()) + "T" + time(Date.now())}
            />
            {policy?.team_payment === "Free" ? (
              <>
                <input type="hidden" name="price" value="0" />
                <p>Free fixture · Each player must confirm their place.</p>
              </>
            ) : (
              <Field
                name="price"
                type="number"
                label="Proposed AED per player"
                min={0}
                step=".01"
              />
            )}
            <p>
              Times are checked again on submission. The venue must approve the
              fixture and price.{" "}
              {policy?.hold_minutes
                ? "The venue holds a slot for up to " +
                  policy.hold_minutes +
                  " minutes " +
                  (publicOffer
                    ? "after opponent selection."
                    : "after sending the invitation.")
                : "No slot is held."}
            </p>
          </Form>
        </div>
      )}
    </details>
  );
}

function Opponents({ db, run }) {
  const [filters, set] = React.useState({});
  const teams = db.me.teams.filter(
    (t) => t.role === "Captain" || t.can_challenge,
  );
  const rows = db.searches.filter(
    (o) =>
      o.managed ||
      Object.entries(filters).every(
        ([k, v]) =>
          !v ||
          (k === "date"
            ? date(o.starts) === v
            : k === "from"
              ? time(o.starts) >= v
              : k === "until"
                ? time(o.starts) <= v
                : String(o[k]) === v),
      ),
  );
  return (
    <section className="opponentFeed">
      <h2>Find an opponent</h2>
      <details>
        <summary>Filter open challenges</summary>
        {[
          "location",
          "venue_name",
          "side_size",
          "level",
          "classification",
          "date",
          "from",
          "until",
        ].map((k, n) => (
          <Field
            key={k}
            optional
            name={k}
            label={
              [
                "Location",
                "Venue",
                "Format",
                "Level",
                "Match type",
                "Date",
                "From (Dubai)",
                "Until (Dubai)",
              ][n]
            }
            current={filters[k] || ""}
            type={n === 5 ? "date" : "time"}
            items={
              n < 5
                ? [
                    ["", "Any"],
                    ...[...new Set(db.searches.map((o) => o[k]))].map((v) => [
                      v,
                      k === "side_size" ? v + "v" + v : v,
                    ]),
                  ]
                : undefined
            }
            onChange={(e) => set({ ...filters, [k]: e.target.value })}
          />
        ))}
        <button onClick={() => set({})}>Clear filters</button>
      </details>
      {!rows.length && (
        <p>No open {db.me.identity.name} challenges for this selection.</p>
      )}
      {rows.map((o) => {
        const eligible = teams.filter(
          (t) => t.id !== o.host && !o.requests.some((r) => r.guest === t.id),
        );
        const act = (action, guest) =>
          run(
            "challenge." + action,
            { search: o.id, guest },
            null,
            action === "select" ? "Awaiting venue approval" : "Search updated",
          );
        return (
          <article key={o.id}>
            <b>
              {o.host_name} · {o.side_size}v{o.side_size}
            </b>
            <small>
              {o.classification} · {o.level} ·{" "}
              {o.team_payment === "Free"
                ? "Free"
                : money(o.price) + " per player"}
            </small>
            <small>
              {day(o.starts)} · {time(o.starts)}–{time(o.ends)} GST
            </small>
            <small>
              {o.venue_name} · {o.location}
            </small>
            <details>
              <summary>Team profile & recent form</summary>
              <p>
                {o.city} · {o.members} members · {o.available} generally
                available
              </p>
              {o.form.length ? (
                o.form.map((f, n) => (
                  <small key={n}>
                    {day(f.starts)} · vs {f.opponent} · {f.scored}–{f.conceded}{" "}
                    {f.won_tie == null
                      ? ""
                      : f.won_tie
                        ? "Won tiebreak"
                        : "Lost tiebreak"}
                  </small>
                ))
              ) : (
                <p>No verified competitive results yet.</p>
              )}
            </details>
            {o.managed ? (
              <>
                <strong>Your search · {o.requests.length} requests</strong>
                {o.requests.map((r) => (
                  <button key={r.guest} onClick={() => act("select", r.guest)}>
                    Choose {r.name} · {r.city}
                  </button>
                ))}
                <button onClick={() => act("close")}>Close search</button>
              </>
            ) : (
              <>
                {o.requests.map((r) => (
                  <button key={r.guest} onClick={() => act("retract", r.guest)}>
                    Withdraw request · {r.name}
                  </button>
                ))}
                {eligible.length > 0 && (
                  <Form
                    key={eligible.map((t) => t.id).join()}
                    label="Request to play"
                    on={(d) => act("apply", d.guest)}
                  >
                    <Field
                      name="guest"
                      label="Request as"
                      items={options(eligible)}
                    />
                  </Form>
                )}
              </>
            )}
          </article>
        );
      })}
    </section>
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
      {unlocked && (
        <p>
          {c.team_payment === "Free"
            ? "Confirm your own place · No payment required."
            : "Each nominated player confirms with " +
              money(c.price) +
              " test checkout."}{" "}
          {c.classification === "Competitive" &&
            (c.official_assigned
              ? "Official assigned."
              : "Official required.")}{" "}
          {c.lineup.filter((l) => l.confirmed).length === 2 * c.side_size
            ? "Waiting for venue confirmation."
            : "Complete both lineups before kickoff."}
        </p>
      )}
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
      <Opponents db={db} run={run} />
      <h2>Invitations & fixtures</h2>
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
