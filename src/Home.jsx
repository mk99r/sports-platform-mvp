import { MatchType } from "./MatchType";
import { Requests } from "./Interest";
import React, { useRef, useState, useEffect } from "react";
import {
  SlidersHorizontal,
  Share2,
  Link2,
  Crown,
  ChevronRight,
  ChevronLeft,
  Users,
  X,
  Check,
  MapPin,
} from "lucide-react";
import { SportIcon } from "./Hub";
import { availability, canJoin } from "./Play";
import { date, day, time, options } from "./domain";
import { Empty, Field } from "./ui";
import "./schedule.css";

const dayMs = 86400000;
export function fortnight(now) {
  const start = Date.parse(date(now) + "T00:00:00+04:00");
  return Array.from({ length: 14 }, (_, i) => start + i * dayMs);
}
function Toolbar({ db, filters, update }) {
  const modal = useRef();
  const [panel, setPanel] = useState("");
  const [copied, setCopied] = useState(false);
  const count = Object.values(filters).filter(Boolean).length;
  const url = location.origin + location.pathname;
  const show = (name) => {
    setPanel(name);
    modal.current.showModal();
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      show("Share app");
    }
  }
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: db.settings.brand, url });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    show("Share app");
  }
  return (
    <>
      <div className="quickTools">
        <button
          aria-label="Filter matches"
          onClick={() => show("Filter matches")}
        >
          <SlidersHorizontal />
          Filter{count > 0 && <b>{count}</b>}
        </button>
        <div className="socialTools">
          <button aria-label="Share app" title="Share app" onClick={share}>
            <Share2 />
          </button>
          <button
            aria-label="Copy app link"
            title="Copy app link"
            onClick={copy}
          >
            {copied ? <Check /> : <Link2 />}
          </button>
          {copied && <span role="status">Link copied</span>}
        </div>
        <button className="subscribe" onClick={() => show("Subscription")}>
          <Crown />
          Subscription
        </button>
      </div>
      <dialog
        ref={modal}
        className="toolSheet"
        aria-labelledby="sheetHeading"
        onClose={() => setPanel("")}
      >
        <div className="row">
          <h2 id="sheetHeading">{panel}</h2>
          <button aria-label="Close" onClick={() => modal.current.close()}>
            <X />
          </button>
        </div>
        {panel === "Subscription" && (
          <p>
            Coming soon. No subscription is required to browse or join matches.
          </p>
        )}
        {panel === "Share app" && (
          <>
            <p>Share {db.settings.brand} with friends.</p>
            <input
              aria-label="App link"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
            <p>
              {location.hostname === "127.0.0.1" ||
              location.hostname === "localhost"
                ? "This demo link only works on this device."
                : ""}
            </p>
            <button className="primary" onClick={copy}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </>
        )}
        {panel === "Filter matches" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update(Object.fromEntries(new FormData(e.currentTarget)));
              modal.current.close();
            }}
          >
            <Field
              optional
              name="venue"
              value={filters.venue}
              items={[["", "All venues"], ...options(db.venues)]}
            />

            <Field
              optional
              name="period"
              label="Kickoff · Dubai time"
              value={filters.period}
              items={[
                ["", "Any time"],
                ["morning", "Before noon"],
                ["afternoon", "Noon to 6 pm"],
                ["evening", "6 pm onwards"],
              ]}
            />
            <Field
              optional
              name="classification"
              label="Match type"
              value={filters.classification}
              items={[["", "All match types"], "Friendly", "Competitive"]}
            />
            <Field
              optional
              name="places"
              label="Availability"
              value={filters.places}
              items={[
                ["", "All matches"],
                ["yes", "Open spots only"],
              ]}
            />
            <details>
              <summary>More filters</summary>
              <Field
                optional
                name="date"
                type="date"
                label="Date"
                value={filters.date}
              />
              <Field
                optional
                name="from"
                type="time"
                label="From"
                value={filters.from}
              />
              <Field
                optional
                name="until"
                type="time"
                label="Until"
                value={filters.until}
              />
              <Field
                optional
                name="format"
                label="Format"
                value={filters.format}
                items={[
                  ["", "Any format"],
                  ...new Set(
                    db.games
                      .filter((g) => g.published_individual && g.format)
                      .map((g) => g.format),
                  ),
                ]}
              />
              <Field
                optional
                name="location"
                label="Location"
                value={filters.location}
                items={[
                  ["", "All locations"],
                  ...new Set(db.venues.map((v) => v.location)),
                ]}
              />
            </details>
            <div className="sheetActions">
              <button
                type="button"
                onClick={() => {
                  update({});
                  modal.current.close();
                }}
              >
                Clear
              </button>
              <button className="primary">Apply filters</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
