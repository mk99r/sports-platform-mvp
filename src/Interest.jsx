import React from "react";
import { date, day, time, options } from "./domain";
import { Form, Field } from "./ui";
import "./interest.css";

export function Requests({ db, run, open, selected, venue }) {
  const { interest, interestVenues, me } = db;
  const now = Date.now();
  return (
    <details className="playInterest">
      <summary>
        Request a time{interest.length ? " · " + interest.length : ""}
      </summary>
      <p>
        Tell a venue when you want to play {me.identity.name}. This does not
        reserve a place or join a waitlist.
      </p>
      {interestVenues.length ? (
        <Form
          label="Send request"
          on={(d) =>
            run(
              "interest.add",
              { venue: d.venue, starts: new Date(d.starts + ":00+04:00") },
              null,
              "Time requested",
            )
          }
        >
          <Field
            name="venue"
            label="Preferred venue"
            items={options(interestVenues)}
            value={venue}
          />
          <Field
            key={selected}
            type="datetime-local"
            label="Preferred start (Dubai)"
            name="starts"
            min={date(now) + "T" + time(now)}
            max={date(now + 13 * 86400000) + "T23:59"}
            value={selected + "T19:00"}
          />
        </Form>
      ) : (
        <p>No venues currently offer this sport.</p>
      )}
      {interest.map((r) => {
        const match = db.games.find(
          (g) =>
            g.published_individual &&
            g.available &&
            g.venue === r.venue &&
            g.sport_id === me.identity.sport &&
            g.starts === r.starts,
        );
        return (
          <div className="requestLine" key={r.id}>
            <span>
              {r.name} · {day(r.starts)} · {time(r.starts)}
            </span>
            {match && (
              <button className="link" onClick={() => open(match)}>
                View game
              </button>
            )}
            <button
              className="link"
              onClick={() =>
                run("interest.remove", { id: r.id }, null, "Request withdrawn")
              }
            >
              Withdraw
            </button>
          </div>
        );
      })}
    </details>
  );
}
export function hasPublishedGame(games, r) {
  return games.some(
    (g) =>
      g.published_individual &&
      g.venue === r.venue &&
      g.sport_id === r.sport &&
      g.starts === r.starts,
  );
}
export function Demand({ db, schedule }) {
  if (!db.interest.length) return null;
  return (
    <details className="playInterest">
      <summary>
        Preferred times · {db.interest.length}{" "}
        {db.interest.length === 1 ? "slot" : "slots"}
      </summary>
      <p>
        Players interested by venue, sport and start time (Dubai). These are not
        bookings.
      </p>
      {db.interest.map((r) => {
        const start = Date.parse(r.starts),
          hour = new Date(start + 14400000).getUTCHours();
        const facility = db.facilities?.find(
          (f) =>
            f.active &&
            f.sport === r.sport &&
            f.venue === r.venue &&
            f.opens <= hour &&
            f.closes * 60 >= hour * 60 + new Date(start).getUTCMinutes() + 60 &&
            !db.holds.some(
              (h) =>
                h.facility === f.id &&
                Date.parse(h.starts) < start + 3600000 &&
                Date.parse(h.ends) > start &&
                Date.parse(h.hold_until) > Date.now(),
            ) &&
            !db.games.some(
              (g) =>
                g.facility === f.id &&
                g.status !== "Cancelled" &&
                Date.parse(g.starts) < start + 3600000 &&
                Date.parse(g.ends) > start,
            ),
        );
        const published = hasPublishedGame(db.games, r);
        return (
          <div
            className="requestLine"
            key={[r.venue, r.sport, r.starts].join("/")}
          >
            <span>
              <b>
                {r.sport_name} · {r.interested} interested
              </b>
              <br />
              {r.name} · {day(start)} · {time(start)}
            </span>
            {published
              ? "Published"
              : schedule &&
                (facility ? (
                  <button
                    onClick={() =>
                      schedule({
                        facility: facility.id,
                        starts: r.starts,
                        kind: "Match",
                        status: "Draft",
                        capacity: facility.capacity,
                      })
                    }
                  >
                    Plan game
                  </button>
                ) : (
                  "No free 60-minute slot"
                ))}
          </div>
        );
      })}
    </details>
  );
}
