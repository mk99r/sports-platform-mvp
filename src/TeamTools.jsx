import React, { useState } from "react";
import { Field, Form } from "./ui";
import { day } from "./domain";
import "./teams.css";

function Request({ item, run }) {
  const invite = item.kind === "Invite";
  const respond = invite === item.mine;
  const choices = respond
    ? ["Accepted", "Declined"]
    : [invite ? "Revoked" : "Withdrawn"];
  const labels = {
    Accepted: invite ? "Accept" : "Approve",
    Declined: "Decline",
    Revoked: "Revoke",
    Withdrawn: "Withdraw",
  };
  return (
    <article className="teamItem">
      <b>{item.mine ? item.team : item.name}</b>
      <small>
        {item.kind} · {item.status}
        {item.status === "Pending" ? " · Expires " + day(item.expires_at) : ""}
      </small>
      {!item.mine && item.position && <small>{item.position}</small>}
      {item.message && <p>{item.message}</p>}
      {item.status === "Pending" && (
        <footer>
          {choices.map((decision) => (
            <button
              key={decision}
              onClick={() =>
                run(
                  "team.respond",
                  { club: item.club, request: item.id, decision },
                  null,
                  item.kind + " · " + decision,
                )
              }
            >
              {labels[decision]}
            </button>
          ))}
        </footer>
      )}
    </article>
  );
}
function Requests({ items, run }) {
  const pending = items.filter((r) => r.status === "Pending");
  const recent = items.filter((r) => r.status !== "Pending");
  const render = (r) => <Request key={r.id} item={r} run={run} />;
  return (
    <>
      {pending.map(render)}
      {!!recent.length && (
        <details>
          <summary>Recent decisions ({recent.length})</summary>
          {recent.map(render)}
        </details>
      )}
    </>
  );
}
export function TeamInbox({ db, run }) {
  const items = db.me.community.requests.filter((r) => r.mine);
  return items.length ? (
    <div className="teamTools">
      <h3>Invitations & applications</h3>
      <Requests items={items} run={run} />
    </div>
  ) : null;
}
export function Recruitment({ db, run }) {
  const { identity, community } = db.me;
  const [query, set] = useState("");
  const filtered = community.openings.filter((t) =>
    (t.name + " " + t.opening)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="teamTools">
      <div className="playerCode">
        <label>
          My {identity.name} player code
          <input
            readOnly
            value={identity.player_code}
            onFocus={(e) => e.target.select()}
          />
        </label>
        <small>Share this code with a captain for a direct invitation.</small>
      </div>
      <label className="visiblePlayer">
        <input
          type="checkbox"
          checked={identity.share_roster}
          onChange={(e) =>
            run("roster.visibility", { visible: e.target.checked })
          }
        />
        Show my first name to confirmed {identity.name} participants in my
        matches
      </label>
      <TeamInbox db={db} run={run} />
      <details>
        <summary>Find a team · {community.openings.length} recruiting</summary>
        <label className="visiblePlayer">
          <input
            type="checkbox"
            checked={identity.discoverable}
            onChange={(e) =>
              run("team.visibility", { visible: e.target.checked })
            }
          />
          Show me to {identity.name} captains
        </label>
        <p>
          Captains can see your name, position and player code when enabled.
        </p>
        {!!community.openings.length && (
          <Field
            label="Search teams or positions"
            name="openingSearch"
            type="search"
            optional
            current={query}
            onChange={(e) => set(e.target.value)}
          />
        )}
        {!filtered.length && <p>No matching openings right now.</p>}
        {filtered.map((t) => (
          <article className="teamItem" key={t.id}>
            <b>{t.name}</b>
            <p>{t.opening}</p>
            {community.requests.some(
              (r) => r.club === t.id && r.status === "Pending",
            ) ? (
              <small>Request pending</small>
            ) : (
              <Form
                label="Apply to join"
                on={(d) =>
                  run(
                    "team.apply",
                    { ...d, club: t.id },
                    null,
                    "Application sent",
                  )
                }
              >
                <Field
                  name="message"
                  label="Message to captain"
                  optional
                  maxLength={180}
                />
              </Form>
            )}
          </article>
        ))}
      </details>
    </div>
  );
}

