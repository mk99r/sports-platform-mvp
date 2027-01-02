import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { X } from "lucide-react";
import { Form, Field, Logo } from "./src/ui";
import { Operations } from "./src/Operations";
import { Player } from "./src/Player";
import { useSession } from "./src/session";
import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";

import "./src/athletic.css";
import "./src/visual.css";
import "./src/layout.css";
import { Welcome } from "./src/Hub";
function SportChoice({ sports, value = "" }) {
  return (
    <Field
      name="sport"
      label="Primary sport"
      value={value}
      items={[["", "Choose your sport"], ...sports.map((s) => [s.id, s.name])]}
    />
  );
}
function App() {
  const { db, msg, M, busy, run, refresh } = useSession();
  const [intro, showIntro] = useState(true);
  const [auth, A] = useState("Sign in"),
    [setup, start] = useState(false);
  const toast = msg && (
    <button className="toast" role="alert" onClick={() => M("")}>
      {msg} <X />
    </button>
  );
  if (!db)
    return msg ? (
      <Welcome
        settings={{ brand: "PLAYRA" }}
        sports={[
          "Football",
          "Cricket",
          "Basketball",
          "Badminton",
          "Tennis",
        ].map((name) => ({ name }))}
        unavailable={msg}
        onRetry={() => run("state")}
      />
    ) : (
      <main>Loading…</main>
    );

  const { local, me, settings } = db;
  function sign(action, data) {
    run(action, data, () => {
      A("Sign in");
      start(action === "register");
    });
  }
  if (!me && intro)
    return (
      <Welcome
        sports={db.sports}
        settings={settings}
        onStart={() => {
          A("Create account");
          showIntro(false);
        }}
        onSignIn={() => {
          A("Sign in");
          showIntro(false);
        }}
      />
    );
  if (!me)
    return (
      <div className="login welcome">
        <div className="poster">
          <Logo {...settings} />
          <div className="stadium" aria-hidden="true" />
          <div>
            <small>RAS AL KHAIMAH &nbsp; / &nbsp; UAE</small>
            <h1>
              Every game
              <br />
              <i>counts.</i>
            </h1>
            Join a match, even without a team.
          </div>
        </div>
        <section>
          <button className="link" onClick={() => showIntro(true)}>
            ← Welcome
          </button>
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
            {auth === "Create account" && (
              <>
                <Field name="name" />
                <SportChoice sports={db.sports} />
                <small>
                  Your primary sport sets your teams, stats and XP. You can
                  still play other sports casually.
                </small>
              </>
            )}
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

  if (me.role === "player" && !me.identity) {
    const suggestion = db.sports.find(
      (s) => s.name.toLowerCase() === me.suggestedSport?.trim().toLowerCase(),
    );
    return (
      <main className="athlete">
        <section className="chooseCommunity">
          <Logo {...settings} />
          <h1>Choose your primary sport</h1>
          <p>
            This is a one-time choice. Only verified results in this sport will
            count toward your stats and XP. Other bookings and past results stay
            in Matches.
          </p>
          <p>
            Your existing teams stay saved. Only teams in your primary sport
            appear in your active roster.
          </p>
          <Form
            label="Confirm primary sport"
            on={(d) => run("identity.confirm", d)}
          >
            <SportChoice sports={db.sports} value={suggestion?.id} />
            <label className="toggle">
              <input type="checkbox" required />I understand this choice is
              permanent for this profile.
            </label>
          </Form>
          <button className="link" onClick={() => sign("logout")}>
            Sign out
          </button>
        </section>
        {toast}
      </main>
    );
  }
  const props = { db, sign, run, busy, toast, M, setup, refresh };
  return me.role === "player" ? (
    <Player key={me.identity.id} {...props} finishSetup={() => start(false)} />
  ) : (
    <Operations key={me.id} {...props} />
  );
}
createRoot(document.getElementById("root")).render(<App />);
