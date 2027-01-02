import { levels } from "../progression.mjs";
import { MatchType } from "./MatchType";
import { Report } from "./Report";
import { PlayerAppeal } from "./Integrity";
import { totals } from "../sportStats.mjs";
import React, { useState, useRef, useEffect } from "react";
import { ChevronLeft, MapPin, Users, Clock, CheckCircle2 } from "lucide-react";
import { day, time, money } from "./domain";
import { canJoin, availability, GameRow } from "./Play";
import { Empty } from "./ui";
export function Matches({ db, open, receipt, go }) {
  const { games, bookings } = db;
  const get = (b) => games.find((g) => g.id === b.game);
  const current = bookings.find((b) => b.id === receipt);
  const future = (b) =>
    !["Completed", "Cancelled"].includes(get(b).status) &&
    Date.parse(get(b).ends) > Date.now();
  function group(label, list) {
    return (
      <>
        <h2>{label}</h2>
        {list.length ? (
          list.map((b) => (
            <GameRow
              key={b.id}
              g={get(b)}
              video={db.videos.find((v) => v.game === b.game)}
              participation={b.participation}
              open={open}
              label={
                b.status === "Confirmed" && !future(b)
                  ? get(b).status
                  : b.status
              }
            />
          ))
        ) : (
          <Empty>
            {label === "Upcoming" ? (
              <button className="link" onClick={() => go("Play")}>
                Find your next game
              </button>
            ) : (
              "No entries yet"
            )}
          </Empty>
        )}
      </>
    );
  }
  return (
    <>
      {current && (
        <section className="receipt">
          <span className="kicker">
            <CheckCircle2 /> {current.status}
          </span>
          <h2>
            {get(current).club} · {get(current).format}
          </h2>
          <p>
            {day(get(current).starts)} · {time(get(current).starts)} GST
          </p>
          <strong>
            {get(current).team_payment === "Free"
              ? "No payment required"
              : current.method +
                " payment · " +
                current.payment +
                " · " +
                money(current.amount)}
          </strong>
          {current.participation === "casual" && (
            <p>Casual friendly · No stats or XP</p>
          )}
          <p>Booking reference {current.id.slice(0, 8).toUpperCase()}</p>
        </section>
      )}
      {group(
        "Upcoming",
        bookings
          .filter((b) => b.status === "Confirmed" && future(b))
          .sort(
            (a, b) => Date.parse(get(a).starts) - Date.parse(get(b).starts),
          ),
      )}
      {group(
        "Waitlist",
        bookings.filter((b) => b.status === "Waiting"),
      )}
      {group(
        "Past matches",
        bookings.filter((b) => b.status === "Confirmed" && !future(b)),
      )}
      {group(
        "Cancelled",
        bookings.filter((b) => b.status === "Cancelled"),
      )}
      <h2>Payment history</h2>
      {bookings.some((b) => b.payment) ? (
        bookings
          .filter((b) => b.payment)
          .map((b) => (
            <button
              key={b.id}
              className="line"
              onClick={() => go("My matches", b.id)}
            >
              <span>
                {get(b).club} · {get(b).format}
                <small>
                  {day(b.created_at)} · {b.method} · {b.payment}
                </small>
              </span>
              {money(b.amount)}
            </button>
          ))
      ) : (
        <Empty>No payments yet</Empty>
      )}
    </>
  );
}
export function Detail({ db, g, go, back, run, busy }) {
  const [review, set] = useState(false),
    panel = useRef();
  useEffect(() => {
    if (review) panel.current?.focus();
  }, [review]);
  if (!g)
    return (
      <Empty>
        This game is unavailable.<button onClick={back}>Return</button>
      </Empty>
    );
  const { bookings, results, roster, videos } = db;
  const b = bookings.find((x) => x.game === g.id && x.status !== "Cancelled");
  const last = bookings.find((x) => x.game === g.id);
  const available =
      canJoin(g) &&
      (!g.challenge || db.me.identity.sport === g.sport_id || !!b),
    full = g.count >= g.capacity;
  const result = results.find((x) => x.game === g.id),
    video = videos.find((x) => x.game === g.id);
  const matching = db.me.identities.find((i) => i.sport === g.sport_id);
  const casual = b
    ? b.participation === "casual"
    : g.sport_id !== db.me.identity.sport;
  const belowMinimum =
    g.minimum_tier &&
    !casual &&
    levels.indexOf(db.me.identity.player_tier) < levels.indexOf(g.minimum_tier);
  const free = g.team_payment === "Free";
  const cutoff = day(g.deadline) + " · " + time(g.deadline) + " GST";
  const pay = (fail) =>
    run("join", { game: g.id, price: g.price, fail }, (r) =>
      go("My matches", r.id),
    );
  const leave = () =>
    confirm(
      b.status === "Waiting"
        ? "Leave this waitlist?"
        : free
          ? "Cancel this free booking?"
          : "Cancel this booking for a full test refund?",
    ) &&
    run(
      "leave",
      { game: g.id, booking: b.id },
      () => set(false),
      "Booking cancelled",
    );
  return (
    <>
      <button onClick={() => (review ? set(false) : back())}>
        <ChevronLeft />
        Back
      </button>
      <div className="matchHead" data-sport={g.sport}>
        <span className="kicker">
          {availability(g)} · {g.competition || g.classification}
        </span>
        <h1>
          {g.sport} · {g.format}
        </h1>
        <strong>
          {day(g.starts)} · {time(g.starts)} – {time(g.ends)} GST
        </strong>
      </div>
      <div className="columns">
        <div>
          <h2>Game details</h2>
          <MatchType game={g} detail video={video} />
          {belowMinimum && !b && (
            <p>
              Entry requires {g.minimum_tier} or higher in {g.sport}.
            </p>
          )}
          {!result && (
            <p>
              {g.classification === "Competitive"
                ? "Matching sport identity required. The referee records attendance, results and individual statistics. XP and rankings require independent verification."
                : "Friendly · Participation only. No official stats, XP or ranking credit."}
            </p>
          )}
          {result?.credit_policy === 1 && (
            <p>Historical result · Original credit rules retained.</p>
          )}
          <p>
            <MapPin />
            {g.club} · {g.pitch} · {g.location}
          </p>
          <p>
            <Clock />
            {(Date.parse(g.ends) - Date.parse(g.starts)) / 60000} min ·{" "}
            {free ? "No payment required" : money(g.price) + " per player"}
          </p>
          <p>
            <Users />
            {g.count}/{g.capacity} registered · Minimum {g.minimum}
          </p>
          <progress
            aria-label="Players registered"
            max={g.capacity}
            value={g.count}
          />
          <h2>Registered players</h2>
          <p>
            {roster
              .filter((x) => x.game === g.id)
              .map((x) => x.name)
              .join(" · ") ||
              (g.count
                ? "Only confirmed participants who share their first name appear here."
                : "No players registered yet")}
          </p>
          {result && g.classification === "Competitive" && (
            <p>
              {result.disputed
                ? "Under review · Ranking credit paused"
                : result.ranking_verified_at
                  ? "Verified for rankings"
                  : "Awaiting independent verification"}
            </p>
          )}
          {result && (
            <h2>
              Recorded score · A {result.a} – {result.b} B
              {result.decider &&
                " · " + result.decider + " wins · " + result.explanation}
            </h2>
          )}
          {result && b?.details && b.identity_id === db.me.identity.id && (
            <section>
              <h3>Your {g.sport} stats</h3>
              <p>
                {totals(g.sport, [b])
                  .map(([label, value]) => label + " " + value)
                  .join(" · ")}
              </p>
            </section>
          )}
          {result && g.classification === "Competitive" && (
            <>
              <Report db={db} g={g} />
              <PlayerAppeal {...{ db, g, b, result, run }} />
            </>
          )}
          {video?.url === "/sample.webm" ? (
            <video
              controls
              aria-label="Sample replay"
              style={{ width: "100%" }}
              src={video.url}
            />
          ) : (
            video && (
              <a href={video.url} rel="noopener noreferrer" target="_blank">
                Watch replay · {video.provider}
              </a>
            )
          )}
        </div>
        <div>
          <section className="terms" ref={panel} tabIndex={-1}>
            <h2>
              {review && available && !full && !b?.payment
                ? "Review booking"
                : b?.status || "Booking rules"}
            </h2>
            {g.challenge && (
              <p className="casualNotice">
                {g.competition || "Team fixture"} ·{" "}
                {b
                  ? "Assigned side " + b.side
                  : "Confirm your own nominated place for " + g.sport + "."}
              </p>
            )}
            {b?.participation === "legacy" ? (
              <p>Archived result · No sporting credit</p>
            ) : (
              !g.challenge &&
              casual && (
                <div className="casualNotice">
                  {g.classification === "Competitive" ? (
                    <strong>
                      {matching ? "Switch to your" : "Add a"} {g.sport} identity
                      to participate.
                    </strong>
                  ) : (
                    <>
                      <strong>Casual only</strong> · This friendly won’t affect
                      your {db.me.identity.name} record, XP, rankings or
                      achievements.
                    </>
                  )}
                  {!b && matching && available && (
                    <button
                      type="button"
                      onClick={() =>
                        run(
                          "identity.switch",
                          { identity: matching.id },
                          null,
                          matching.name + " active",
                        )
                      }
                    >
                      Switch to {matching.name}
                    </button>
                  )}
                </div>
              )
            )}
            <p>
              {b?.participation === "identity" && (
                <strong>{g.sport} identity · </strong>
              )}
              Book or cancel before {cutoff}
              {free ? ". No payment required." : " for a full refund."}{" "}
              Checked-in spots cannot be cancelled.
            </p>
            {b?.payment && (
              <strong>
                {b.method} payment · {b.payment} · {money(b.amount)}
              </strong>
            )}
            {!b && last && (
              <p>
                Previous booking · {last.status} · {last.payment}
              </p>
            )}
            {review && available && !full && !b?.payment && (
              <>
                <strong>One place · {money(g.price)}</strong>
                {!free && (
                  <>
                    <p>Test payment only. No money will be taken.</p>
                    <button onClick={() => pay(true)}>Simulate decline</button>
                  </>
                )}
              </>
            )}
            {b?.status === "Waiting" && (
              <p>
                Waitlist only. No charge or guaranteed spot. Confirm when a
                place opens.
              </p>
            )}
          </section>
          <div className="dock">
            {b && available && !b.checked && (
              <button disabled={busy} onClick={leave}>
                {b.status === "Waiting" ? "Leave waitlist" : "Cancel booking"}
              </button>
            )}
            {available &&
              !belowMinimum &&
              b?.status !== "Confirmed" &&
              !(casual && g.classification === "Competitive") &&
              (full ? (
                !b && (
                  <button
                    className="primary"
                    onClick={() =>
                      run(
                        "wait",
                        { game: g.id },
                        () => set(false),
                        "Joined waitlist",
                      )
                    }
                  >
                    Join waitlist
                  </button>
                )
              ) : review ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => pay(false)}
                >
                  {free
                    ? "Confirm free place"
                    : "Confirm & pay " + money(g.price)}
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={casual && g.classification === "Competitive"}
                  onClick={() => set(true)}
                >
                  {g.challenge ? "Review my place" : "Join match"}
                </button>
              ))}
            {b?.payment && (
              <button className="link" onClick={() => go("My matches", b.id)}>
                View receipt
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
