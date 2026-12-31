import React, { useState } from "react";
import { TeamTools, Recruitment } from "./TeamTools";
import { Shield, Users } from "lucide-react";
import { Field, Form } from "./ui";

function Membership({ team, run, db }) {
  const [show, setShow] = useState(false);
  const captain = team.role === "Captain";
  return (
    <section className="clubRow">
      <div>
        <Shield />
        <div>
          <b>{team.name}</b>
          <small>
            {team.city} · {team.sport} · {team.role} · {team.members}{" "}
            {team.members === 1 ? "member" : "members"}
          </small>
        </div>
        {captain ? (
          <button aria-expanded={show} onClick={() => setShow(!show)}>
            {show ? "Hide" : "Join code"}
          </button>
        ) : (
          <button
            onClick={() =>
              confirm("Leave " + team.name + "?") &&
              run("club.leave", { club: team.id }, null, "Team left")
            }
          >
            Leave
          </button>
        )}
      </div>
      {captain && show && (
        <>
          <p>
            Anyone with a matching sport identity and this code can join your
            team.
          </p>
          <input
            aria-label="Team invite code"
            readOnly
            value={team.invite_code}
            onFocus={(e) => e.target.select()}
          />
          <button
            onClick={() =>
              confirm(
                "Replace this code? The previous code will stop working.",
              ) && run("club.rotate", { club: team.id }, null, "Code replaced")
            }
          >
            Replace code
          </button>
        </>
      )}
      <TeamTools db={db} team={team} run={run} />
    </section>
  );
}

export function ProfileTeams({ db, run }) {
  const [mode, setMode] = useState("");
  const teams = db.me.teams || [];
  const create = mode === "Create";
  return (
    <div className="teamList">
      <h2>{db.me.identity.name} teams</h2>
      {teams.map((team) => (
        <Membership key={team.id} team={team} run={run} db={db} />
      ))}
      {!teams.length && (
        <p>
          <Users />
          You don’t belong to a team yet.
        </p>
      )}
      <div className="teamActions">
        {["Create", "Join"].map((m) => (
          <button
            key={m}
            aria-expanded={m === mode}
            onClick={() => setMode(mode === m ? "" : m)}
          >
            {m} team
          </button>
        ))}
      </div>
      <Recruitment db={db} run={run} />
      {!!db.me.legacyTeams.length && (
        <details>
          <summary>Previous memberships</summary>
          <p>Add the matching sport to restore these teams to its profile.</p>
          {db.me.legacyTeams.map((team) => (
            <p key={team.id}>
              {team.name} · {team.sport} · {team.role}
            </p>
          ))}
        </details>
      )}
      {mode && (
        <Form
          key={mode}
          label={create ? "Create team now" : "Join with code"}
          on={(d) =>
            run(
              create ? "club.create" : "club.join",
              d,
              () => setMode(""),
              create ? "Team created" : "Team joined",
            )
          }
        >
          {create ? (
            <>
              <Field
                name="name"
                label="Team name"
                minLength={2}
                maxLength={60}
              />
              <Field
                name="city"
                label="Team home city"
                value={db.me.city || "Ras Al Khaimah"}
                maxLength={160}
              />
              <input type="hidden" name="sport" value={db.me.identity.sport} />
            </>
          ) : (
            <Field
              name="code"
              label="Captain’s invite code"
              autoComplete="off"
            />
          )}
        </Form>
      )}
    </div>
  );
}
