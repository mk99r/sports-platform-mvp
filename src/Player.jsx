import React, { useState, useEffect, useRef } from "react";
import {
  Menu,
  X,
  UserRound,
  UsersRound,
  Swords,
  Activity,
  History,
  ArrowLeftRight,
  Pencil,
  ChevronRight,
  CalendarCheck,
  Trophy,
  CalendarDays,
  ChartNoAxesColumn,
  Bell,
  LogOut,
  MapPin,
} from "lucide-react";
import { TeamInbox } from "./TeamTools";
import { Challenges } from "./Challenges";
import { Home } from "./Home";
import { Venues } from "./Hub";
import { Logo } from "./ui";
import { Rankings } from "./Rankings";
import { Competitions } from "./Competitions";
import { Teams } from "./Teams";
import { Profile } from "./Profile";
import { GameRow } from "./Play";
import { Detail, Matches } from "./Bookings";
import { Inbox } from "./Inbox";
import "./playerMenu.css";
const shortcuts = [
  ["My profile", UserRound, "Profile"],
  ["Notifications", Bell, "Notifications"],
  ["Switch sport", ArrowLeftRight, "Profile", ".sportSwitcher"],
  ["Bookings & receipts", CalendarDays, "My matches"],
  ["Venues", MapPin, "Venues"],
  ["Performance", Activity, "Profile", ".analysisBox"],
  ["Match history", History, "Profile", ".pastGames"],
  ["Edit profile", Pencil, "Profile", ".editProfile"],
];
const tabs = {
  Play: CalendarCheck,
  Teams: UsersRound,
  Challenges: Swords,
  Tournaments: Trophy,
  Rankings: ChartNoAxesColumn,
};
const screens = [
  ...Object.keys(tabs),
  "Venues",
  "My matches",
  "Notifications",
  "Details",
  "Profile",
];
function route() {
  const [view, id] = location.hash
    .slice(1)
    .replace(/^Home(?=\/|$)/, "Play")
    .replace(/^Competitions(?=\/|$)/, "Tournaments")
    .split("/");
  return {
    view: screens.includes(view?.replace("%20", " "))
      ? view.replace("%20", " ")
      : "Play",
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
  useEffect(() => {
    setSelection({});
  }, [me.identity.id]);

  const drawer = useRef();
  const heading = useRef();
  function visit(view, selector) {
    drawer.current.close();
    go(view);
    run("state");
    if (selector)
      requestAnimationFrame(() => {
        const section = heading.current?.querySelector(selector);
        if (!section) return;
        if (section.tagName === "DETAILS") section.open = true;
        const target = section.querySelector("summary,h2") || section;
        if (target.tagName !== "SUMMARY") target.tabIndex = -1;
        target.focus({ preventScroll: true });
        section.scrollIntoView({ block: "start" });
      });
  }
  const upcoming = games.filter(
    (g) =>
      !["Completed", "Cancelled"].includes(g.status) &&
      Date.parse(g.ends) > Date.now() &&
      bookings.some((b) => b.game === g.id && b.status === "Confirmed"),
  );
  function go(view, id = "", f) {
    if (f) setSelection({ filters: f });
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
      drawer.current?.close();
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
    const timer = setInterval(
      refresh,
      view === "Notifications" ||
        view === "Challenges" ||
        view === "Teams" ||
        view === "Play" ||
        view === "Details"
        ? 10000
        : 60000,
    );
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh, view]);
  const unread = counts.reduce((sum, c) => sum + c.total, 0);
  const challengeCount =
    db.challenges.filter(
      (c) =>
        !c.fixture &&
        ((c.status === "Proposed" &&
          me.teams.some(
            (t) =>
              (t.role === "Captain" || t.can_challenge) && t.id === c.guest,
          )) ||
          (c.status === "Open" &&
            Date.parse(c.starts) > Date.now() &&
            c.lineup.some((l) => l.self && !l.confirmed))),
    ).length + db.searches.filter((o) => o.managed && o.requests.length).length;
  const teamCount = me.community.requests.filter(
    (r) =>
      r.status === "Pending" &&
      ((r.mine && r.kind === "Invite") ||
        (!r.mine && r.kind === "Application")),
  ).length;
  const routeParent =
    Object.keys(tabs).find((tab) => history.state?.from === "#" + tab) ||
    "Play";
  const open = (game) => go("Details", game.id);
  const props = { db, go, open, run, busy, upcoming };
  return (
    <div className="athlete" aria-busy={busy}>
      <header className="mast">
        <button
          className="menuTrigger"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-controls="playerMenu"
          onClick={() => drawer.current.showModal()}
        >
          <Menu />
        </button>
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
          onClick={() => {
            go("Profile");
            run("state");
          }}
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
      <dialog
        ref={drawer}
        id="playerMenu"
        aria-label="Player menu"
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current.close();
        }}
      >
        <div className="drawerBody">
          <div className="drawerTitle">
            <strong>Menu</strong>
            <button
              aria-label="Close menu"
              onClick={() => drawer.current.close()}
            >
              <X />
            </button>
          </div>
          <div className="drawerIdentity">
            {me.name}
            <small>
              {me.identity.name} · {me.progress.tier}
            </small>
          </div>
          {shortcuts.map(([label, Icon, page, selector]) => {
            const count = page === "Notifications" ? unread : 0;
            return (
              <button
                className="drawerLink"
                key={label}
                onClick={() => visit(page, selector)}
              >
                <Icon />
                {label}
                {count > 0 && <small>{count}</small>}
                <ChevronRight />
              </button>
            );
          })}
          <button
            className="drawerLink drawerExit"
            onClick={() => {
              drawer.current.close();
              history.replaceState({}, "", location.pathname);
              sign("logout");
            }}
          >
            <LogOut />
            Sign out
          </button>
        </div>
      </dialog>
      <nav aria-label="Player">
        {Object.entries(tabs).map(([tab, Icon]) => (
          <button
            key={tab}
            aria-current={
              (view === "Details" ? routeParent : view) === tab
                ? "page"
                : undefined
            }
            onClick={() => {
              go(tab);
              if (tab === "Teams") refresh();
              else run("state");
            }}
          >
            <Icon />
            {tab}
          </button>
        ))}
      </nav>
      <main ref={heading} tabIndex={-1}>
        {view === "Play" ? (
          <Home
            key={me.identity.id}
            {...props}
            selection={selection}
            setSelection={setSelection}
          />
        ) : (
          <>
            {view !== "Details" && view !== "Profile" && <h1>{view}</h1>}
            {view === "Challenges" && (
              <div className="personal challengePage" key={me.identity.id}>
                <div className="profileActivity">
                  <Challenges {...props} />
                </div>
              </div>
            )}
            {view === "Tournaments" && (
              <Competitions key={me.identity.id} {...props} />
            )}
            {view === "Rankings" && (
              <Rankings key={me.identity.id} {...props} refresh={refresh} />
            )}
            {view === "Teams" && (
              <Teams key={me.identity.id} {...props} refresh={refresh} />
            )}
            {view === "Venues" && <Venues db={db} go={go} />}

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
                  {teamCount > 0 && (
                    <button onClick={() => go("Teams")}>
                      Manage {me.identity.name} teams ({teamCount})
                    </button>
                  )}
                  {challengeCount > 0 && (
                    <button onClick={() => go("Challenges")}>
                      Review {me.identity.name} challenges ({challengeCount})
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
