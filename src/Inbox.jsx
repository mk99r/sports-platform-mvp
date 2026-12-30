import React, { useState } from "react";
import {
  CheckCheck,
  Clock,
  Users,
  Trophy,
  Medal,
  CalendarDays,
  Bell,
  Flag,
} from "lucide-react";
import { day, time } from "./domain";
import { Form, Toggle, Empty } from "./ui";
import "./inbox.css";

const icons = {
  Teams: Users,
  Reminders: Clock,
  Competitions: Trophy,
  Progress: Medal,
  Bookings: CalendarDays,
  Challenges: Flag,
};
export function Inbox({ db, run, go, children }) {
  const { notes, topics, counts, me } = db;
  const [shared, select] = useState(false);
  const [unread, filter] = useState(false);
  const [limit, more] = useState(20);
  const count = (id) => counts.find((c) => c.identity_id === id)?.total || 0;
  const scope = shared ? null : me.identity.id;
  const list = notes.filter(
    (n) => n.identity_id === scope && (!unread || !n.read_at),
  );
  function read(ids, after) {
    run("inbox.read", { ids }, after);
  }
  return (
    <div className="inboxFeed">
      <div className="inboxTabs">
        {me.identities.map((i) => (
          <button
            key={i.id}
            aria-pressed={scope === i.id}
            onClick={() => {
              select(false);
              more(20);
              if (i.id !== me.identity.id)
                run(
                  "identity.switch",
                  { identity: i.id },
                  null,
                  i.name + " active",
                );
            }}
          >
            {i.name} · {count(i.id)}
          </button>
        ))}
        <button
          aria-pressed={shared}
          onClick={() => {
            select(true);
            more(20);
          }}
        >
          Account · {count(null)}
        </button>
      </div>
      <small>
        {shared
          ? "Casual bookings and shared updates"
          : "Selecting a sport switches your active identity."}
      </small>
      {!shared && (
        <details>
          <summary>{me.identity.name} notification preferences</summary>
          <Form
            key={me.identity.muted_topics.join()}
            label="Save preferences"
            on={(d) =>
              run(
                "inbox.preferences",
                { muted: topics.filter((t) => !d[t]) },
                null,
                "Preferences saved",
              )
            }
          >
            <p>
              Choose future alerts for {me.identity.name}. Reminders appear here
              within 24 hours of kick-off or start time.
            </p>
            {topics.map((t) => (
              <Toggle
                key={t}
                name={t}
                label={t === "Competitions" ? "Tournaments" : t}
                value={!me.identity.muted_topics.includes(t)}
              />
            ))}
          </Form>
        </details>
      )}
      {!shared && children}
      <div className="inboxTabs">
        <button aria-pressed={unread} onClick={() => filter(!unread)}>
          Unread only
        </button>
        {!!count(scope) && (
          <button
            onClick={() =>
              read(
                list
                  .filter((n) => !n.read_at)
                  .slice(0, 500)
                  .map((n) => n.id),
              )
            }
          >
            <CheckCheck />{" "}
            {count(scope) > 500 ? "Read next 500" : "Mark all read"}
          </button>
        )}
      </div>
      {!list.length && (
        <Empty>
          {unread ? "You're all caught up." : "No updates here yet."}
        </Empty>
      )}
      {list.slice(0, limit).map((n) => {
        const Icon = icons[n.topic] || Bell;
        const target =
          n.game && db.games.some((g) => g.id === n.game)
            ? "Details"
            : {
                Teams: "Profile",
                Challenges: "Profile",
                Progress: "Rankings",
                Competitions: "Tournaments",
                Bookings: "My matches",
              }[n.topic];
        const visit = () => go(target, n.game || "");
        return (
          <section key={n.id} className={n.read_at ? "seen" : "fresh"}>
            <small>
              <Icon /> {n.topic === "Competitions" ? "Tournaments" : n.topic} ·{" "}
              {day(n.created_at)} · {time(n.created_at)}{" "}
              {!n.read_at && <b>New</b>}
            </small>
            <p>{n.message.replace("in Competitions", "in Tournaments")}</p>
            <div className="inboxTabs">
              {target && (
                <button
                  onClick={() => (n.read_at ? visit() : read([n.id], visit))}
                >
                  {target === "Details"
                    ? "View match"
                    : target === "Profile"
                      ? "Teams & challenges"
                      : target}{" "}
                  →
                </button>
              )}
              {!n.read_at && (
                <button onClick={() => read([n.id])}>Mark read</button>
              )}
            </div>
          </section>
        );
      })}
      {list.length > limit && (
        <button onClick={() => more(limit + 20)}>Show more</button>
      )}
    </div>
  );
}
