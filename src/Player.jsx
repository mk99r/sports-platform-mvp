import React, { useState, useEffect, useRef } from "react";
import {
  House,
  Search,
  CalendarDays,
  UserRound,
  Bell,
  LogOut,
  MapPin,
} from "lucide-react";
import { TeamInbox } from "./TeamTools";
import { Home } from "./Home";
import { Venues } from "./Hub";
import { Logo } from "./ui";
import { Rankings } from "./Rankings";
import { Competitions } from "./Competitions";
import { Profile } from "./Profile";
import { Play, GameRow } from "./Play";
import { Detail, Matches } from "./Bookings";
import { Inbox } from "./Inbox";
const tabs = {
  Home: House,
  Play: Search,
  "My matches": CalendarDays,
  Venues: MapPin,
  Profile: UserRound,
};
const screens = [
  ...Object.keys(tabs),
  "Notifications",
  "Details",
  "Competitions",
  "Rankings",
];
function route() {
  const [view, id] = location.hash.slice(1).split("/");
  return {
    view: screens.includes(view?.replace("%20", " "))
      ? view.replace("%20", " ")
      : "Home",
    id,
  };
}
export function Player({
  db,
  sign,
  run,
  busy,
  toast,
  M,
  setup,
  refresh,
  finishSetup,
}) {
  const { me, counts, settings, games, bookings } = db;
  const [{ view, id }, setRoute] = useState(() =>
    setup ? { view: "Profile" } : route(),
  );
  const [initialSetup] = useState(setup);
  const [selection, setSelection] = useState({});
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
    if (setup) {
      history.replaceState({}, "", "#Profile");
      finishSetup();
    }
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
  useEffect(() => {
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  const unread = counts.reduce((sum, c) => sum + c.total, 0);
  const pending =
    db.challenges.filter(
      (c) =>
        (c.status === "Proposed" &&
          me.teams.some((t) => t.role === "Captain" && t.id === c.guest)) ||
        (c.status === "Open" &&
          Date.parse(c.starts) > Date.now() &&
          c.lineup.some((l) => l.self && !l.confirmed)),
    ).length +
    me.community.requests.filter(
      (r) =>
        r.status === "Pending" &&
        ((r.mine && r.kind === "Invite") ||
          (!r.mine && r.kind === "Application")),
    ).length;
  const open = (game) => go("Details", game.id);
  const props = { db, go, open, run, busy, upcoming };
  return (
    <div className="athlete" aria-busy={busy}>
      <header className="mast">
        <Logo {...settings} />

        <button
          aria-label="Notifications"
          onClick={() => {
            go("Notifications");
            run("state");
          }}
        >
          <Bell fill="currentColor" />
          {unread > 0 && <sup>{unread > 99 ? "99+" : unread}</sup>}
        </button>
        <button
          aria-label="Open profile"
          onClick={() => go("Profile")}
          className="portrait"
        >
          {me.photo ? (
            <img src={me.photo} alt="" />
          ) : (
            me.name
              .split(" ")
              .map((t) => t[0])
              .join("")
              .slice(0, 2)
          )}
        </button>
        {view === "Profile" && (
          <button
            aria-label="Sign out"
            onClick={() => {
              history.replaceState({}, "", location.pathname);
              sign("logout");
            }}
          >
            <LogOut />
          </button>
        )}
      </header>
      <nav aria-label="Player">
        {Object.entries(tabs).map(([tab, Icon]) => (
          <button
            key={
              tab === "Play"
                ? "Discover"
                : tab === "My matches"
                  ? "Matches"
                  : tab
            }
            aria-current={
              (view === "Details" ? "Play" : view) === tab ? "page" : undefined
            }
            onClick={() => {
              go(tab);
              run("state");
            }}
          >
            <Icon />
            {tab === "Play"
              ? "Discover"
              : tab === "My matches"
                ? "Matches"
                : tab}
          </button>
        ))}
      </nav>
      <main ref={heading} tabIndex={-1}>
        {view === "Home" ? (
          <Home {...props} selection={selection} setSelection={setSelection} />
        ) : (
          <>
            {view !== "Details" && view !== "Profile" && (
              <h1>{view === "Play" ? "Discover" : view}</h1>
            )}
            {view === "Competitions" && <Competitions {...props} />}
            {view === "Rankings" && <Rankings {...props} refresh={refresh} />}
            {["Play", "Competitions"].includes(view) && (
              <button
                className="competitionLink"
                onClick={() => {
                  go("Rankings");
                  run("state");
                }}
              >
                Rankings & achievements
              </button>
            )}
            {["Play", "Notifications"].includes(view) && (
              <button
                className="competitionLink"
                onClick={() => {
                  go("Competitions");
                  run("state");
                }}
              >
                Competitions
              </button>
            )}
            {view === "Venues" && <Venues db={db} go={go} />}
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
            {view === "Profile" && (
              <Profile
                setup={initialSetup}
                db={db}
                run={run}
                M={M}
                open={open}
                go={go}
                refresh={refresh}
              />
            )}
            {view === "Notifications" && (
              <>
                <Inbox db={db} run={run} go={go}>
                  <TeamInbox db={db} run={run} />
                  {pending > 0 && (
                    <button onClick={() => go("Profile")}>
                      Manage {me.identity.name} teams & challenges
                    </button>
                  )}
                  {upcoming
                    .filter(
                      (g) =>
                        bookings.some(
                          (b) =>
                            b.game === g.id &&
                            b.identity_id === me.identity.id &&
                            b.status === "Confirmed",
                        ) &&
                        !me.identity.muted_topics.includes("Reminders") &&
                        Date.parse(g.starts) < Date.now() + 86400000,
                    )
                    .map((g) => (
                      <GameRow key={g.id} g={g} open={open} label="Up next" />
                    ))}
                </Inbox>
              </>
            )}
          </>
        )}
        <small className="simulation">Dubai time · Test payments only</small>
      </main>
      {toast}
    </div>
  );
}
