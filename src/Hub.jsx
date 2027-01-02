import React, { useState } from "react";
import { ArrowRight, ChevronRight, Shield, Star } from "lucide-react";
import { Logo, Empty } from "./ui";

import { canJoin } from "./Play";

export function SportIcon({ name }) {
  const shapes = {
    Football: (
      <>
        <circle cx="20" cy="20" r="17" />
        <path d="m20 12 8 6-3 9H15l-3-9zM20 12V6l-5-2m5 2 5-2M12 18l-6-2-2 5m2-5 1-6m21 8 6-2 2 5m-2-5-1-6M15 27l-4 5 5 4m-5-4-5-3m19-2 4 5-5 4m5-4 5-3" />
      </>
    ),
    Cricket: (
      <g transform="rotate(42 20 20)">
        <path d="M14 14h11v20q0 3-3 3h-5q-3 0-3-3zM18 14V2h3v12M15 15l4 5 5-5" />
        <circle cx="32" cy="19" r="4" />
      </g>
    ),
    Basketball: (
      <>
        <circle cx="20" cy="20" r="17" />
        <path d="M20 3v34M3 20h34M8 8q13 12 0 24M32 8q-13 12 0 24" />
      </>
    ),
    Badminton: (
      <g transform="rotate(40 20 20)">
        <path d="M14 26 7 7q3-6 7-2 3-5 6 0 4-5 7 0 5-4 6 2l-7 19ZM14 26a6 6 0 1 0 12 0M14 5l4 20M26 5l-4 20M12 20h16" />
      </g>
    ),
    Tennis: (
      <>
        <circle cx="20" cy="20" r="17" />
        <path d="M4 14Q22 20 26 4M14 36Q18 20 36 26" />
      </>
    ),
    Skating: (
      <path d="M6 4h13v11l13 5q5 2 4 7H5zM8 33h1m9 0h1m9 0h1" strokeWidth="4" />
    ),
  };
  return shapes[name] ? (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  ) : (
    <Star />
  );
}
export function Dots({ items, index, set }) {
  return (
    <div className="dots">
      {items.map(([label], i) => (
        <button
          key={i}
          aria-label={"Show " + label}
          aria-pressed={i === index}
          onClick={() => set(i)}
        >
          <span />
        </button>
      ))}
    </div>
  );
}
export function Welcome({
  sports,
  settings,
  onStart,
  onSignIn,
  unavailable,
  onRetry,
}) {
  const [index, set] = useState(0);
  const slides = [
    ["Every game", "counts.", "Play. Compete. Connect."],
    ["Find your", "game.", "Choose your sport and join a match."],
    ["Team", "up.", "Join a team or challenge another squad."],
  ];
  const [title, accent, subtitle] = slides[index];
  return (
    <main className="welcome intro" data-slide={index}>
      <div className="introHead">
        <Logo {...settings} />
        {!unavailable && <button onClick={onSignIn}>Skip</button>}
      </div>
      <div className="introBody">
        <h1>
          {title}
          <br />
          <em>{accent}</em>
        </h1>
        <p>{subtitle}</p>
        <div className="sportStrip">
          {sports.map(({ name }) => (
            <span key={name}>
              <SportIcon name={name} />
              {name}
            </span>
          ))}
        </div>
        {unavailable ? (
          <>
            <div role="alert">{unavailable}</div>
            <button className="outline" onClick={onRetry}>
              Retry
            </button>
          </>
        ) : (
          <>
            <button className="primary" onClick={onStart}>
              Get Started <ArrowRight />
            </button>
            <button className="outline" onClick={onSignIn}>
              Sign In
            </button>
          </>
        )}
        <Dots items={slides} index={index} set={set} />
      </div>
    </main>
  );
}
export function Venues({ db, go }) {
  return db.venues.length ? (
    db.venues.map((v) => (
      <button
        key={v.id}
        className="venueCard"
        onClick={() => go("Play", "", { venue: v.id })}
      >
        <Shield />
        <span>
          <b>{v.name}</b>
          <small>{v.location}</small>
          <small>
            {
              db.games.filter(
                (g) => g.published_individual && g.venue === v.id && canJoin(g),
              ).length
            }{" "}
            upcoming games
          </small>
        </span>
        <ChevronRight />
      </button>
    ))
  ) : (
    <Empty>No active venues yet.</Empty>
  );
}
