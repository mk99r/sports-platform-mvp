import React, { useState } from "react";
import {
  ArrowRight,
  MapPin,
  ChevronRight,
  Trophy,
  CalendarDays,
  Users,
  Shield,
  Star,
} from "lucide-react";
import { Logo, Empty } from "./ui";
import { date, time, day, money } from "./domain";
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
export function Welcome({ settings, onStart, onSignIn }) {
  const [index, set] = useState(0);
  const slides = [
    ["Every game", "counts.", "Play. Compete. Connect."],
    ["Find your", "game.", "Choose your sport and join a match."],
    ["Make it", "yours.", "Build your profile and track results."],
  ];
  const [title, accent, subtitle] = slides[index];
  return (
    <main className="welcome intro" data-slide={index}>
      <div className="introHead">
        <Logo {...settings} />
        <button onClick={onSignIn}>Skip</button>
      </div>
      <div className="introBody">
        <h1>
          {title}
          <br />
          <em>{accent}</em>
        </h1>
        <p>{subtitle}</p>
        <div className="sportStrip">
          {["Football", "Cricket", "Basketball", "Badminton", "Skating"].map(
            (name) => (
              <span key={name}>
                <SportIcon name={name} />
                {name}
              </span>
            ),
          )}
        </div>
        <button className="primary" onClick={onStart}>
          Get Started <ArrowRight />
        </button>
        <button className="outline" onClick={onSignIn}>
          Sign In
        </button>
        <Dots items={slides} index={index} set={set} />
      </div>
    </main>
  );
}
function Heading({ children, onClick }) {
  return (
    <div className="hubHeading">
      <h2>{children}</h2>
      <button onClick={onClick} aria-label={"See all " + children}>
        See all <ArrowRight />
      </button>
    </div>
  );
}
function Feature({ go }) {
  const [index, set] = useState(0);
  const slides = [
    [
      "Every game",
      "counts.",
      "Play. Compete. Connect.",
      "Explore matches",
      "Play",
    ],
    ["Find your", "venue.", "Choose where to play.", "Browse venues", "Venues"],
    [
      "Your game,",
      "your story.",
      "See your results.",
      "View profile",
      "Profile",
    ],
  ];
  const [title, accent, sub, action, target] = slides[index];
  return (
    <div className="feature" data-slide={index}>
      <h1>
        {title}
        <br />
        <em>{accent}</em>
      </h1>
      <p>{sub}</p>
      <button className="primary" onClick={() => go(target, "", {})}>
        {action}
        <ArrowRight />
      </button>
      <Dots items={slides} index={index} set={set} />
    </div>
  );
}
function Fixture({ game: g, open, booked }) {
  const left = g.capacity - g.count;
  return (
    <button className="fixtureCard" onClick={() => open(g)}>
      <span className="sportTitle">
        <SportIcon name={g.sport} />
        {g.sport} · {g.format}
      </span>
      <span>
        <CalendarDays />
        <b>{date(g.starts) === date(Date.now()) ? "Today" : day(g.starts)}</b>
        {time(g.starts)} GST
      </span>
      <span>
        <Users />
        <b>{booked ? "Confirmed" : left ? left + " spots left" : "Waitlist"}</b>
        {g.count}/{g.capacity} joined
      </span>
      <span>
        <MapPin />
        <b>{g.club}</b>
        {g.pitch}
      </span>
    </button>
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
            {db.games.filter((g) => g.venue === v.id && canJoin(g)).length}{" "}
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
export function Home({ db, go, open, upcoming }) {
  const { sports, games, me, stats, bookings } = db;
  const [sport, choose] = useState(
    sports.find((s) => me.sports?.includes(s.name))?.name || sports[0]?.name,
  );
  const available = games.filter(
    (g) =>
      g.sport === sport &&
      canJoin(g) &&
      !bookings.some((b) => b.game === g.id && b.status !== "Cancelled"),
  );
  const g =
    upcoming.find((x) => x.sport === sport) || available[0] || upcoming[0];
  const booked = upcoming.includes(g);
  const browse = () => go("Play", "", { sport });
  const more = available.filter((x) => x !== g && x.count < x.capacity);
  return (
    <div className="hub">
      <Feature go={go} />
      <div className="hubGrid">
        <div>
          <Heading onClick={() => (booked ? go("My matches") : browse())}>
            Upcoming Matches
          </Heading>
          {g ? (
            <Fixture game={g} open={open} booked={booked} />
          ) : (
            <Empty>No upcoming matches. Try a different sport.</Empty>
          )}
          <div className="sportStrip">
            {sports.map((s) => (
              <button
                key={s.id}
                aria-pressed={sport === s.name}
                onClick={() => choose(s.name)}
              >
                <SportIcon name={s.name} />
                {s.name}
              </button>
            ))}
            <button onClick={() => go("Play", "", {})}>
              <Star />
              All sports
            </button>
          </div>
        </div>
        <div>
          <Heading onClick={() => go("Profile")}>Your Record</Heading>
          <button className="recordCard" onClick={() => go("Profile")}>
            <Trophy />
            <span>
              <b>{me.name}</b>
              <small>
                {stats.length} played ·{" "}
                {stats.filter((s) => s.outcome === "Win").length} wins
              </small>
            </span>
            <strong>
              Profile <ArrowRight />
            </strong>
          </button>
          <button className="sunsetCard" onClick={browse}>
            <span>
              Find your next
              <br /> game
            </span>
            <strong>
              Discover <ArrowRight />
            </strong>
          </button>
        </div>
        <div className="otherGames">
          <Heading onClick={browse}>Open Games</Heading>
          {more.length ? (
            more.slice(0, 2).map((x) => (
              <button key={x.id} className="openCard" onClick={() => open(x)}>
                <SportIcon name={x.sport} />
                <span>
                  <b>
                    {x.club} · {x.format}
                  </b>
                  <small>
                    {day(x.starts)} · {time(x.starts)} · {x.skill}
                  </small>
                </span>
                <strong>{money(x.price)}</strong>
                <ChevronRight />
              </button>
            ))
          ) : (
            <Empty>No other open games in this sport.</Empty>
          )}
        </div>
        <div>
          <Heading onClick={() => go("Venues")}>Venues</Heading>
          <Venues db={{ ...db, venues: db.venues.slice(0, 2) }} go={go} />
        </div>
      </div>
    </div>
  );
}
