import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Compass,
  Ticket,
  UserRound,
  Bell,
  LogOut,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Building2,
  Users,
  Wallet,
  LayoutGrid,
  Settings,
  Clock,
  ChevronLeft,
  Goal,
  Trophy,
  Check,
  X,
  Activity,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";
const levels = ["All levels", "Beginner", "Intermediate", "Advanced"];
const date = (x) =>
  new Date(+new Date(x) + 14400000).toISOString().slice(0, 10);
const time = (x) =>
  new Date(+new Date(x) + 14400000).toISOString().slice(11, 16);
const day = (x) =>
  new Date(x).toLocaleDateString("en-GB", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const money = (x) =>
  "AED " + Number(x).toLocaleString("en", { maximumFractionDigits: 2 });
const sum = (xs, k) => xs.reduce((s, x) => s + Number(x[k] || 0), 0);
const options = (xs) => xs.map((x) => [x.id, x.name]);
function Field({
  name,
  label = name,
  value = "",
  items,
  type = "text",
  optional = false,
  ...props
}) {
  return (
    <label>
      {label}
      {items ? (
        <select
          name={name}
          defaultValue={value}
          required={!optional}
          {...props}
        >
          {items.map((i) => {
            const [k, v] = Array.isArray(i) ? i : [i, i];
            return (
              <option key={k} value={k}>
                {v}
              </option>
            );
          })}
        </select>
      ) : (
        <input
          name={name}
          defaultValue={value}
          type={type}
          required={!optional}
          {...props}
        />
      )}
    </label>
  );
}
function Toggle({ name, label, value = true }) {
  return (
    <label className="toggle">
      <input type="checkbox" name={name} defaultChecked={value} />
      {label}
    </label>
  );
}
function Form({ children, on, label = "Save changes" }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        on(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {children}
      <button className="primary">
        {label} <ArrowRight />
      </button>
    </form>
  );
}
function Empty({ children = "Nothing here yet" }) {
  return <div className="empty">{children}</div>;
}
function Metrics({ values }) {
  return (
    <div className="metrics">
      {Object.entries(values).map(([label, value]) => (
        <section key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </section>
      ))}
    </div>
  );
}
function Logo({ brand }) {
  return (
    <b className="logo">
      <i /> {brand}
    </b>
  );
}
function Art() {
  return (
    <svg className="art" viewBox="0 0 500 290" aria-hidden="true">
      <defs>
        <pattern
          id="grass"
          width="80"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <rect width="40" height="50" fill="#fff" opacity=".07" />
        </pattern>
        <radialGradient id="ball" cx=".3" cy=".2" r=".8">
          <stop stopColor="#fff" />
          <stop offset=".65" stopColor="#eef5fa" />
          <stop offset="1" stopColor="#95acd0" />
        </radialGradient>
      </defs>
      <g
        transform="rotate(-28 300 140)"
        stroke="#ccff65"
        strokeWidth="3"
        fill="none"
      >
        <rect x="100" y="-50" width="480" height="360" fill="url(#grass)" />
        <path d="M340 -50V310M100 27H203V233H100M100 83H142V177H100" />
        <circle cx="340" cy="130" r="62" />
        <circle cx="340" cy="130" r="5" fill="#cdff57" />
      </g>
      <g transform="translate(306 130) rotate(17)">
        <circle cy="24" cx="9" r="102" fill="#001d41" opacity=".35" />
        <circle r="103" fill="url(#ball)" />
        <g fill="#101d32">
          <path d="M-38 -21L-2 -47L35 -19L20 24L-24 24Z M-103 0L-89 -38L-75 -15L-86 21L-98 27Z M75 -14L87 -39L103 -4L100 20L87 24Z M-31 -98Q0 -108 34 -97L17 -83L-16 -83Z M-70 75L-70 53L-36 63L-18 91L-29 99Z M64 77L72 49L35 64L16 95L28 99Z" />
        </g>
        <path
          d="M-78 -14L-23 -19M26 -18L82 -14M0 -41V-92M-20 21L-40 68M20 19L40 68M-85 19L-66 61M85 18L68 55M-90 -36L-29 -96M89 -34L25 -97M-24 93H26"
          fill="none"
          stroke="#132239"
          strokeWidth="4"
        />
      </g>
    </svg>
  );
}
const status = (g) =>
  g.kind !== "Match" || g.status !== "Open"
    ? g.status
    : Date.parse(g.deadline) <= Date.now()
      ? g.count < g.minimum
        ? "Needs review"
        : "Closed"
      : g.count >= g.capacity
        ? "Full"
        : g.count >= g.capacity * 0.7
          ? "Almost full"
          : "Open";
function Card({ g, open }) {
  return (
    <button className="card" onClick={() => open(g)}>
      <div className="row">
        <b className="sport">
          <span>
            {{
              Football: "⚽",
              Basketball: "🏀",
              Cricket: "🏏",
              Badminton: "🏸",
            }[g.sport] || "★"}
          </span>
          {g.sport} · {g.format}
        </b>
        <small className={"badge " + (status(g) === "Open" ? "green" : "")}>
          {status(g)}
        </small>
      </div>
      <h3>
        {day(g.starts)} <em>·</em> {time(g.starts)}
      </h3>
      <p>
        <MapPin />
        {g.club} · {g.pitch}
      </p>
      <p>
        <Clock />
        {(Date.parse(g.ends) - Date.parse(g.starts)) / 60000} min · {g.skill}
      </p>
      <div className="row">
        <small>
          {g.count}/{g.capacity} joined
        </small>
        <b>{g.capacity - g.count} spots left</b>
      </div>
      <progress max={g.capacity} value={g.count} />
      <div className="row">
        <strong>
          {money(g.price)} <small>/ player</small>
        </strong>
        <ArrowUpRight />
      </div>
    </button>
  );
}
function App() {
  const [db, set] = useState(),
    [page, P] = useState(""),
    [selected, S] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [filters, F] = useState({}),
    [edit, E] = useState(null),
    [auth, A] = useState("Sign in"),
    [review, R] = useState(false),
    [photo, H] = useState("");
  const go = (p, id = "", f = {}) => {
    P(p);
    S(id);
    F(f);
    E(null);
    R(false);
    M("");
    window.scrollTo(0, 0);
  };
  async function api(action, data) {
    const res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, action }),
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.error);
    return json;
  }
  async function run(action, data = {}, after, notice = "") {
    if (busy) return;
    B(true);
    M("");
    try {
      const result = action === "state" ? {} : await api(action, data);
      const state = await api("state");
      set(state);
      if (result.failed) {
        M("Test payment failed. No spot reserved.");
        return;
      }
      if (after) after(result, state);
      M(notice);
    } catch (e) {
      M(e.message);
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    run("state");
  }, []);
  const toast = msg && (
    <button className="toast" role="alert" onClick={() => M("")}>
      {msg} <X />
    </button>
  );
  if (!db)
    return (
      <main>
        {msg || "Loading…"}
        {msg && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  const {
    me,
    settings,
    local,
    venues,
    sports,
    facilities,
    users,
    games,
    bookings,
    stats,
    results,
    notes,
    videos,
    roster,
  } = db;
  const sign = (action, data) =>
    run(action, data, () => {
      A("Sign in");
      go(action === "register" ? "Profile" : "");
      H("");
    });
  if (!me)
    return (
      <div className="login">
        <div className="poster">
          <Logo {...settings} />
          <Art />
          <div>
            <small>RAS AL KHAIMAH &nbsp; / &nbsp; UAE</small>
            <h1>
              YOUR GAME.
              <br />
              YOUR <i>SPOT.</i>
            </h1>
            Join a match, even without a team.
          </div>
        </div>
        <section>
          <h2>{auth}</h2>
          <Form
            key={auth}
            label={busy ? "Working…" : auth}
            on={(d) =>
              auth === "Get reset code"
                ? run(
                    "forgot",
                    d,
                    () => A("Reset password"),
                    "Check the local server console for your code",
                  )
                : auth === "Reset password"
                  ? run("reset", d, () => A("Sign in"), "Password updated")
                  : sign(auth === "Sign in" ? "login" : "register", d)
            }
          >
            {auth === "Create account" && <Field name="name" />}
            <Field name="email" type="email" />
            {auth === "Reset password" && <Field name="code" />}
            {auth !== "Get reset code" && (
              <Field name="password" type="password" minLength={8} />
            )}
          </Form>
          <div className="row">
            <button
              onClick={() =>
                A(auth === "Sign in" ? "Create account" : "Sign in")
              }
            >
              {auth === "Sign in" ? "Create account" : "Sign in"}
            </button>
            {auth === "Sign in" && (
              <button onClick={() => A("Get reset code")}>
                Forgot password?
              </button>
            )}
          </div>
          {local && (
            <>
              <hr />
              <small>LOCAL DEMO · TEST PAYMENTS</small>
              <div className="chips">
                {["player", "manager", "staff", "admin"].map((role) => (
                  <button
                    key={role}
                    onClick={() =>
                      sign("login", {
                        email: role + "@playra.test",
                        password: "KickDemo!26",
                      })
                    }
                  >
                    {role}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
        {toast}
      </div>
    );
  const admin = me.role === "admin",
    player = me.role === "player",
    manager = me.role === "manager",
    owner = admin || manager;
  const nav = player
    ? {
        Home: House,
        Discover: Compass,
        "My matches": Ticket,
        Profile: UserRound,
      }
    : owner
      ? {
          Overview: LayoutGrid,
          Schedule: CalendarDays,
          Facilities: Building2,
          Matches: Trophy,
          ...(admin
            ? { Venues: MapPin, Users: Users, Settings: Settings }
            : { Staff: Users }),
          Finance: Wallet,
        }
      : { Assignments: CalendarDays };
  const view = page || Object.keys(nav)[0];
  const game = (id) => games.find((x) => x.id === id),
    g = game(selected),
    my = (id) =>
      bookings.find((b) => b.game === id && b.status !== "Cancelled"),
    today = date(Date.now());
  const future = games.filter(
    (x) =>
      !["Completed", "Cancelled"].includes(x.status) &&
      Date.parse(x.ends) > Date.now(),
  );
  const upcoming = future.filter((x) => my(x.id)),
    available = future.filter(
      (x) => x.available && Date.parse(x.deadline) > Date.now() && !my(x.id),
    );
  const open = (x) => go("Details", x.id);
  const cards = (xs) =>
    xs.length ? (
      <div className="grid">
        {xs.map((x) => (
          <Card key={x.id} g={x} open={open} />
        ))}
      </div>
    ) : (
      <Empty>No matches found</Empty>
    );
  const filter = (k, label, items, type = "text") => (
    <Field
      key={k + (items || type === "date" ? filters[k] || "" : "")}
      name={k}
      label={label}
      value={filters[k]}
      optional
      items={items && [["", "Any " + label.toLowerCase()], ...items]}
      type={type}
      onChange={(e) => F({ ...filters, [k]: e.target.value })}
    />
  );
  const sportsBar = (
    <div className="chips">
      {["", ...sports.map((s) => s.name)].map((s) => (
        <button
          className={(filters.sport || "") === s ? "active" : ""}
          key={s}
          onClick={() => F({ ...filters, sport: s })}
        >
          {s || "All sports"}
        </button>
      ))}
    </div>
  );
  const matchFilter = (x) =>
    Object.entries(filters).every(
      ([k, v]) =>
        !v ||
        (k === "date"
          ? date(x.starts) === v
          : k === "search"
            ? [x.format, x.club, x.pitch, x.sport, x.status]
                .join(" ")
                .toLowerCase()
                .includes(v.toLowerCase())
            : x[k] === v),
    );
  const controls = (
    <div className="controls">
      {filter("date", "Date", null, "date")}
      {filter("venue", "Venue", options(venues))}
      {filter("skill", "Level", levels)}
      {filter("format", "Format", [...new Set(games.map((x) => x.format))])}
      <button onClick={() => F({})}>Clear</button>
    </div>
  );
  const heading = (title, p) => (
    <div className="row">
      <h2>{title}</h2>
      {p && (
        <button onClick={() => go(p)}>
          View all <ArrowRight />
        </button>
      )}
    </div>
  );
  const metrics = (
    <Metrics
      values={{
        Played: stats.length,
        Wins: stats.filter((x) => x.outcome === "Win").length,
        Losses: stats.filter((x) => x.outcome === "Loss").length,
        Goals: sum(stats, "goals"),
      }}
    />
  );
  const history = (xs) =>
    xs.length ? (
      xs.map((b) => {
        const x = game(b.game);
        return (
          <button className="line" key={b.id} onClick={() => open(x)}>
            <b>
              {x.sport} · {x.format}
              <small>
                {day(x.starts)} · {x.club}
              </small>
            </b>
            <span>
              {b.status}
              <small>
                {b.method} {b.payment} {b.amount && money(b.amount)}
              </small>
            </span>
          </button>
        );
      })
    ) : (
      <Empty />
    );
  const inbox = (
    <>
      {upcoming
        .filter((x) => Date.parse(x.starts) - Date.now() < 86400000)
        .map((x) => (
          <button key={x.id} className="line" onClick={() => open(x)}>
            Starting soon · {x.format} · {time(x.starts)}
          </button>
        ))}
      {notes.length ? (
        notes.slice(0, view === "Home" ? 3 : 50).map((n) => (
          <section key={n.id}>
            {n.message}
            <small> {day(n.created_at)}</small>
          </section>
        ))
      ) : (
        <Empty>Booking updates will appear here</Empty>
      )}
    </>
  );
  let body;
  if (view === "Home")
    body = (
      <>
        <div className="hero">
          <Art />
          <small>● &nbsp; RAS AL KHAIMAH</small>
          <h1>
            FIND YOUR
            <br />
            <i>NEXT MATCH.</i>
          </h1>
          <button onClick={() => go("Discover")}>
            Explore matches <ArrowRight />
          </button>
        </div>
        {upcoming.length > 0 && (
          <>
            {heading("Up next", "My matches")}
            {history(upcoming.slice(0, 1).map((x) => my(x.id)))}
          </>
        )}
        {heading("Recommended for you", "Discover")}
        {sportsBar}
        {cards(
          available
            .filter(matchFilter)
            .sort(
              (a, b) =>
                Number(me.sports.includes(b.sport)) -
                Number(me.sports.includes(a.sport)),
            )
            .slice(0, 3),
        )}
        {heading("Popular venues")}
        {venues.map((v) => (
          <button
            key={v.id}
            className="line"
            onClick={() => go("Discover", "", { venue: v.id })}
          >
            <b>
              {v.name}
              <small>{v.location}</small>
            </b>
            {future.filter((x) => x.venue === v.id).length} matches{" "}
            <ArrowUpRight />
          </button>
        ))}
        {heading("Recent activity", "Notifications")}
        {inbox}
      </>
    );
  if (view === "Discover")
    body = (
      <>
        {sportsBar}
        {controls}
        {cards(future.filter(matchFilter))}
      </>
    );
  if (view === "My matches")
    body = (
      <>
        {metrics}
        {heading("Upcoming")}
        {history(upcoming.map((x) => my(x.id)))}
        {heading("Past matches")}
        {history(
          bookings.filter(
            (b) => b.status === "Confirmed" && !upcoming.includes(game(b.game)),
          ),
        )}
        {heading("Cancelled")}
        {history(bookings.filter((b) => b.status === "Cancelled"))}
        {heading("Payment history")}
        {history(bookings.filter((b) => b.payment))}
      </>
    );
  if (view === "Profile")
    body = (
      <>
        {metrics}
        <section>
          <h2>{me.name}</h2>
          <p>{me.email}</p>
          {(photo || me.photo) && <img alt="Profile" src={photo || me.photo} />}
          <Form
            on={(d) =>
              run(
                "profile",
                { ...d, photo: photo || me.photo },
                null,
                "Profile saved",
              )
            }
          >
            <label>
              Profile photo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (!file) return;
                  if (file.size > 290000)
                    return M("Choose a photo below 290 KB");
                  const r = new FileReader();
                  r.onload = () => H(r.result);
                  r.readAsDataURL(file);
                }}
              />
            </label>
            {["name", "phone", "city", "sports", "position", "skill"].map(
              (k) => (
                <Field
                  key={k}
                  name={k}
                  label={
                    k === "sports" ? "Preferred sports (comma separated)" : k
                  }
                  optional={["sports", "phone", "position"].includes(k)}
                  value={me[k]}
                  items={k === "skill" ? levels : null}
                />
              ),
            )}
          </Form>
        </section>
        {heading("Recent results")}
        {stats.length ? (
          stats.map((x) => (
            <section key={x.id}>
              {day(game(x.game).starts)} · {x.outcome} · {x.goals} goals
            </section>
          ))
        ) : (
          <Empty />
        )}
      </>
    );
  if (view === "Notifications") body = inbox;

  const save = (action, data) =>
    run(
      action,
      { ...data, id: edit?.id },
      () => {
        E(null);
        if (action === "schedule") F({ date: date(data.starts) });
      },
      "Saved",
    );
  const change = (action, data = {}, message = "Updated") =>
    run(action, { game: selected, ...data }, () => R(false), message);
  const schedule = (x) => {
    go("Schedule");
    E(x);
  };
  if (view === "Details" && g) {
    const list = bookings.filter(
        (b) => b.game === selected && b.status !== "Cancelled",
      ),
      b = my(selected),
      result = results.find((r) => r.game === selected),
      video = videos.find((x) => x.game === selected),
      done = ["Completed", "Cancelled"].includes(g.status),
      live = g.kind === "Match",
      full = g.count >= g.capacity,
      closed =
        Date.parse(g.deadline) <= Date.now() ||
        done ||
        !g.available ||
        g.status === "In progress";
    body = (
      <>
        <button
          onClick={() =>
            go(player ? "Discover" : owner ? "Matches" : "Assignments")
          }
        >
          <ChevronLeft /> Back
        </button>
        <section>
          <div className="row">
            <h2>
              {g.sport} · {g.format}
            </h2>
            <b className="badge">{status(g)}</b>
          </div>
          <p>
            <MapPin />
            {g.club} · {g.pitch} · {g.location}
          </p>
          <p>
            <Clock />
            {day(g.starts)}, {time(g.starts)} – {time(g.ends)} GST
          </p>
          {live && (
            <>
              <p>
                <Users />
                {g.skill} · {g.count}/{g.capacity} registered · Minimum{" "}
                {g.minimum}
              </p>
              <progress max={g.capacity} value={g.count} />
              <p>
                {g.capacity - g.count} spots left · {money(g.price)} per player
              </p>
              <p>
                Book or cancel for a full refund before {day(g.deadline)},{" "}
                {time(g.deadline)} GST.
              </p>
            </>
          )}
          {result && (
            <h2>
              A {result.a} – {result.b} B ·{" "}
              {result.a === result.b
                ? "Draw"
                : result.a > result.b
                  ? "A wins"
                  : "B wins"}
            </h2>
          )}
          {video?.url === "/sample.webm" ? (
            <video
              aria-label="Silent replay demonstration"
              style={{ width: "100%" }}
              controls
              src={video.url}
            />
          ) : (
            video && (
              <a href={video.url} target="_blank" rel="noopener noreferrer">
                Watch replay · {video.provider}
              </a>
            )
          )}
          {player ? (
            <>
              <h3>Registered players</h3>
              <p>
                {roster
                  .filter((r) => r.game === selected)
                  .map((x) => x.name)
                  .join(" · ") || "Be the first to join"}
              </p>
              {b && (
                <div className="row">
                  <b>
                    {b.status} · {b.method} {b.payment}
                  </b>
                  {!closed && (
                    <button
                      onClick={() =>
                        confirm("Cancel your spot?") &&
                        change("leave", { booking: b.id }, "Booking cancelled")
                      }
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              )}
              {!closed &&
                b?.status !== "Confirmed" &&
                (full ? (
                  !b && (
                    <button className="primary" onClick={() => change("wait")}>
                      Join waitlist
                    </button>
                  )
                ) : review ? (
                  <section>
                    <h3>Test payment · {money(g.price)}</h3>
                    <p>
                      Simulation only. No money will be taken. Cancellation
                      deadline above applies.
                    </p>
                    <button
                      className="primary"
                      onClick={() =>
                        run(
                          "join",
                          { game: selected, price: g.price },
                          () => go("My matches"),
                          "Booking confirmed · Test payment",
                        )
                      }
                    >
                      Confirm & pay {money(g.price)}
                    </button>
                    <button
                      onClick={() =>
                        change("join", { price: g.price, fail: true })
                      }
                    >
                      Simulate decline
                    </button>
                  </section>
                ) : (
                  <button className="primary" onClick={() => R(true)}>
                    Join match <ArrowRight />
                  </button>
                ))}
            </>
          ) : (
            <>
              <p>
                Referee ·{" "}
                {users.find((u) => u.id === g.referee)?.name ||
                  (!owner ? me.name : "Unassigned")}
              </p>
              {owner && !done && (
                <div className="chips">
                  {g.status !== "In progress" && (
                    <button onClick={() => schedule(g)}>Edit slot</button>
                  )}
                  {live &&
                    {
                      Draft: ["Open"],
                      Open: ["Draft", "Confirmed"],
                      Confirmed: ["In progress"],
                      "In progress": [],
                    }[g.status].map((x) => (
                      <button
                        key={x}
                        onClick={() => change("status", { status: x })}
                      >
                        {
                          {
                            Draft: "Unpublish",
                            Open: "Publish",
                            Confirmed: "Confirm match",
                            "In progress": "Start match",
                          }[x]
                        }
                      </button>
                    ))}
                  <button
                    onClick={() =>
                      confirm("Cancel slot and issue refunds?") &&
                      change("cancel")
                    }
                  >
                    Cancel slot
                  </button>
                </div>
              )}
              {list.map((x) => (
                <div className="line" key={x.id}>
                  <b>
                    {x.name || x.customer}
                    <small>
                      {x.status} · {x.method} {x.payment}{" "}
                      {x.amount && money(x.amount)}
                    </small>
                  </b>
                  {x.checked
                    ? "Checked in · " + x.side
                    : !done &&
                      x.status === "Confirmed" && (
                        <div className="chips">
                          {live &&
                            ["A", "B"].map((side) => (
                              <button
                                key={side}
                                onClick={() =>
                                  change("check", { booking: x.id, side })
                                }
                              >
                                Check in {side}
                              </button>
                            ))}
                          {x.payment === "Pending" && (
                            <button
                              onClick={() =>
                                confirm("Confirm manual receipt?") &&
                                change("paid", { booking: x.id })
                              }
                            >
                              Record payment
                            </button>
                          )}
                          {owner && live && (
                            <button
                              onClick={() =>
                                confirm("Remove registration?") &&
                                change("leave", { booking: x.id })
                              }
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                </div>
              ))}
              {(owner || me.can_score) &&
                ["Confirmed", "In progress"].includes(g.status) &&
                live && (
                  <>
                    <h3>Final score</h3>
                    <Form
                      label="Publish result"
                      on={({ a, b, ...goals }) =>
                        confirm("Finalize result?") &&
                        change("score", { a, b, goals })
                      }
                    >
                      <Field type="number" name="a" label="Team A" />
                      <Field type="number" name="b" label="Team B" />
                      {g.sport === "Football" &&
                        list
                          .filter((x) => x.checked)
                          .map((x) => (
                            <Field
                              key={x.id}
                              type="number"
                              name={x.id}
                              value="0"
                              label={x.name + " goals"}
                            />
                          ))}
                    </Form>
                  </>
                )}
              {owner && result && (
                <>
                  <h3>Attach replay</h3>
                  <button
                    onClick={() =>
                      change("video", {
                        url: "/sample.webm",
                        thumbnail: "",
                        provider: "Demo",
                        external_id: "sample",
                        access: "Participants",
                      })
                    }
                  >
                    Attach sample video
                  </button>
                  <Form on={(d) => change("video", d)}>
                    {[
                      "provider",
                      "external_id",
                      "url",
                      "thumbnail",
                      "access",
                    ].map((k) => (
                      <Field
                        key={k}
                        name={k}
                        value={video?.[k]}
                        optional={k === "thumbnail"}
                        items={
                          k === "access" ? ["Private", "Participants"] : null
                        }
                      />
                    ))}
                  </Form>
                </>
              )}
            </>
          )}
        </section>
      </>
    );
  }
  const rows = (xs) =>
    xs.length ? (
      xs.map((x) => (
        <button key={x.id} className="line" onClick={() => open(x)}>
          <b>
            {time(x.starts)} · {x.format}
            <small>
              {day(x.starts)} · {x.club} / {x.pitch} · {x.sport}
            </small>
          </b>
          <span>
            {x.kind === "Match" ? x.count + "/" + x.capacity : x.kind} ·{" "}
            {status(x)} <ArrowUpRight />
          </span>
        </button>
      ))
    ) : (
      <Empty>No slots</Empty>
    );
  const tx = bookings.filter((b) => b.payment),
    paid = tx.filter((x) => x.payment === "Paid"),
    daily = games.filter(
      (x) => date(x.starts) === today && x.status !== "Cancelled",
    ),
    players = users.filter((x) => x.role === "player");
  if (view === "Overview")
    body = (
      <>
        <Metrics
          values={
            admin
              ? {
                  "Registered players": players.length,
                  "Active accounts (players)": players.filter((x) => x.active)
                    .length,
                  Venues: venues.length,
                  "Active venues": venues.filter((x) => x.active).length,
                  Matches: games.filter((x) => x.kind === "Match").length,
                  Bookings: bookings.length,
                  "Platform fees": money(sum(paid, "commission")),
                }
              : {
                  "Today’s bookings": daily.reduce((n, g) => n + g.count, 0),
                  "Today’s matches": daily.filter((x) => x.kind === "Match")
                    .length,
                  "Utilisation today":
                    Math.round(
                      (daily.reduce(
                        (n, x) =>
                          n +
                          (Date.parse(x.ends) - Date.parse(x.starts)) / 3600000,
                        0,
                      ) *
                        100) /
                        Math.max(
                          1,
                          facilities
                            .filter((x) => x.active)
                            .reduce((n, x) => n + x.closes - x.opens, 0),
                        ),
                    ) + "%",
                  "Total bookings": bookings.length,
                  "Gross receipts": money(sum(paid, "amount")),
                }
          }
        />
        {heading("Needs review")}
        {rows(games.filter((x) => status(x) === "Needs review"))}
        {heading("Upcoming", "Schedule")}
        {rows(future.slice(0, 5))}
        {heading("Recent transactions", "Finance")}
        {history(tx.slice(0, 4))}
      </>
    );
  if (view === "Assignments" || view === "Matches")
    body = (
      <>
        {owner && (
          <>
            <div className="controls">
              {filter("search", "Search")}
              {filter(
                "sport",
                "Sport",
                sports.map((x) => x.name),
              )}
            </div>
            {controls}
          </>
        )}
        {rows(games.filter(matchFilter))}
      </>
    );
  if (view === "Schedule") {
    const start = filters.date || today;
    body = edit ? (
      <section>
        <h2>{edit.id ? "Edit" : "New"} slot</h2>
        <Form
          label="Save slot"
          on={(d) => {
            const starts = new Date(d.starts + ":00+04:00"),
              ends = new Date(+starts + 60000 * d.duration);
            save("schedule", {
              ...d,
              starts,
              ends,
              deadline: new Date(+starts - 60000 * d.cutoff),
              status: d.kind === "Match" ? d.status : "Open",
            });
          }}
        >
          <Field
            name="facility"
            items={facilities.map((f) => [
              f.id,
              f.name +
                " · " +
                f.sport_name +
                " (" +
                f.opens +
                "–" +
                f.closes +
                ")",
            ])}
            value={edit.facility}
          />
          <Field
            name="kind"
            items={["Match", "Private", "Block"]}
            value={edit.kind}
          />
          <Field
            name="format"
            label="Format / customer / reason"
            value={edit.format}
          />
          <Field
            name="starts"
            type="datetime-local"
            label="Start (Dubai)"
            value={
              edit.starts
                ? date(edit.starts) + "T" + time(edit.starts)
                : start + "T19:00"
            }
          />
          <Field
            name="duration"
            type="number"
            label="Duration (min)"
            value={
              edit.id
                ? (Date.parse(edit.ends) - Date.parse(edit.starts)) / 60000
                : 60
            }
          />
          <Field
            name="price"
            label="AED per player or private booking total"
            type="number"
            step=".01"
            value={edit.price ?? 0}
          />
          <details open>
            <summary>Match settings</summary>
            <Field name="minimum" type="number" value={edit.minimum ?? 1} />
            <Field name="capacity" type="number" value={edit.capacity ?? 1} />
            <Field name="skill" items={levels} value={edit.skill} />
            <Field
              name="cutoff"
              label="Close registration (minutes before)"
              type="number"
              value={
                edit.id
                  ? (Date.parse(edit.starts) - Date.parse(edit.deadline)) /
                    60000
                  : 30
              }
            />
            <Field
              name="referee"
              optional
              items={[
                ["", "Unassigned"],
                ...options(users.filter((x) => x.role === "staff")),
              ]}
              value={edit.referee || ""}
            />
            <Field
              name="status"
              items={["Draft", "Open"]}
              value={edit.status === "Confirmed" ? "Open" : edit.status}
            />
          </details>
        </Form>
        <button onClick={() => E(null)}>Discard</button>
      </section>
    ) : (
      <>
        <div className="controls">
          {filter("date", "Date", null, "date")}
          {filter("facility", "Facility", options(facilities))}
          {filter("span", "Range", ["Day", "Week"])}
          <button
            className="primary"
            onClick={() => E({ facility: filters.facility })}
          >
            New slot
          </button>
        </div>
        {Array.from({ length: filters.span === "Week" ? 7 : 1 }, (_, i) => {
          const dayKey = date(Date.parse(start) + 86400000 * i);
          return (
            <div key={dayKey}>
              {heading(day(dayKey))}
              {rows(
                games.filter(
                  (x) =>
                    date(x.starts) === dayKey &&
                    (!filters.facility || x.facility === filters.facility),
                ),
              )}
            </div>
          );
        })}
      </>
    );
  }
  if (["Users", "Staff", "Venues", "Facilities", "Settings"].includes(view)) {
    const directory = ["Users", "Staff"].includes(view),
      facility = view === "Facilities",
      prefs = view === "Settings",
      sport = edit?.isSport;
    const list = directory ? users : facility ? facilities : venues;
    const action = directory
      ? "user"
      : facility
        ? "facility"
        : !prefs
          ? "venue"
          : sport
            ? "sport"
            : "settings";
    body = edit ? (
      <section>
        <h2>{edit.name || "New " + action}</h2>
        {directory && (
          <p>
            {[
              edit.email,
              edit.phone,
              edit.city,
              edit.skill,
              edit.sports,
              edit.position,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <Form
          key={edit.id || action}
          on={(d) =>
            save(action, { ...d, active: !!d.active, can_score: !!d.can_score })
          }
        >
          {!directory && action !== "settings" && (
            <Field name="name" value={edit.name} />
          )}
          {action === "venue" && (
            <Field name="location" value={edit.location} />
          )}
          {(directory || facility) && (
            <Field
              name="venue"
              items={options(venues)}
              value={edit.venue || venues[0]?.id}
            />
          )}
          {directory && (
            <>
              <Field
                name="role"
                items={
                  admin ? ["player", "staff", "manager", "admin"] : ["staff"]
                }
                value={edit.role}
              />
              <Toggle
                name="can_score"
                label="Staff can publish results"
                value={edit.can_score || false}
              />
            </>
          )}
          {facility && (
            <>
              <Field name="sport" items={options(sports)} value={edit.sport} />
              <Field name="description" value={edit.description} optional />
              {["capacity", "rate", "opens", "closes"].map((k, i) => (
                <Field
                  name={k}
                  key={k}
                  label={
                    [
                      "Capacity",
                      "Hourly rate (AED)",
                      "Opening hour (0–23)",
                      "Closing hour (1–24)",
                    ][i]
                  }
                  type="number"
                  value={edit[k] ?? [12, 300, 6, 24][i]}
                />
              ))}
            </>
          )}
          {action === "settings" ? (
            <>
              <Field name="brand" value={settings.brand} />
              <Field
                name="commission"
                label="Commission % for new payments"
                type="number"
                step=".01"
                value={settings.commission}
              />
            </>
          ) : (
            <Toggle name="active" label="Active" value={edit.active ?? true} />
          )}
        </Form>
        <button onClick={() => E(null)}>Discard</button>
      </section>
    ) : (
      <>
        {directory ? (
          filter("search", "Search")
        ) : prefs ? (
          <div className="chips">
            <button onClick={() => E(settings)}>Brand & fees</button>
            <button onClick={() => E({ isSport: true })}>Add sport</button>
          </div>
        ) : (
          <button className="primary" onClick={() => E({})}>
            Add {action}
          </button>
        )}
        {(prefs ? sports : list)
          .filter(
            (x) =>
              !filters.search ||
              (x.name + " " + x.email)
                .toLowerCase()
                .includes(filters.search.toLowerCase()),
          )
          .map((x) => (
            <button
              className="line"
              key={x.id}
              onClick={() => E({ ...x, isSport: prefs })}
            >
              <b>
                {x.name}
                <small>
                  {directory
                    ? x.email + " · " + x.role
                    : facility
                      ? x.sport_name +
                        " · " +
                        x.opens +
                        ":00 – " +
                        x.closes +
                        ":00"
                      : prefs
                        ? "Sport"
                        : x.location +
                          " · " +
                          money(
                            sum(
                              paid.filter((b) => game(b.game).venue === x.id),
                              "amount",
                            ),
                          )}
                </small>
              </b>
              {x.active ? "Active" : "Inactive"} <ArrowUpRight />
            </button>
          ))}
      </>
    );
  }
  if (view === "Finance") {
    const filtered = tx.filter(
      (x) =>
        (!filters.date || date(x.created_at) === filters.date) &&
        (!filters.facility || game(x.game).facility === filters.facility),
    );
    const receipts = filtered.filter((x) => x.payment === "Paid");
    function download() {
      const csv = [
        "Booking,Date,Facility ID,Method,Status,AED,Fee",
        ...filtered.map((x) =>
          [
            x.id,
            date(x.created_at),
            game(x.game).facility,
            x.method,
            x.payment,
            x.amount,
            x.commission,
          ].join(","),
        ),
      ].join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "transactions.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    }
    body = (
      <>
        <p>
          Includes simulated payments. Gross receipts are not profit or venue
          payouts.
        </p>
        <div className="controls">
          {filter("date", "Date", null, "date")}
          {filter("facility", "Facility", options(facilities))}
          <button onClick={download}>Export CSV</button>
        </div>
        <Metrics
          values={{
            Receipts: money(sum(receipts, "amount")),
            Matches: money(
              sum(
                receipts.filter((x) => game(x.game).kind === "Match"),
                "amount",
              ),
            ),
            Private: money(
              sum(
                receipts.filter((x) => game(x.game).kind === "Private"),
                "amount",
              ),
            ),
            Refunded: money(
              sum(
                filtered.filter((x) => x.payment === "Refunded"),
                "amount",
              ),
            ),
            Commission: money(sum(receipts, "commission")),
          }}
        />
        {filtered.map((x) => (
          <div className="line" key={x.id}>
            <b>
              {x.name || x.customer}
              <small>
                {day(x.created_at)} · {game(x.game).pitch}
              </small>
            </b>
            {x.method} · {x.payment} · {money(x.amount)}
            {x.payment === "Refund pending" && (
              <button
                onClick={() => {
                  const reference = prompt(
                    "After returning funds, enter the manual refund receipt reference",
                  );
                  if (reference)
                    run(
                      "refund",
                      { game: x.game, booking: x.id, reference },
                      null,
                      "Refund recorded",
                    );
                }}
              >
                Record manual refund
              </button>
            )}
          </div>
        ))}
      </>
    );
  }
  return (
    <div className={"shell " + (player ? "" : "ops")} aria-busy={busy}>
      <aside>
        <Logo {...settings} />
        <small>
          {player
            ? "Player"
            : admin
              ? "Platform admin"
              : manager
                ? "Venue manager"
                : "Referee"}
        </small>
        <nav>
          {Object.entries(nav).map(([p, Icon]) => (
            <button
              key={p}
              className={view === p ? "active" : ""}
              onClick={() => {
                go(p);
                run("state");
              }}
            >
              <Icon />
              {p}
            </button>
          ))}
        </nav>
        <button className="exit" onClick={() => sign("logout")}>
          <LogOut /> Sign out
        </button>
      </aside>
      <main>
        <header>
          <div>
            <small>
              {player ? "RAS AL KHAIMAH" : admin ? "PLATFORM" : venues[0]?.name}{" "}
              &nbsp; / &nbsp; GST
            </small>
            <h2>{view === "Home" ? "Hi, " + me.name.split(" ")[0] : view}</h2>
          </div>
          <div className="chips">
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
              className="avatar"
              onClick={() => go(player ? "Profile" : "")}
            >
              {me.photo ? <img src={me.photo} alt="Profile" /> : me.name[0]}
            </button>
            <button
              className="mobile"
              aria-label="Sign out"
              onClick={() => sign("logout")}
            >
              <LogOut />
            </button>
          </div>
        </header>
        {body}
      </main>
      {toast}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