export function TeamTools({ db, team, run }) {
  const { roster, requests, players } = db.me.community;
  const captain = team.role === "Captain";
  const [query, set] = useState("");
  const list = roster.filter((m) => m.club === team.id);
  const self = list.find((m) => m.self);
  const items = requests.filter((r) => !r.mine && r.club === team.id);
  const pending = items.filter((r) => r.status === "Pending").length;
  const send = (action, data = {}, notice) =>
    run("team." + action, { ...data, club: team.id }, null, notice);
  const results = players.filter(
    (p) =>
      !p.unavailable.includes(team.id) &&
      (p.name + " " + p.position)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <details className="teamTools">
      <summary>
        {captain ? "Manage team" : "View roster"}
        {pending > 0 ? " · " + pending + " pending" : ""}
      </summary>
      {team.opening && team.recruiting && <p>Recruiting · {team.opening}</p>}
      <h3>Roster</h3>
      <p>
        {list.filter((m) => m.availability === "Available").length} of{" "}
        {list.length} available ·{" "}
        {list.filter((m) => m.availability === "Unconfirmed").length}{" "}
        unconfirmed
      </p>
      {self && (
        <Field
          name="availability"
          label="My team availability"
          current={self.availability}
          items={["Unconfirmed", "Available", "Unavailable"]}
          onChange={(e) =>
            send(
              "availability",
              { availability: e.target.value },
              "Availability saved",
            )
          }
        />
      )}
      <p>Visible to teammates. Confirm each fixture separately.</p>
      {list.map((m) => (
        <article className="teamItem" key={m.id}>
          <b>
            {m.shirt && "#" + m.shirt + " "}
            {m.name}
            {m.self ? " (you)" : ""}
          </b>
          <small>
            {[
              m.deputy ? "Vice-captain" : m.role,
              m.assignment || m.position,
              m.availability,
              "Joined " + day(m.created_at),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {(captain || self?.deputy) && (
            <details>
              <summary>Squad details</summary>
              <Form
                key={[m.shirt, m.assignment].join()}
                label="Save squad details"
                on={(d) =>
                  send("squad", { ...d, member: m.id }, "Squad updated")
                }
              >
                <Field
                  name="shirt"
                  type="number"
                  min={1}
                  max={99}
                  optional
                  label="Squad number"
                  value={m.shirt ?? ""}
                />
                <Field
                  name="assignment"
                  optional
                  maxLength={40}
                  label="Team position"
                  value={m.assignment}
                />
              </Form>
              {captain && !m.self && (
                <>
                  <p>
                    Vice-captains can edit squad numbers and positions.
                    Challenge permission is separate.
                  </p>
                  <button
                    onClick={() =>
                      send(
                        "delegate",
                        { member: m.id, enabled: !m.can_challenge },
                        "Challenge permission updated",
                      )
                    }
                  >
                    {m.can_challenge
                      ? "Revoke challenge permission"
                      : "Allow challenges"}
                  </button>
                  <button
                    onClick={() => {
                      if (
                        m.deputy ||
                        !list.some((x) => x.deputy) ||
                        confirm("Replace the current vice-captain?")
                      )
                        send(
                          "deputy",
                          { member: m.id, deputy: !m.deputy },
                          "Leadership updated",
                        );
                    }}
                  >
                    {m.deputy ? "Revoke vice-captain" : "Make vice-captain"}
                  </button>
                </>
              )}
            </details>
          )}
          {captain && !m.self && (
            <footer>
              <button
                onClick={() =>
                  confirm(
                    "Make " +
                      m.name +
                      " captain? You will become a member. The join code will change and pending invitations will be revoked.",
                  ) && send("transfer", { member: m.id }, "Captain transferred")
                }
              >
                Make captain
              </button>
              <button
                onClick={() =>
                  confirm(
                    "Remove " + m.name + " and replace the team join code?",
                  ) && send("remove", { member: m.id }, "Member removed")
                }
              >
                Remove
              </button>
            </footer>
          )}
        </article>
      ))}
      {captain && (
        <>
          <h3>Invitations & applications</h3>
          <Requests items={items} run={run} />
          <details>
            <summary>Invite a player</summary>
            <Form
              label="Send invitation"
              on={(d) => send("invite", d, "Invitation sent")}
            >
              <Field name="code" label="Player code" autoComplete="off" />
              <Field
                name="message"
                label="Personal message"
                optional
                maxLength={180}
              />
            </Form>
            <p>Direct invitations and applications expire after seven days.</p>
            <Field
              name="playerSearch"
              label="Search available players by name or position"
              type="search"
              optional
              current={query}
              onChange={(e) => set(e.target.value)}
            />
            {!results.length && <p>No matching players available.</p>}
            {results.map((p) => (
              <article key={p.player_code} className="teamItem">
                <b>{p.name}</b>
                <small>{p.position}</small>
                <footer>
                  <button
                    onClick={() =>
                      send("invite", { code: p.player_code }, "Invitation sent")
                    }
                  >
                    Invite {p.name}
                  </button>
                </footer>
              </article>
            ))}
          </details>
          <details>
            <summary>Team settings & recruitment</summary>
            <Form
              key={team.name + team.city + team.opening + team.recruiting}
              label="Save team"
              on={(d) => {
                if (
                  team.recruiting &&
                  !d.recruiting &&
                  items.some(
                    (i) => i.kind === "Application" && i.status === "Pending",
                  ) &&
                  !confirm(
                    "Close recruitment and cancel outstanding applications?",
                  )
                )
                  return;
                send(
                  "update",
                  { ...d, recruiting: !!d.recruiting },
                  "Team updated",
                );
              }}
            >
              <Field
                name="name"
                label="Team name"
                value={team.name}
                minLength={2}
                maxLength={60}
              />
              <Field
                name="city"
                label="Team home city"
                value={team.city}
                maxLength={160}
              />
              <label className="visiblePlayer">
                <input
                  type="checkbox"
                  name="recruiting"
                  defaultChecked={team.recruiting}
                />
                Open recruitment
              </label>
              <Field
                name="opening"
                label="Players needed"
                placeholder="Position, availability or team goals"
                value={team.opening}
                optional
                maxLength={180}
              />
            </Form>
          </details>
        </>
      )}
    </details>
  );
}
