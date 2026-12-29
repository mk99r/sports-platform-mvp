import React, { useState } from "react";
import { Award } from "lucide-react";
import { sum, day } from "./domain";
import { Field, Form, Metrics, Empty } from "./ui";
function Tier({ progress }) {
  const { tier, points, minimum, next, awards } = progress;
  return (
    <section className="tierPanel">
      <div className="tierTitle">
        <Award />
        <b>{tier}</b>
        <strong>{points} XP</strong>
      </div>
      {next ? (
        <>
          <progress
            aria-label={"Progress to " + next.tier}
            value={points - minimum}
            max={next.points - minimum}
          />
          <div className="tierCaption">
            <small>
              {next.points - points} XP to {next.tier}
            </small>
            <small>{next.points} XP</small>
          </div>
        </>
      ) : (
        <p>Top tier reached</p>
      )}
      <details>
        <summary>How to earn XP</summary>
        <p>
          Earn {awards.played} XP when you check in and an official records the
          final result. A win adds {awards.win} XP and a draw adds {awards.draw}{" "}
          XP. Bookings alone do not count.
        </p>
      </details>
    </section>
  );
}
export function Profile({ db, run, M, setup }) {
  const [photo, H] = useState("");
  const { me, stats, games } = db;
  const game = (id) => games.find((g) => g.id === id);
  const heading = (t) => <h2>{t}</h2>;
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

  return (
    <>
      <div className="identity">
        <span className="playerPic">
          {photo || me.photo ? (
            <img alt="Profile" src={photo || me.photo} />
          ) : (
            me.name.slice(0, 1)
          )}
        </span>
        <div>
          <h2>{me.name}</h2>
          <p>{[me.position, me.city].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {me.progress && <Tier progress={me.progress} />}
      <div className="profileColumns">
        <div>
          {heading("Your record")}
          {metrics}
          <small>Recorded results across sports</small>
        </div>
        <div>
          {heading("Playing preferences")}
          <section className="preferences">
            <small>Self-reported</small>
            <p>{[me.sports, me.position].filter(Boolean).join(" · ")}</p>
          </section>
        </div>
      </div>
      <details className="editProfile" open={setup}>
        <summary>Edit profile</summary>
        <section>
          <p>{me.email}</p>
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
            {["name", "phone", "city", "sports", "position"].map((k) => (
              <Field
                key={k}
                name={k}
                label={
                  k === "sports" ? "Preferred sports (comma separated)" : k
                }
                optional={["sports", "phone", "position"].includes(k)}
                value={me[k]}
              />
            ))}
          </Form>
        </section>
      </details>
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
}
