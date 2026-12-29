import React, { useState, useEffect, useRef } from "react";
import {
  House,
  Compass,
  Ticket,
  UserRound,
  Bell,
  LogOut,
  ArrowRight,
  MapPin,
  ChevronRight,
} from "lucide-react";
import { Logo, Empty } from "./ui";
import { Profile } from "./Profile";
import { Play, GameRow, canJoin } from "./Play";
import { Detail, Matches } from "./Bookings";
import { day, time, money } from "./domain";
const tabs = {
  Home: House,
  Play: Compass,
  "My matches": Ticket,
  Profile: UserRound,
};
const screens = [...Object.keys(tabs), "Notifications", "Details"];
function route() {
  const [view, id] = location.hash.slice(1).split("/");
  return {
    view: screens.includes(view?.replace("%20", " "))
      ? view.replace("%20", " ")
      : "Home",
    id,
  };
}
function Home({ db, open, go, upcoming }) {
  const { me, games, bookings, notes, venues } = db;
  const candidates = games.filter(
    (g) =>
      canJoin(g) &&
      g.count < g.capacity &&
      !bookings.some((b) => b.game === g.id && b.status !== "Cancelled"),
  );
  const preferences = me.sports
    .toLowerCase()
    .split(",")
    .map((s) => s.trim());
  const preferred = (g) => preferences.includes(g.sport.toLowerCase());
  const focus = upcoming[0] || candidates.find(preferred) || candidates[0];
  const suggested = candidates
    .filter((g) => g !== focus)
    .sort((a, b) => Number(preferred(b)) - Number(preferred(a)));
  return (
    <>
      <div className="greeting">
        <span className="kicker">
          <MapPin /> Ras Al Khaimah · GST
        </span>
        <h1>Hi, {me.name.split(" ")[0]}</h1>
      </div>
      <div className="spotlight" data-sport={focus?.sport}>
        <span className="kicker">
          {upcoming.length
            ? "Your next match"
            : focus
              ? "Featured game"
              : "Match finder"}
        </span>
        <h2>{focus ? focus.sport + " · " + focus.format : "Find your game"}</h2>
        {focus ? (
          <>
            <strong>
              {day(focus.starts)} · {time(focus.starts)}
            </strong>
            <p>
              {focus.club} · {focus.pitch}
            </p>
            <small>
              {upcoming.length
                ? "Booking confirmed"
                : focus.capacity -
                  focus.count +
                  " spots left · " +
                  money(focus.price) +
                  " / player"}
            </small>
          </>
        ) : (
          <p>Check the schedule for new openings.</p>
        )}
        <div className="actions">
          {focus && (
            <button className="primary" onClick={() => open(focus)}>
              {upcoming.length ? "View booking" : "View match"} <ArrowRight />
            </button>
          )}
          <button onClick={() => go("Play")}>Explore matches</button>
        </div>
      </div>
      <div className="columns">
        <div>
          <div className="row">
            <h2>Recommended</h2>
            <button className="link" onClick={() => go("Play")}>
              View all <ArrowRight />
            </button>
          </div>
          {suggested.length ? (
            suggested
              .slice(0, 4)
              .map((g) => <GameRow key={g.id} g={g} open={open} />)
          ) : (
            <Empty>No other available games right now.</Empty>
          )}
        </div>
        <div>
          <h2>Venues</h2>
          {venues.map((v) => (
            <button
              key={v.id}
              className="line"
              onClick={() => go("Play", "", { venue: v.id })}
            >
              <span>
                <b>{v.name}</b>
                <small>
                  {games.filter((g) => g.venue === v.id && canJoin(g)).length}{" "}
                  upcoming games
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          <h2>Activity</h2>
          {notes.length ? (
            <button className="line" onClick={() => go("Notifications")}>
              {notes[0].message}
              <ChevronRight />
            </button>
          ) : (
            <Empty>Your booking updates will appear here.</Empty>
          )}
        </div>
      </div>
    </>
  );
}
export function Player({ db, sign, run, busy, toast, M, setup }) {
  const { me, notes, settings, games, bookings } = db;
  const [{ view, id }, setRoute] = useState(() =>
    setup ? { view: "Profile" } : route(),
  );
  const [filters, F] = useState({});
  const heading = useRef();
  const upcoming = games.filter(
    (g) =>
      !["Completed", "Cancelled"].includes(g.status) &&
      Date.parse(g.ends) > Date.now() &&
      bookings.some((b) => b.game === g.id && b.status === "Confirmed"),
  );
  function go(view, id = "", f) {
    if (f) F(f);
    history.replaceState({ ...history.state, scroll: scrollY }, "");
    history.pushState(
      { from: location.hash },
      "",
      "#" + encodeURIComponent(view) + (id ? "/" + id : ""),
    );
    setRoute({ view, id });
    M("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (setup) history.replaceState({}, "", "#Profile");
    function pop() {
      M("");
      setRoute(route());
      requestAnimationFrame(() =>
        window.scrollTo(0, history.state?.scroll || 0),
      );
    }
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [view, id]);
  const open = (game) => go("Details", game.id);
  const props = { db, go, open, run, busy, upcoming };
  return (
    <div className="athlete" aria-busy={busy}>
      <header className="mast">
        <Logo {...settings} />
        <span className="demo">Test payments</span>
        <button
          aria-label="Notifications"
          onClick={() => {
            go("Notifications");
            run("state");
          }}
        >
          <Bell />
        </button>
        <button
          aria-label="Sign out"
          onClick={() => {
            history.replaceState({}, "", location.pathname);
            sign("logout");
          }}
        >
          <LogOut />
        </button>
      </header>
      <nav aria-label="Player">
        {Object.entries(tabs).map(([tab, Icon]) => (
          <button
            key={tab}
            aria-current={
              (view === "Details" ? "Play" : view) === tab ? "page" : undefined
            }
            onClick={() => {
              go(tab);
              run("state");
            }}
          >
            <Icon />
            {tab}
          </button>
        ))}
      </nav>
      <main ref={heading} tabIndex={-1}>
        {view === "Home" ? (
          <Home {...props} />
        ) : (
          <>
            {view !== "Details" && <h1>{view}</h1>}
            {view === "Play" && <Play {...props} filters={filters} F={F} />}
            {view === "Details" && (
              <Detail
                key={id}
                {...props}
                g={games.find((g) => g.id === id)}
                back={() =>
                  history.state?.from != null ? history.back() : go("Play")
                }
              />
            )}
            {view === "My matches" && <Matches {...props} receipt={id} />}
            {view === "Profile" && <Profile db={db} run={run} M={M} />}
            {view === "Notifications" && (
              <>
                {upcoming
                  .filter((g) => Date.parse(g.starts) < Date.now() + 86400000)
                  .map((g) => (
                    <GameRow key={g.id} g={g} open={open} label="Up next" />
                  ))}
                {notes.length ? (
                  notes.map((n) => (
                    <section key={n.id}>
                      <small>{day(n.created_at)}</small>
                      <p>{n.message}</p>
                    </section>
                  ))
                ) : (
                  <Empty>Your booking updates will appear here.</Empty>
                )}
              </>
            )}
          </>
        )}
      </main>
      {toast}
    </div>
  );
}
