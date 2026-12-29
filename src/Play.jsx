import React from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { date, time, day, money, options } from "./domain";
import { Field, Empty } from "./ui";
export const canJoin = (g) =>
  g.available &&
  ["Open", "Confirmed"].includes(g.status) &&
  Date.parse(g.deadline) > Date.now();
export function availability(g) {
  if (["Completed", "Cancelled"].includes(g.status)) return g.status;
  if (g.status === "In progress") return "Live";
  if (!canJoin(g)) return "Closed";
  if (g.count >= g.capacity) return "Full";
  return g.count >= g.capacity * 0.7 ? "Almost full" : "Open";
}
export function GameRow({ g, open, label, participation }) {
  const left = g.capacity - g.count;
  return (
    <button className="game" onClick={() => open(g)}>
      <span className="when">
        <small>{day(g.starts)}</small>
        <strong>{time(g.starts)}</strong>
        <small>{(Date.parse(g.ends) - Date.parse(g.starts)) / 60000} min</small>
      </span>
      <span className="fixture">
        <b>
          {g.sport} · {g.format}
        </b>
        <small>
          {g.club} · {g.pitch}
        </small>
        <small>
          {g.competition
            ? g.competition
            : participation === "casual"
              ? "Casual friendly"
              : participation === "legacy"
                ? "Legacy friendly"
                : "Friendly"}
        </small>
        <span className="places">
          {Array.from({ length: Math.min(g.capacity, 20) }, (_, i) => (
            <i
              key={i}
              className={
                i < (g.count / g.capacity) * Math.min(g.capacity, 20)
                  ? "filled"
                  : ""
              }
            />
          ))}
        </span>
        <small>
          {g.count}/{g.capacity} joined · {left} left
        </small>
      </span>
      <span className="price">
        <small className="tag" data-state={label || availability(g)}>
          {label || availability(g)}
        </small>
        <b>{money(g.price)}</b>
        <small>per player</small>
      </span>
      <ChevronRight />
    </button>
  );
}
export function Play({ db, filters, F, open }) {
  const { games, sports, venues, bookings } = db;
  const selectedSport =
    filters.sport ||
    sports.find((s) => s.id === db.me.identity.sport)?.name ||
    sports[0]?.name;
  const future = games.filter(
    (g) =>
      !g.challenge &&
      g.sport === selectedSport &&
      g.available &&
      !["Cancelled", "Completed"].includes(g.status) &&
      Date.parse(g.ends) > Date.now(),
  );
  const update = (k, v) => F({ ...filters, [k]: v });
  const visible = future.filter((g) =>
    Object.entries(filters).every(
      ([k, v]) =>
        !v ||
        (k === "date"
          ? date(g.starts) === v
          : k === "from"
            ? time(g.starts) >= v
            : k === "until"
              ? time(g.starts) <= v
              : g[k] === v),
    ),
  );
  const field = (k, label, items, type) => (
    <Field
      optional
      key={k}
      name={k}
      label={label}
      type={type}
      items={items && [["", "Any"], ...items]}
      current={filters[k] || ""}
      onChange={(e) => update(k, e.target.value)}
    />
  );
  const dates = Array.from({ length: 5 }, (_, i) => Date.now() + i * 86400000);
  return (
    <>
      <div className="choices">
        {sports
          .map((s) => s.name)
          .map((s) => (
            <button
              key={s}
              aria-pressed={selectedSport === s}
              onClick={() => update("sport", s)}
            >
              {s}
            </button>
          ))}
      </div>
      <div className="dates">
        {dates.map((t, i) => (
          <button
            key={date(t)}
            aria-pressed={filters.date === date(t)}
            onClick={() =>
              update("date", filters.date === date(t) ? "" : date(t))
            }
          >
            {i ? day(t).slice(0, 3) : "Today"}
            <b>{day(t).slice(4)}</b>
          </button>
        ))}
      </div>
      <details className="filter">
        <summary>
          <SlidersHorizontal /> Filters · Dubai time
        </summary>
        <div className="fields">
          {field("date", "Date", null, "date")}
          {field("from", "From", null, "time")}
          {field("until", "Until", null, "time")}
          {field("venue", "Venue", options(venues))}
          {field("location", "Location", [
            ...new Set(venues.map((v) => v.location)),
          ])}
          {field("format", "Format", [...new Set(future.map((g) => g.format))])}
        </div>
      </details>
      <div className="row">
        <h2>
          {visible.length} {visible.length === 1 ? "game" : "games"}
        </h2>
        <button className="link" onClick={() => F({ sport: selectedSport })}>
          Clear filters
        </button>
      </div>
      {Object.entries(filters).some(([, v]) => v) && (
        <p>
          {Object.entries(filters)
            .filter(([, v]) => v)
            .map(([k, v]) =>
              k === "venue"
                ? venues.find((x) => x.id === v)?.name
                : ["from", "until"].includes(k)
                  ? k + " " + v
                  : v,
            )
            .join(" · ")}
        </p>
      )}
      {visible.length ? (
        visible.map((g) => (
          <GameRow
            key={g.id}
            g={g}
            open={open}
            label={
              bookings.find((b) => b.game === g.id && b.status !== "Cancelled")
                ?.status
            }
          />
        ))
      ) : (
        <Empty>
          No games match this selection. Clear filters to see the full schedule.
        </Empty>
      )}
    </>
  );
}
