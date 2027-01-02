import { Demand, hasPublishedGame } from "./Interest";
import { Competitions } from "./Competitions";
import { VenueChallenges } from "./Challenges";
import { MatchDesk } from "./MatchDesk";
import { IntegrityReport } from "./Integrity";
import React, { useState, useEffect } from "react";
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
import { levels } from "../progression.mjs";
import { Logo, Field, Toggle, Form, Metrics, Empty } from "./ui";
import { day, date, time, money, sum, options, status } from "./domain";
export function Operations({ db, sign, run, busy, toast, refresh }) {
  const [page, P] = useState(""),
    [selected, S] = useState(""),
    [filters, F] = useState({}),
    [edit, E] = useState(null);
  function go(p, id = "", f = {}) {
    P(p);
    S(id);
    F(f);
    E(null);
    window.scrollTo(0, 0);
  }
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
  const admin = me.role === "admin",
    manager = me.role === "manager",
    owner = admin || manager;
  const nav = owner
    ? {
        Overview: LayoutGrid,
        Schedule: CalendarDays,
        Facilities: Building2,
        Matches: Trophy,
        ...(admin
          ? {
              Tournaments: Trophy,
              Venues: MapPin,
              Users: Users,
              Settings: Settings,
            }
          : { Staff: Users }),
        Finance: Wallet,
      }
    : { Assignments: CalendarDays };
  const view = page || Object.keys(nav)[0];
  useEffect(() => {
    if (
      ![
        "Schedule",
        "Overview",
        "Assignments",
        "Matches",
        "Notifications",
      ].includes(view) ||
      edit
    )
      return;
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [view, edit, refresh]);
  const game = (id) => games.find((x) => x.id === id),
    g = game(selected),
    today = date(Date.now());
  const future = games.filter(
    (x) =>
      !["Completed", "Cancelled"].includes(x.status) &&
      Date.parse(x.ends) > Date.now(),
  );
  const upcoming = future.filter(
    (x) => x.kind === "Match" && (owner || x.referee === me.id),
  );
  const open = (x) => go("Details", x.id);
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
            {n.game && game(n.game) && (
              <button onClick={() => open(game(n.game))}>View match</button>
            )}
            {!n.read_at && (
              <button onClick={() => run("inbox.read", { ids: [n.id] })}>
                Mark read
              </button>
            )}
          </section>
        ))
      ) : (
        <Empty>Booking updates will appear here</Empty>
      )}
    </>
  );
  const replacements = db.replacementRequests.map((r) => {
    const game = games.find((g) => g.id === r.game);
    return (
      <button key={r.game + r.name} onClick={() => open(game)}>
        Replacement help · {r.name} · {r.needed} needed · {game.sport} ·{" "}
        {day(game.starts)} {time(game.starts)}
      </button>
    );
  });
  let body;
  if (admin && view === "Tournaments")
    body = <Competitions db={db} run={run} open={open} />;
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
  const schedule = (x) => {
    go("Schedule");
    E(x);
  };
  if (view === "Details" && g)
    body = (
      <MatchDesk
        db={db}
        g={g}
        go={go}
        owner={owner}
        run={run}
        schedule={schedule}
      />
    );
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
                  "Manual receipts": money(
                    sum(
                      paid.filter((b) => b.method === "Manual"),
                      "amount",
                    ),
                  ),
                  "Test payments": money(
                    sum(
                      paid.filter((b) => b.method === "Test"),
                      "amount",
                    ),
                  ),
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
  const review = games.filter(
    (g) =>
      g.classification === "Competitive" &&
      g.status === "Completed" &&
      results.some(
        (r) =>
          r.game === g.id &&
          !r.disputed &&
          !r.ranking_verified_at &&
          !r.submitted_by_me,
      ) &&
      Date.parse(g.ends) <= Date.now(),
  );
  const tasks = [];
  if (["Overview", "Assignments", "Notifications"].includes(view)) {
    if (owner && db.interest.some((r) => !hasPublishedGame(games, r)))
      tasks.push({ label: "Review preferred times", page: "Schedule" });
    if (owner && db.challenges.some((c) => c.status === "Accepted"))
      tasks.push({ label: "Review fixture requests", page: "Schedule" });
    const pending = new Set(review.map((g) => g.id));
    for (const match of games) {
      if (
        match.kind !== "Match" ||
        match.status === "Cancelled" ||
        (!owner && match.referee !== me.id)
      )
        continue;
      const ended = Date.parse(match.ends) <= Date.now();
      const competitive = match.classification === "Competitive";
      let label;
      if (match.status === "Completed") {
        if (pending.has(match.id) && (owner || me.can_score))
          label = "Verify result";
      } else if (match.status === "Draft") {
        if (!owner && me.can_publish && !match.challenge && !ended)
          label = "Publish draft";
      } else if (competitive && owner && !match.referee)
        label = "Assign referee";
      else if (ended && !competitive) label = "Close friendly";
      else if (
        ended &&
        match.referee === me.id &&
        (owner || me.can_score) &&
        ["Confirmed", "In progress"].includes(match.status)
      )
        label = "Record final score";
      else if (
        owner &&
        match.status === "Open" &&
        match.count >= match.capacity
      )
        label = "Review full match";
      if (label) tasks.push({ label, match });
    }
  }
  if (view === "Assignments" || view === "Matches")
    body = (
      <>
        {replacements}
        {!owner && <Demand db={db} />}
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
        {me.role === "admin" && (
          <IntegrityReport
            db={db}
            games={games.filter(matchFilter)}
            open={open}
          />
        )}
        {!!review.length && (owner || me.can_score) && (
          <details>
            <summary>
              Ranking reviews ({review.filter(matchFilter).length})
            </summary>
            {rows(review.filter(matchFilter))}
          </details>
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
              classification: d.classification || edit.classification,
              recording_scheduled: !!d.recording_scheduled,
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
            <Field
              name="classification"
              label="Match type"
              items={["Friendly", "Competitive"]}
              value={edit.classification || "Friendly"}
              disabled={!!edit.id && edit.status !== "Draft"}
            />
            <p>
              Friendly games record attendance only. Competitive games require a
              scoring official. Published match types are locked.
            </p>
            <Field
              name="minimum_tier"
              label="Competitive entry only"
              optional
              items={[
                ["", "All levels"],
                ...levels.slice(1).map((t) => [t, t + " or higher"]),
              ]}
              value={edit.minimum_tier || ""}
              disabled={!!edit.id && edit.status !== "Draft"}
            />
            <Toggle
              name="recording_scheduled"
              value={!!edit.recording_scheduled}
              label="Recording scheduled"
            />
            <Field name="minimum" type="number" value={edit.minimum ?? 1} />
            <Field name="capacity" type="number" value={edit.capacity ?? 1} />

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
                ["self", "I will officiate"],
                ...options(users.filter((x) => x.role === "staff" && x.active)),
              ]}
              value={edit.referee === me.id ? "self" : edit.referee || ""}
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
        {replacements}
        <details>
          <summary>Team reservation settings</summary>
          <p>
            Applies to new team challenges. Set minutes to zero to disable
            holds. Existing holds and agreed prices stay unchanged.
          </p>
          {venues.map((v) => (
            <Form
              key={v.id}
              label="Save team settings"
              on={(d) =>
                run(
                  "venue.policy",
                  { ...d, venue: v.id },
                  null,
                  "Team settings saved",
                )
              }
            >
              <strong>{v.name}</strong>
              <Field
                name="hold_minutes"
                label="Hold duration (minutes)"
                value={v.hold_minutes}
                type="number"
                min={0}
                max={100000}
              />
              <Field
                name="team_payment"
                label="Team checkout"
                value={v.team_payment}
                items={[
                  ["Per player", "Per player · test checkout"],
                  ["Free", "Free · no payment"],
                ]}
              />
            </Form>
          ))}
        </details>
        {db.holds.map((h) => (
          <p key={h.id}>
            Held · {facilities.find((f) => f.id === h.facility)?.name} ·{" "}
            {day(h.starts)} {time(h.starts)}–{time(h.ends)} · Expires{" "}
            {day(h.hold_until)} {time(h.hold_until)} GST
          </p>
        ))}
        <Demand db={db} schedule={schedule} />
        <VenueChallenges db={db} run={run} go={go} />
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
              edit.tier,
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
            save(action, {
              ...d,
              active: !!d.active,
              can_score: !!d.can_score,
              can_publish: !!d.can_publish,
            })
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
                name="can_publish"
                label="Staff can publish assigned individual drafts"
                value={edit.can_publish || false}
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
        (!filters.facility || game(x.game).facility === filters.facility) &&
        (!filters.sport || game(x.game).sport_id === filters.sport) &&
        (!filters.method || x.method === filters.method) &&
        (!filters.payment || x.payment === filters.payment),
    );
    const receipts = filtered.filter((x) => x.payment === "Paid");
    function download() {
      const csv = [
        "Booking,Date,Facility ID,Method,Status,AED,Fee,Sport ID,Receipt ID",
        ...filtered.map((x) =>
          [
            x.id,
            date(x.created_at),
            game(x.game).facility,
            x.method,
            x.payment,
            x.amount,
            x.commission,
            game(x.game).sport_id,
            x.receipt,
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
          {filter("sport", "Sport", options(sports))}
          {filter("method", "Payment method", ["Manual", "Test"])}
          {filter("payment", "Payment status", [
            "Pending",
            "Paid",
            "Failed",
            "Refund pending",
            "Refunded",
          ])}
          <button onClick={download}>Export CSV</button>
        </div>
        <Metrics
          values={{
            Receipts: money(sum(receipts, "amount")),
            "Manual receipts": money(
              sum(
                receipts.filter((x) => x.method === "Manual"),
                "amount",
              ),
            ),
            "Test payments": money(
              sum(
                receipts.filter((x) => x.method === "Test"),
                "amount",
              ),
            ),
            "Refunds due": money(
              sum(
                filtered.filter((x) => x.payment === "Refund pending"),
                "amount",
              ),
            ),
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
                {day(x.created_at)} · {game(x.game).sport} ·{" "}
                {game(x.game).pitch}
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
    <div className="shell ops" aria-busy={busy}>
      <aside>
        <Logo {...settings} />
        <small>
          {admin ? "Platform admin" : manager ? "Venue manager" : "Referee"}
        </small>
        <nav aria-label="Operations">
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
              {admin ? "PLATFORM" : venues[0]?.name} &nbsp; / &nbsp; GST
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
              {notes.some((n) => !n.read_at) && (
                <sup>{notes.filter((n) => !n.read_at).length}</sup>
              )}
            </button>
            <button
              className="avatar"
              aria-label="Workspace home"
              onClick={() => go("")}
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
        {!!tasks.length && (
          <details className="workQueue">
            <summary>Needs attention ({tasks.length})</summary>
            {tasks.map(({ label, match, page }) => (
              <button
                key={match?.id || label}
                className="line"
                onClick={() => (match ? open(match) : go(page))}
              >
                <b>{label}</b>
                {match && (
                  <small>
                    {match.sport} / {match.format} / {day(match.starts)}{" "}
                    {time(match.starts)}
                  </small>
                )}
              </button>
            ))}
          </details>
        )}
        {body}
      </main>
      {toast}
    </div>
  );
}
