import React, { useState, useEffect } from "react";
import {
  Award,
  Flame,
  Pencil,
  CalendarDays,
  Trophy,
  MinusCircle,
  Equal,
  ChevronRight,
  MapPin,
} from "lucide-react";
import { date, day, time } from "./domain";
import { Field, Form } from "./ui";
import { RankingLink } from "./Rankings";
import { Challenges } from "./Challenges";
import { ProfileTeams } from "./ProfileTeams";
import { SportSwitcher } from "./SportSwitcher";
import "./profile.css";

function age(birth, today) {
  if (!birth) return "Not set";
  const years =
    Number(today.slice(0, 4)) -
    Number(birth.slice(0, 4)) -
    Number(today.slice(5) < birth.slice(5));
  return years + " years";
}
function weeklyStreak(results, today) {
  // Each consecutive seven-day window must contain a played match.
  const weeks = new Set(
    results.map(({ game }) =>
      Math.floor(
        (Date.parse(today) - Date.parse(date(game.starts))) / 604800000,
      ),
    ),
  );
  let streak = 0;
  while (weeks.has(streak)) streak++;
  return streak;
}
function Summary({ me, photo, results, today }) {
  const { tier, points, awards } = me.progress;
  const streak = weeklyStreak(results, today);
  return (
    <>
      <div className="identityTop">
        <div className="sideStat">
          <Flame />
          <span>Streak</span>
          <b>{streak}</b>
          <small>{streak === 1 ? "week" : "weeks"}</small>
        </div>
        <div className="portraitRing">
          {photo || me.photo ? (
            <img alt={me.name} src={photo || me.photo} />
          ) : (
            me.name
              .split(/\s+/)
              .map((w) => w[0])
              .slice(0, 2)
              .join("")
          )}
        </div>
        <div className="sideStat">
          <Award />
          <span>XP</span>
          <b>{points}</b>
          <small>earned</small>
        </div>
      </div>
      <h1>{me.name}</h1>
      <p className="playerLocation">
        <MapPin />
        {me.city}
      </p>
      {(me.instagram || me.tiktok) && (
        <div className="socialProfiles">
          {me.instagram && (
            <a
              href={"https://www.instagram.com/" + me.instagram + "/"}
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram @{me.instagram}
            </a>
          )}
          {me.tiktok && (
            <a
              href={"https://www.tiktok.com/@" + me.tiktok}
              target="_blank"
              rel="noopener noreferrer"
            >
              TikTok @{me.tiktok}
            </a>
          )}
        </div>
      )}
      <dl className="personalGrid">
        <div>
          <dt>Age</dt>
          <dd>{age(me.birth_date, today)}</dd>
        </div>
        <div>
          <dt>Tier</dt>
          <dd className="tierTitle">{tier}</dd>
        </div>
        <div>
          <dt>{me.identity.is_primary ? "Primary sport" : "Active sport"}</dt>
          <dd>{me.sports || "Not set"}</dd>
        </div>
        <div>
          <dt>Position</dt>
          <dd>{me.position || "Not set"}</dd>
        </div>
      </dl>
      <div className="xpTrack">
        <p>{me.progress.levels.join(" / ")}</p>
        <details>
          <summary>How streaks and XP work</summary>
          <p>
            Play at least once in each consecutive seven-day period, counting
            back from today. Only checked-in games with a recorded result count.
            Each earns {awards.played} XP, plus {awards.win} for a win or{" "}
            {awards.draw} for a draw.
          </p>
        </details>
      </div>
    </>
  );
}

