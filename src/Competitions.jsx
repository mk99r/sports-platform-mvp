import React, { useState } from "react";
import { Field, Form } from "./ui";
import { day, date, time, options, money } from "./domain";
import { Lineup } from "./Challenges";
import "./competitions.css";

function Create({ db, run }) {
  const sports = db.sports.filter((s) => s.active && s.side_sizes?.length);
  const [sport, set] = useState(sports[0]?.id);
  const sizes = sports.find((s) => s.id === sport)?.side_sizes || [];
  return (
    <details className="seasonCard">
      <summary>Create tournament or season</summary>
      <p>Reuse the event name and format for another season.</p>
      <Form
        label="Open registration"
        on={(d) => run("competition.create", d, null, "Registration opened")}
      >
        <Field name="title" label="Event name" maxLength={60} />
        <Field name="name" label="Season name" maxLength={60} />
        <Field
          name="city"
          label="Host city"
          value="Ras Al Khaimah"
          maxLength={160}
        />
        <Field
          name="sport"
          items={options(sports)}
          current={sport}
          onChange={(e) => set(e.target.value)}
        />
        <Field
          name="kind"
          label="Event type"
          items={["League", "Tournament"]}
        />
        <Field
          key={sport}
          name="size"
          label="Format"
          items={sizes.map((n) => [n, n + "v" + n])}
        />
        <Field
          name="first_day"
          label="First day"
          type="date"
          value={date(Date.now())}
        />
        <Field name="last_day" label="Last day" type="date" />
      </Form>
    </details>
  );
}
function Registration({ s, db, admin, act }) {
  const teams =
    db.me.teams?.filter(
      (t) =>
        t.role === "Captain" &&
        !s.entries.some(
          (e) => e.club === t.id && ["Pending", "Approved"].includes(e.status),
        ),
    ) || [];
  const mine = s.entries.filter(
    (e) => e.mine && ["Invited", "Pending", "Approved"].includes(e.status),
  );
  return (
    <>
      {!admin && (s.rules.racket ? !mine.length : teams.length > 0) ? (
        <Form label="Request entry" on={(d) => act("enter", d)}>
          {s.rules.racket ? (
            s.side_size === 2 ? (
              <Field name="code" label="Partner’s sport player code" />
            ) : (
              <p>Enter as {db.me.name}.</p>
            )
          ) : (
            <Field name="club" label="Enter your team" items={options(teams)} />
          )}
        </Form>
      ) : (
        !admin &&
        !s.rules.racket &&
        !mine.length && <p>Your team captain can enter this season.</p>
      )}
      {s.entries.map((e) => {
        const decide = (status) => act("decide", { entry: e.id, status });
        return (
          <div key={e.id} className="seasonRow">
            <b>{e.name}</b>
            <small>{e.status}</small>
            {admin && e.status === "Pending" && (
              <>
                <button onClick={() => decide("Approved")}>Approve</button>
                <button onClick={() => decide("Declined")}>Decline</button>
              </>
            )}
            {e.mine && e.partner_invite && e.status === "Invited" ? (
              <>
                <button onClick={() => decide("Pending")}>
                  Accept partner
                </button>
                <button onClick={() => decide("Declined")}>Decline</button>
              </>
            ) : (
              mine.includes(e) && (
                <button onClick={() => decide("Withdrawn")}>Withdraw</button>
              )
            )}
          </div>
        );
      })}
      {admin && (
        <>
          <p>
            Approve 2–32 entries. Starting locks registration and seeds the draw
            in application order. Unanswered invitations close.
          </p>
          <button
            onClick={() =>
              confirm("Lock entries and generate fixtures?") && act("start")
            }
          >
            Start season
          </button>
          <button
            onClick={() => confirm("Cancel this season?") && act("cancel")}
          >
            Cancel season
          </button>
        </>
      )}
    </>
  );
}
function Standings({ s }) {
  return (
    <div className="seasonTable">
      <table>
        <caption>
          {s.status === "Completed" &&
          !s.fixtures.some((f) => f.status === "Under review")
            ? "Final"
            : "Provisional"}{" "}
          standings
        </caption>
        <thead>
          <tr>
            {["#", "Entry", "P", "W", "D", "L", "+/-", "Pts"].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.table.map((r) => (
            <tr key={r.id}>
              {["rank", "name", "played", "w", "d", "l", "diff", "points"].map(
                (k) => (
                  <td key={k}>{r[k]}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Fixture({ f, s, db, act, admin, open, run }) {
  const c = db.challenges.find((c) => c.game && c.game === f.game);
  const game = db.games.find((g) => g.id === f.game);
  const canAssign = [
    "Unscheduled",
    "Cancelled",
    "Expired",
    "Rejected",
  ].includes(f.status);
  return (
    <article className="seasonGame">
      <small>
        Round {f.round_no} ·{" "}
        {f.status === "Accepted" ? "Venue approval pending" : f.status}
      </small>
      <b>
        {f.home_name}
        {f.away && " vs " + f.away_name}
      </b>
      {f.starts && (
        <small>
          {day(f.starts)} · {time(f.starts)} GST · {f.venue_name} ·{" "}
          {money(f.price)}
        </small>
      )}
      {f.status === "Completed" && (
        <strong>
          {f.a} – {f.b}{" "}
          {f.decider &&
            " · " +
              (f.decider === "A" ? f.home_name : f.away_name) +
              " won · " +
              f.explanation}
        </strong>
      )}
      {admin && s.status === "Active" && canAssign && (
        <details>
          <summary>Assign venue & time</summary>
          <Form
            label="Send to venue"
            on={(d) =>
              act("assign", {
                ...d,
                fixture: f.id,
                starts: new Date(d.starts + ":00+04:00"),
              })
            }
          >
            <Field
              name="venue"
              items={options(
                db.venues.filter(
                  (v) =>
                    v.active &&
                    db.facilities.some(
                      (t) =>
                        t.active &&
                        t.sport === s.sport &&
                        t.venue === v.id &&
                        t.capacity >= 2 * s.side_size,
                    ),
                ),
              )}
            />
            <Field
              name="starts"
              type="datetime-local"
              label="Start (Dubai)"
              min={s.first_day + "T00:00"}
              max={s.last_day + "T23:59"}
            />
            <Field
              name="duration"
              type="number"
              label="Minutes"
              value={60}
              min={15}
              max={360}
            />
            <Field
              name="price"
              type="number"
              label="AED per player"
              step=".01"
              min={0}
            />
          </Form>
        </details>
      )}
      {!admin && c && <Lineup db={db} c={c} run={run} open={open} />}
      {game && (
        <button onClick={() => open(game)}>
          {admin
            ? "Open match"
            : db.bookings.some(
                  (b) => b.game === game.id && b.status === "Confirmed",
                )
              ? "View booking"
              : "Review fixture"}
        </button>
      )}
    </article>
  );
}
export function Competitions({ db, run, open }) {
  const [period, setPeriod] = useState("");
  const [sport, setSport] = useState("");
  const [search, setSearch] = useState("");
  const admin = db.me.role === "admin";
  const [area, setArea] = useState(
    !admin && db.me.city?.trim() ? "city" : "uae",
  );
  const seasons = db.seasons.filter(
    (s) =>
      (area === "uae" || s.local) &&
      (!period ||
        (period === "Archive"
          ? s.status === "Completed"
          : s.status === period)) &&
      (!sport || s.sport === sport) &&
      (s.title + " " + s.name)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <div className="seasonHub">
      {admin ? (
        <Create db={db} run={run} />
      ) : (
        <>
          <label className="teamArea">
            Tournament area
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              {db.me.city?.trim() && (
                <option value="city">My city · {db.me.city}</option>
              )}
              <option value="uae">Whole country · UAE</option>
            </select>
          </label>
          <p>
            {db.me.identity.name} · {seasons.length}{" "}
            {seasons.length === 1 ? "season" : "seasons"}
          </p>
        </>
      )}
      {!db.seasons.length && <p>No seasons published yet.</p>}
      {!!db.seasons.length && (
        <div className="controls">
          <Field
            name="seasonSearch"
            label="Search seasons"
            type="search"
            optional
            current={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Field
            name="period"
            label="Season status"
            optional
            items={[
              ["", "All seasons"],
              "Registration",
              "Active",
              ["Archive", "Season archive"],
            ]}
            current={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
          {admin && (
            <Field
              name="seasonSport"
              label="Filter by sport"
              optional
              items={[["", "All sports"], ...options(db.sports)]}
              current={sport}
              onChange={(e) => setSport(e.target.value)}
            />
          )}
        </div>
      )}
      {!!db.seasons.length && !seasons.length && <p>No matching seasons.</p>}
      {seasons.map((s) => {
        const act = (action, data = {}) =>
          run(
            "competition." + action,
            { season: s.id, ...data },
            null,
            "Season updated",
          );
        const r = s.rules;
        const last = s.fixtures.at(-1);
        const ready =
          last &&
          s.fixtures.every((f) => ["Completed", "Bye"].includes(f.status));
        return (
          <details className="seasonCard" key={s.id}>
            <summary>
              {s.title} · {s.name}
              <small>
                {s.city} · {s.sport_name} · {s.kind} · {s.side_size}v
                {s.side_size} · {s.status}
              </small>
            </summary>
            <p>
              {s.fixtures.some((f) => f.status === "Under review") && (
                <strong>
                  Score under review · Advancement paused
                  <br />
                </strong>
              )}
              {s.first_day} – {s.last_day}
            </p>
            <p>
              {s.kind === "League"
                ? "Single round robin"
                : "Single elimination"}{" "}
              · {r.unit} · Rules v{r.version}
            </p>
            <p>
              {s.kind === "League"
                ? r.win +
                  " per win, " +
                  r.draw +
                  " per draw, 0 per loss. Ties use " +
                  r.unit.toLowerCase().replace(/s$/, "") +
                  " difference, then total scored, then shared rank. "
                : "Tied matches require a winner. "}
              {(!r.ties || s.kind === "Tournament") && r.decider + "."}
            </p>
            {s.status === "Registration" && (
              <Registration {...{ s, db, admin, act }} />
            )}
            {last && s.table && <Standings s={s} />}
            {s.champion && <h3>Winner · {s.champion}</h3>}
            {s.fixtures.map((f) => (
              <Fixture key={f.id} {...{ f, s, db, act, admin, open, run }} />
            ))}
            {admin && ready && s.status === "Active" && (
              <button
                onClick={() =>
                  confirm("Confirm this round and lock results?") &&
                  act("advance")
                }
              >
                {s.kind === "League" || s.champion
                  ? "Complete season"
                  : "Generate next round"}
              </button>
            )}
          </details>
        );
      })}
    </div>
  );
}