function Calendar({ days, selected, onSelect }) {
  const track = useRef();
  function move(direction) {
    track.current.scrollBy({
      left: direction * track.current.clientWidth * 0.8,
      behavior: "smooth",
    });
  }
  useEffect(() => {
    const el = track.current.querySelector("[aria-pressed=true]");
    if (el)
      track.current.scrollLeft =
        el.offsetLeft - (track.current.clientWidth - el.offsetWidth) / 2;
  }, [selected]);
  return (
    <div className="calendarBar">
      <button
        className="nudge"
        aria-label="Earlier dates"
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </button>
      <div
        className="calendarTrack"
        role="group"
        aria-label="Choose date in Dubai"
        ref={track}
      >
        {days.map((stamp, i) => {
          const key = date(stamp),
            label = day(stamp);
          return (
            <button
              key={key}
              aria-label={label}
              aria-pressed={selected === key}
              onClick={() => onSelect(key)}
            >
              <span>
                {key === date(Date.now()) ? "Today" : label.slice(0, 3)}
              </span>
              <b>{label.slice(4)}</b>
            </button>
          );
        })}
      </div>
      <button
        className="nudge"
        aria-label="Later dates"
        onClick={() => move(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
function venueLabel(game) {
  const location = game.location?.replace(
    /^Ras Al Khaimah(?:,\s*UAE)?$/i,
    "RAK",
  );
  return [game.club, location].filter(Boolean).join(" · ");
}
function Strip({ game: g, open, booking, showVenue, video }) {
  const status =
    booking?.status === "Confirmed"
      ? "Booked"
      : booking?.status === "Waiting"
        ? "Waitlisted"
        : availability(g);
  const remaining = g.capacity - g.count;
  return (
    <button className="matchStrip" onClick={() => open(g)}>
      <span className="start">
        <b>{time(g.starts)}</b>
        <small>{(Date.parse(g.ends) - Date.parse(g.starts)) / 60000} min</small>
      </span>
      <span className="matchInfo">
        <span className="matchTitle">
          <b>
            {g.sport} · {g.format}
          </b>
          <MatchType game={g} video={video} />
        </span>
        <small>
          {showVenue && (
            <>
              <MapPin />
              {venueLabel(g)} ·{" "}
            </>
          )}
          {g.pitch}
          {booking && availability(g) === "Full" && " · Full"}
        </small>
      </span>
      <span className="matchAttendance">
        Players
        <small>
          <Users />
          {g.count}/{g.capacity} joined
        </small>
      </span>
      <span className="spotStatus" data-state={status}>
        {availability(g) === "Finished"
          ? "Finished"
          : !booking && canJoin(g) && remaining > 0
            ? remaining + (remaining === 1 ? " spot open" : " spots open")
            : status}
      </span>
      <ChevronRight />
    </button>
  );
}
export function Home({ db, run, open, selection, setSelection }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const days = fortnight(now);
  const sports = [...db.sports].sort(
    (a, b) =>
      Number(b.id === db.me.identity.sport) -
      Number(a.id === db.me.identity.sport),
  );
  const sport =
    sports.find((s) => s.name === selection.sport)?.name ||
    sports[0]?.name ||
    "";
  const feed = useRef(null);
  const [selected, selectDay] = useState(() => date(now));
  const today = date(now);
  function jumpTo(key) {
    const target = feed.current.querySelector('[data-day="' + key + '"]');
    if (!target) return;
    const height = feed.current.querySelector(".calendarBar").offsetHeight;
    window.scrollTo({
      top: scrollY + target.getBoundingClientRect().top - height - 2,
      behavior: "instant",
    });
    selectDay(key);
  }
  useEffect(() => {
    const root = feed.current;
    const calendar = root.querySelector(".calendarBar");
    let frame = 0;
    function sync() {
      frame = 0;
      // Activate the new day as its heading reaches the sticky calendar.
      const line = calendar.getBoundingClientRect().bottom + 24;
      let active = today;
      for (const group of root.querySelectorAll("[data-day]")) {
        if (group.getBoundingClientRect().top > line) break;
        active = group.dataset.day;
      }
      selectDay(active);
    }
    const request = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    request();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    const observer = new ResizeObserver(request);
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [today, sport, selection.filters]);
  const filters = selection.filters || {};
  const set = (patch) => setSelection((prev) => ({ ...prev, ...patch }));
  if (filters.date)
    days.splice(0, days.length, Date.parse(filters.date + "T00:00:00+04:00"));
  const groups = new Map(days.map((t) => [date(t), []]));
  const bookings = new Map(
    db.bookings.filter((b) => b.status !== "Cancelled").map((b) => [b.game, b]),
  );
  let total = 0;
  for (const g of db.games) {
    if (!g.published_individual) continue;
    const start = Date.parse(g.starts);
    if (
      !groups.has(date(start)) ||
      (filters.from && time(start) < filters.from) ||
      (filters.until && time(start) > filters.until) ||
      (filters.location && filters.location !== g.location) ||
      (filters.classification && filters.classification !== g.classification) ||
      (filters.format && filters.format !== g.format) ||
      !g.available
    )
      continue;
    const key = date(start),
      hour = Number(time(start).slice(0, 2));
    if (
      (sport && sport !== g.sport) ||
      (filters.venue && filters.venue !== g.venue)
    )
      continue;
    if (
      filters.places &&
      (!canJoin(g) ||
        g.count >= g.capacity ||
        bookings.get(g.id)?.status === "Confirmed")
    )
      continue;
    if (
      filters.period &&
      filters.period !==
        (hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening")
    )
      continue;
    groups.get(key).push(g);
    total++;
  }
  return (
    <div ref={feed} className="matchFeed">
      <Toolbar
        db={db}
        filters={filters}
        update={(filters) => set({ filters })}
      />
      <div className="sportStrip" role="group" aria-label="Choose sport">
        {sports.map((s) => (
          <button
            key={s.id}
            aria-pressed={sport === s.name}
            onClick={() =>
              set({
                sport: s.name,
                filters: {
                  ...filters,
                  format: sport === s.name ? filters.format : "",
                },
              })
            }
          >
            <SportIcon name={s.name} />
            {s.name}
          </button>
        ))}
      </div>
      <Calendar
        days={days}
        selected={filters.date || selected}
        onSelect={jumpTo}
      />
      <div className="feedTitle">
        <h1>Upcoming matches</h1>
        <small aria-live="polite">
          {total} {total === 1 ? "match" : "matches"} · GST
        </small>
      </div>
      {sport === db.me.identity.name ? (
        <Requests
          key={sport}
          db={db}
          run={run}
          open={open}
          venue={filters.venue}
          selected={filters.date || selected}
        />
      ) : (
        <small>
          Browsing {sport} · Time requests are available in your active sport,{" "}
          {db.me.identity.name}.
        </small>
      )}
      {days.map((t) => {
        const rows = groups.get(date(t));
        if (!total) return null;
        const sharedVenue =
          rows.length > 0 && rows.every((g) => g.venue === rows[0].venue);
        return (
          <div className="dayGroup" data-day={date(t)} key={t}>
            <h2>
              {date(t) === today
                ? "Today · "
                : date(t) === date(now + dayMs)
                  ? "Tomorrow · "
                  : ""}
              {day(t)}
            </h2>
            {sharedVenue && (
              <div className="dayVenue">
                <MapPin aria-hidden="true" />
                {venueLabel(rows[0])}
              </div>
            )}
            {!rows.length && <p>No matches for this day.</p>}{" "}
            {rows
              .sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts))
              .map((g) => (
                <Strip
                  key={g.id}
                  game={g}
                  video={db.videos.find((v) => v.game === g.id)}
                  showVenue={!sharedVenue}
                  open={open}
                  booking={bookings.get(g.id)}
                />
              ))}
          </div>
        );
      })}
      {!total && (
        <Empty>
          No matches for this selection.
          <br />
          <button className="link" onClick={() => setSelection({ sport })}>
            Clear filters
          </button>
        </Empty>
      )}
    </div>
  );
}
