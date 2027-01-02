import { MatchType } from "./MatchType";
import { fields, totals, rules } from "../sportStats.mjs";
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
import { Performance } from "./Analytics";
import { RankingLink } from "./Rankings";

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
function Summary({ me, photo, results, today, rankings }) {
  const { tier, points, awards } = me.progress;
  const streak = weeklyStreak(
    results.filter((r) => r.xp_eligible),
    today,
  );
  return (
    <>
      <div className="identityTop">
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
        <div className="identityText">
          <h1>{me.name}</h1>
          <p className="playerLocation">
            <MapPin />
            {me.city}
          </p>
          <div className="identityFacts">
            <span>
              <Flame /> {streak}-week streak
            </span>
            <span>
              <Award /> {points} XP
            </span>
          </div>
        </div>
      </div>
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
        <TierProgress
          sport={me.identity.name}
          rankings={rankings}
          football={me.identity.name === "Football"}
        />
        <details>
          <summary>How streaks and XP work</summary>
          <p>
            Play at least once in each consecutive seven-day period, counting
            back from today. New games require a verified competitive result for
            XP. Historical results retain their original credit. Each earns{" "}
            {awards.played} XP, plus {awards.win} for a win or {awards.draw} for
            a draw.
          </p>
        </details>
      </div>
    </>
  );
}

function TierProgress({ rankings, football, sport }) {
  const { career: c, thresholds } = rankings;
  const criteria = [
    ["played", "Verified games"],
    ["performance", "Performance points"],
    ["rating", "Rating"],
  ];
  return (
    <section className="tierProgress">
      <strong>
        {c.next ? "Next tier · " + c.next.tier : "Superstar · Highest tier"}
      </strong>
      {criteria.map(([key, label]) => (
        <div key={key}>
          <span>{label}</span>
          <b>
            {c[key]}
            {c.next ? " / " + c.next[key] : ""}
          </b>
          {c.next && (
            <progress
              aria-label={label}
              value={Math.min(c[key], c.next[key])}
              max={c.next[key]}
            />
          )}
        </div>
      ))}
      <details>
        <summary>How to progress</summary>
        <p>
          Meet all three targets in verified competitive games in this sport.
          Wins earn 5 performance points and draws earn 2.
          {football ? " Goals earn 3 and assists earn 2." : ""} Rating uses the
          win and draw average shown in Rankings. {rules(sport)}
        </p>
        <table>
          <thead>
            <tr>
              <th>Tier</th>
              <th>Games</th>
              <th>Points</th>
              <th>Rating</th>
            </tr>
          </thead>
          <tbody>
            {thresholds.map((t) => (
              <tr key={t.tier}>
                <th>{t.tier}</th>
                <td>{t.played}</td>
                <td>{t.performance}</td>
                <td>{t.rating}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Later losses keep your earned tier. Disputed, corrected or withdrawn
          results can change it. Friendlies and XP do not count toward
          promotion.
        </p>
      </details>
    </section>
  );
}
function Record({ stats, sport, career }) {
  const goals = stats.reduce((n, s) => n + (s.goals || 0), 0),
    assists = stats.reduce((n, s) => n + (s.assists || 0), 0);
  const count = (outcome) => stats.filter((s) => s.outcome === outcome).length;
  return (
    <>
      <h2>{sport} stats</h2>
      {stats.some((s) => !s.xp_eligible) && (
        <small>
          Recorded totals include {stats.filter((s) => !s.xp_eligible).length}{" "}
          awaiting verification or review. They do not count toward XP or
          rankings.
        </small>
      )}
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
      {!!fields(sport).length && (
        <div className="sportBreakdown">
          <p>
            {sport} rating ·{" "}
            <b>{career.played ? career.rating + "/100" : "Unrated"}</b> ·{" "}
            {career.played} verified
          </p>
          <div>
            {totals(sport, stats).map(([label, value]) => (
              <div key={label}>
                <b>{value}</b>
                <small>{label}</small>
              </div>
            ))}
          </div>
          <small>Only verified competitive games affect your rating.</small>
        </div>
      )}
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
function FixtureRow({ game: g, open, outcome, casual, credit, video }) {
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
        <MatchType game={g} video={video} />
        <small>
          {casual ? "Casual · " : ""}
          {g.club} · {g.pitch}
          {credit && " · " + credit}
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
  const upcoming = (status) =>
    bookings
      .filter((b) => b.status === status)
      .map((b) => gamesById.get(b.game))
      .filter(
        (g) =>
          g &&
          !["Completed", "Cancelled"].includes(g.status) &&
          Date.parse(g.ends) > now,
      )
      .sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts));
  const booked = upcoming("Confirmed");
  const waiting = upcoming("Waiting");
  const nextEnd = Math.min(
    ...[...booked, ...waiting].map((g) => Date.parse(g.ends)),
  );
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
        <Summary
          rankings={db.rankings}
          me={me}
          photo={photo}
          results={results}
          today={date(now)}
        />
        <Record
          career={db.rankings.career}
          stats={stats}
          sport={me.identity.name}
        />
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
            go("Tournaments");
            run("state");
          }}
        >
          Tournaments <ChevronRight />
        </button>
        <RankingLink db={db} go={go} run={run} />

        <Performance db={db} open={open} />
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
              <button className="link" onClick={() => go("Play")}>
                Find a game <ChevronRight />
              </button>
            </div>
          )}
        </div>

        {!!waiting.length && (
          <div className="bookedGames">
            <h2>Waitlist</h2>
            {waiting.map((g) => (
              <FixtureRow
                key={g.id}
                game={g}
                open={open}
                outcome="Waitlisted"
                casual={bookings.some(
                  (b) =>
                    b.game === g.id &&
                    b.status === "Waiting" &&
                    b.participation === "casual",
                )}
              />
            ))}
          </div>
        )}
        <section className="teamList">
          <h2>{me.identity.name} teams</h2>
          {me.teams.map((team) => (
            <p key={team.id}>
              {team.name} · {team.role}
            </p>
          ))}
          <button className="link" onClick={() => go("Teams")}>
            {me.teams.length ? "Manage my teams" : "Find or create a team"}{" "}
            <ChevronRight />
          </button>
        </section>
        <div className="pastGames">
          <h2>{me.identity.name} match history</h2>
          {results.length ? (
            results.map((s) => (
              <FixtureRow
                key={s.game.id}
                game={s.game}
                video={db.videos.find((v) => v.game === s.game.id)}
                outcome={s.outcome}
                credit={
                  s.credit_policy === 1
                    ? "Historical"
                    : s.xp_eligible
                      ? "Verified"
                      : db.results.find((r) => r.game === s.game.id)?.disputed
                        ? "Under review"
                        : "Unverified"
                }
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