function Record({ stats, sport }) {
  const goals = stats.reduce((n, s) => n + (s.goals || 0), 0),
    assists = stats.reduce((n, s) => n + (s.assists || 0), 0);
  const count = (outcome) => stats.filter((s) => s.outcome === outcome).length;
  return (
    <>
      <h2>{sport} stats</h2>
      <div className="recordStats">
        {[
          [CalendarDays, "Played", stats.length],
          [Trophy, "Wins", count("Win")],
          [MinusCircle, "Losses", count("Loss")],
          [Equal, "Draws", count("Draw")],
        ].map(([Icon, label, value]) => (
          <div key={label}>
            <Icon />
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {sport === "Football" && (
        <div
          className="recordStats"
          style={{ gridTemplateColumns: "repeat(3,1fr)" }}
        >
          {[
            ["Goals", goals],
            ["Assists", assists],
            ["G/A", goals + assists],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function FixtureRow({ game: g, open, outcome, casual }) {
  return (
    <button className="personalGame" onClick={() => open(g)}>
      <span>
        <b>{day(g.starts)}</b>
        <small>{time(g.starts)} GST</small>
      </span>
      <span>
        <b>
          {g.sport} · {g.format}
        </b>
        <small>
          {casual ? "Casual · " : ""}
          {g.club} · {g.pitch}
        </small>
      </span>
      <span data-outcome={outcome}>
        {outcome || (g.status === "In progress" ? "Live" : "Booked")}
      </span>
      <ChevronRight />
    </button>
  );
}

export function Profile({ db, run, M, setup, open, go, refresh }) {
  const [photo, H] = useState("");
  const [now, setNow] = useState(Date.now);
  const { me, stats, games, bookings } = db;
  const gamesById = new Map(games.map((g) => [g.id, g]));
  const results = stats
    .map((s) => ({ ...s, game: gamesById.get(s.game) }))
    .filter((s) => s.game);
  const booked = bookings
    .filter((b) => b.status === "Confirmed")
    .map((b) => gamesById.get(b.game))
    .filter(
      (g) =>
        g &&
        !["Completed", "Cancelled"].includes(g.status) &&
        Date.parse(g.ends) > now,
    )
    .sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts));
  const nextEnd = Math.min(...booked.map((g) => Date.parse(g.ends)));
  useEffect(() => {
    const update = () => {
      setNow(Date.now());
      refresh();
    };
    const timer = setInterval(update, 15000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [refresh]);
  useEffect(() => {
    if (!Number.isFinite(nextEnd)) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(2147483647, Math.max(0, nextEnd - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [nextEnd, now]);
  return (
    <div className="personal">
      <div className="bioCard">
        <SportSwitcher db={db} run={run} />
        <Summary me={me} photo={photo} results={results} today={date(now)} />
        <Record stats={stats} sport={me.identity.name} />
        <details className="editProfile" open={setup}>
          <summary>
            <Pencil />
            Edit profile
          </summary>
          <section>
            <p>{me.email}</p>
            <p>
              Photo and position apply to {me.identity.name}. Other details are
              shared across sports.
            </p>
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
              <Field
                name="birth_date"
                label="Date of birth (private)"
                type="date"
                value={me.birth_date || ""}
                optional
                min="1900-01-01"
                max={date(now)}
              />
              {["name", "phone", "city", "position", "instagram", "tiktok"].map(
                (k) => (
                  <Field
                    key={k}
                    name={k}
                    label={
                      {
                        instagram: "Instagram username",
                        tiktok: "TikTok username",
                      }[k] || k
                    }
                    optional={!["name", "city"].includes(k)}
                    value={me[k] || ""}
                  />
                ),
              )}
            </Form>
          </section>
        </details>
      </div>
      <div className="profileActivity">
        <button
          className="competitionLink"
          onClick={() => {
            go("Competitions");
            run("state");
          }}
        >
          Competitions <ChevronRight />
        </button>
        <RankingLink db={db} go={go} run={run} />

        <div className="bookedGames">
          <h2>Booked matches</h2>
          {booked.length ? (
            booked.map((g) => (
              <FixtureRow
                key={g.id}
                game={g}
                open={open}
                casual={bookings.some(
                  (b) =>
                    b.game === g.id &&
                    b.status === "Confirmed" &&
                    b.participation === "casual",
                )}
              />
            ))
          ) : (
            <div className="noFixtures">
              <span>No upcoming bookings</span>
              <button className="link" onClick={() => go("Home")}>
                Find a game <ChevronRight />
              </button>
            </div>
          )}
        </div>
        <Challenges db={db} run={run} open={open} />
        <ProfileTeams db={db} run={run} />
        <div className="pastGames">
          <h2>{me.identity.name} match history</h2>
          {results.length ? (
            results.map((s) => (
              <FixtureRow
                key={s.game.id}
                game={s.game}
                outcome={s.outcome}
                open={open}
              />
            ))
          ) : (
            <p>Recorded results will appear here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
