import React, { useState } from "react";
import { levels, sum, day } from "./domain";
import { Field, Form, Metrics, Empty } from "./ui";
export function Profile({ db, run, M }) {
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
      <p>Recorded results · All sports</p>
      {metrics}
      <section>
        <h2>{me.name}</h2>
        <p>{me.email}</p>
        <small>Self-reported playing preferences</small>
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
                if (file.size > 290000) return M("Choose a photo below 290 KB");
                const r = new FileReader();
                r.onload = () => H(r.result);
                r.readAsDataURL(file);
              }}
            />
          </label>
          {["name", "phone", "city", "sports", "position", "skill"].map((k) => (
            <Field
              key={k}
              name={k}
              label={k === "sports" ? "Preferred sports (comma separated)" : k}
              optional={["sports", "phone", "position"].includes(k)}
              value={me[k]}
              items={k === "skill" ? levels : null}
            />
          ))}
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
}
