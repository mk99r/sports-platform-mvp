import { MatchType } from "./MatchType";
import React from "react";
import { ChevronRight } from "lucide-react";
import { day, time, money } from "./domain";

export const canJoin = (g) =>
  g.available &&
  ["Open", "Confirmed"].includes(g.status) &&
  Date.parse(g.deadline) > Date.now();
export function availability(g) {
  if (g.status === "Cancelled") return g.status;
  if (g.status === "Completed" || Date.parse(g.ends) <= Date.now())
    return "Finished";
  if (g.status === "In progress") return "Live";
  if (g.count >= g.capacity) return "Full";
  return canJoin(g) ? "Open" : "Booking closed";
}
export function GameRow({ g, open, label, participation, video }) {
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
        <MatchType game={g} video={video} />
        <small>
          {g.competition
            ? g.competition
            : participation === "casual"
              ? "Casual friendly"
              : participation === "legacy"
                ? "Legacy friendly"
                : null}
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
