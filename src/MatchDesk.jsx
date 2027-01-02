import { MatchType } from "./MatchType";
import { AppealHistory } from "./Integrity";
import { fields, totals } from "../sportStats.mjs";
import React from "react";
import { ChevronLeft, MapPin, Clock, Users } from "lucide-react";
import { Form, Field } from "./ui";
import { day, time, status, money } from "./domain";
export function MatchDesk({ db, g, go, owner, run, schedule }) {
  const { me, users, bookings, results, videos } = db;
  const items = db.appeals.filter((x) => x.game === g.id);
  const pending = items.find((a) => !a.decision);
  const competitive = g.classification === "Competitive";
  const selected = g.id;
  const change = (action, data = {}, message = "Updated") =>
    run(action, { game: selected, ...data }, null, message);
  const list = bookings.filter(
      (b) => b.game === selected && b.status !== "Cancelled",
    ),
    result = results.find((r) => r.game === selected),
    video = videos.find((x) => x.game === selected),
    done = ["Completed", "Cancelled"].includes(g.status),
    live = g.kind === "Match",
    correcting = !!(
      me.role === "admin" &&
      result &&
      competitive &&
      (!g.fixture ||
        db.seasons.some(
          (s) =>
            s.id === g.season_id &&
            ((pending && s.status === "Completed") || s.status === "Active") &&
            (s.kind === "League" ||
              s.fixtures.at(-1)?.round_no ===
                s.fixtures.find((f) => f.game === g.id)?.round_no),
        ))
    );
  return (
    <>
      <button onClick={() => go(owner ? "Matches" : "Assignments")}>
        <ChevronLeft /> Back
      </button>
      <section>
        <div className="row">
          <h2>
            {g.sport} · {g.format}
          </h2>
          <b className="badge">{status(g)}</b>
        </div>
        {db.replacementRequests
          .filter((r) => r.game === g.id)
          .map((r) => (
            <p key={r.name}>
              {r.name} needs {r.needed} replacement(s). Coordinate with the
              captain. Replacements must join the team and confirm their own
              place.
            </p>
          ))}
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
              {g.competition || g.classification} · {g.count}/{g.capacity}{" "}
              registered · Minimum {g.minimum}
            </p>
            <MatchType game={g} detail video={video} />
            <progress max={g.capacity} value={g.count} />
            <p>
              {g.capacity - g.count} spots left ·{" "}
              {g.team_payment === "Free"
                ? "Free"
                : money(g.price) + " per player"}
            </p>
            {g.challenge && !done && (
              <p>
                {["A", "B"]
                  .map(
                    (side) =>
                      "Side " +
                      side +
                      " · " +
                      list.filter(
                        (b) =>
                          b.status === "Confirmed" &&
                          b.side === side &&
                          (g.team_payment === "Free" || b.payment === "Paid"),
                      ).length +
                      "/" +
                      g.capacity / 2,
                  )
                  .join(" · ")}{" "}
                confirmed{" "}
                {g.team_payment === "Free"
                  ? "without payment"
                  : "with checkout"}
              </p>
            )}
            <p>
              {g.team_payment === "Free"
                ? "Confirm or cancel before"
                : "Book or cancel for a full refund before"}{" "}
              {day(g.deadline)}, {time(g.deadline)} GST.
            </p>
          </>
        )}
        {result && (
          <h2>
            A {result.a} – {result.b} B ·{" "}
            {result.a === result.b
              ? result.decider
                ? result.decider + " wins · " + result.explanation
                : "Draw"
              : result.a > result.b
                ? "A wins"
                : "B wins"}
          </h2>
        )}
        {result &&
          !!fields(g.sport).length &&
          list
            .filter((x) => x.checked && x.details)
            .map((x) => (
              <p key={x.id}>
                <b>{x.name}</b> ·{" "}
                {totals(g.sport, [x])
                  .map(([k, v]) => k + " " + v)
                  .join(" · ")}
              </p>
            ))}
        {result && competitive && (
          <section>
            <h3>{g.fixture ? "Ranking review" : "Result review"}</h3>
            {!g.fixture && (
              <p>
                Independent verification counts toward XP and rankings. Season
                standings stay separate.
              </p>
            )}
            {g.records_goals &&
              list
                .filter((x) => x.checked)
                .map((x) => (
                  <p key={x.id}>
                    {x.side} · {x.name} · {x.goals} goals · {x.assists} assists
                  </p>
                ))}
            <p>
              Checked in ·{" "}
              {["A", "B"]
                .map(
                  (side) =>
                    side +
                    " " +
                    list.filter((x) => x.checked && x.side === side).length,
                )
                .join(" · ")}
            </p>
            <AppealHistory items={items} />
            {result.disputed ? (
              <>
                <p>
                  Under review · Ranking credit paused
                  {g.fixture ? " along with season advancement" : ""}.
                </p>
                {pending && (
                  <>
                    <p>
                      {correcting
                        ? "Use Correct result below to replace the score, or uphold it here."
                        : "A later round exists. Escalate bracket changes before closing this appeal."}
                    </p>
                    <Form
                      label="Uphold recorded score"
                      on={({ reason }) =>
                        change(
                          "appeal.uphold",
                          {
                            reason,
                            version: result.updated_at,
                            appeal: pending.id,
                          },
                          "Recorded score upheld",
                        )
                      }
                    >
                      <Field
                        name="reason"
                        label="Decision reason"
                        maxLength={160}
                      />
                    </Form>
                  </>
                )}
              </>
            ) : result.ranking_verified_at ? (
              <>
                <p>Verified · {day(result.ranking_verified_at)}</p>
                {me.role === "admin" && (
                  <button
                    onClick={() => {
                      const reason = prompt(
                        "Reason for withdrawing ranking credit",
                      );
                      if (reason?.trim())
                        change(
                          "ranking.withdraw",
                          { version: result.updated_at, reason },
                          "Ranking credit withdrawn",
                        );
                    }}
                  >
                    Withdraw ranking credit
                  </button>
                )}
              </>
            ) : result.submitted_by_me ? (
              <p>
                Waiting for a different authorized official to verify your
                result.
              </p>
            ) : Date.parse(g.ends) > Date.now() ? (
              <p>
                Eligible for review after {day(g.ends)} at {time(g.ends)} GST.
              </p>
            ) : owner || me.can_score ? (
              <button
                onClick={() =>
                  confirm(
                    "Verify the final score and checked-in roster for rankings?",
                  ) &&
                  change(
                    "ranking.verify",
                    { version: result.updated_at },
                    "Verified for rankings",
                  )
                }
              >
                {g.fixture ? "Verify for rankings" : "Verify result"}
              </button>
            ) : (
              <p>Awaiting independent verification.</p>
            )}
            {correcting && result.ranking_verified_at && (
              <p>
                A correction removes ranking credit until the revised result is
                verified again.
              </p>
            )}
          </section>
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
        <>
          <p>
            Referee ·{" "}
            {g.referee === me.id
              ? me.name
              : users.find((u) => u.id === g.referee)?.name ||
                (!owner ? me.name : "Unassigned")}
          </p>
          {live && !done && owner && (
            <details>
              <summary>Assign or replace official</summary>
              <Form
                label="Assign official"
                on={(d) => change("assignOfficial", d)}
              >
                <Field
                  name="referee"
                  label="Scoring official"
                  items={[
                    ["self", "I will officiate"],
                    ...users
                      .filter(
                        (u) =>
                          u.role === "staff" &&
                          u.active &&
                          u.venue === g.venue &&
                          (!competitive || u.can_score),
                      )
                      .map((u) => [u.id, u.name]),
                  ]}
                />
              </Form>
            </details>
          )}
          {live &&
            !owner &&
            me.can_publish &&
            g.status === "Draft" &&
            !g.challenge && (
              <button onClick={() => change("status", { status: "Open" })}>
                Publish
              </button>
            )}
          {live && !competitive && !done && g.status !== "Draft" && (
            <>
              <p>Participation only. No score, statistics or XP.</p>
              <button
                onClick={() =>
                  confirm("Close this friendly without a sporting result?") &&
                  change("finish", {}, "Friendly finished")
                }
              >
                Finish friendly
              </button>
            </>
          )}
          {live && competitive && !done && me.id !== g.referee && (
            <p>The assigned scoring official submits the result.</p>
          )}
          {owner && !done && (
            <div className="chips">
              {!g.challenge && g.status !== "In progress" && (
                <button onClick={() => schedule(g)}>Edit slot</button>
              )}
              {live &&
                {
                  Draft: ["Open"],
                  Open: ["Draft", "Confirmed"],
                  Confirmed: ["In progress"],
                  "In progress": [],
                }[g.status]
                  .filter((x) => !g.challenge || x !== "Draft")
                  .map((x) => (
                    <button
                      key={x}
                      disabled={!!g.challenge && g.count < g.capacity}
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
                  confirm(
                    g.team_payment === "Free"
                      ? "Cancel this free fixture?"
                      : "Cancel slot and issue refunds?",
                  ) && change("cancel")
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
                  {g.challenge && "Side " + x.side + " · "}
                  {x.status} ·{" "}
                  {g.team_payment === "Free"
                    ? "Free"
                    : [x.method, x.payment].filter(Boolean).join(" ")}{" "}
                  {x.amount && money(x.amount)}
                </small>
              </b>
              {x.checked
                ? "Checked in · " + x.side
                : !done &&
                  x.status === "Confirmed" && (
                    <div className="chips">
                      {live &&
                        (g.challenge
                          ? g.status === "Open"
                            ? []
                            : [x.side]
                          : ["A", "B"]
                        ).map((side) => (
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
          {competitive &&
            (correcting || (g.referee === me.id && (owner || me.can_score))) &&
            (correcting || ["Confirmed", "In progress"].includes(g.status)) &&
            live && (
              <>
                <h3>{correcting ? "Correct result" : "Final score"}</h3>
                {!correcting && (
                  <p>
                    {["A", "B"].every((side) =>
                      list.some((x) => x.checked && x.side === side),
                    )
                      ? "Check the score and player statistics before submitting for independent review."
                      : "Check in at least one participant on each side before submitting."}{" "}
                    Unchecked players receive no credit.
                  </p>
                )}
                <Form
                  label={correcting ? "Save correction" : "Publish result"}
                  on={({ a, b, decider, explanation, reason, ...goals }) =>
                    confirm("Finalize result?") &&
                    change(correcting ? "correct" : "score", {
                      a,
                      b,
                      decider,
                      explanation,
                      goals,
                      details: fields(g.sport).length
                        ? Object.fromEntries(
                            list
                              .filter(
                                (x) =>
                                  x.checked && x.participation !== "casual",
                              )
                              .map((x) => [
                                x.id,
                                Object.fromEntries(
                                  fields(g.sport).map(([key]) => [
                                    key,
                                    goals[x.id + "-" + key],
                                  ]),
                                ),
                              ]),
                          )
                        : undefined,
                      assists: Object.fromEntries(
                        list.map((x) => [x.id, goals["assist-" + x.id]]),
                      ),
                      reason,
                      version: result?.updated_at,
                      appeal: pending?.id,
                    })
                  }
                >
                  {g.rules && (
                    <p>
                      {g.rules.unit} ·{" "}
                      {g.rules.ties && g.competition_kind !== "Tournament"
                        ? "Draws allowed"
                        : g.rules.decider}
                    </p>
                  )}
                  {correcting && (
                    <Field
                      name="reason"
                      label="Reason for correction"
                      maxLength={160}
                    />
                  )}
                  <Field
                    type="number"
                    name="a"
                    label="Team A"
                    value={result?.a}
                  />
                  <Field
                    type="number"
                    name="b"
                    label="Team B"
                    value={result?.b}
                  />
                  {g.competition_kind === "Tournament" && g.rules.ties && (
                    <>
                      <Field
                        optional
                        name="decider"
                        label="Winner if tied"
                        items={[["", "No tie"], "A", "B"]}
                      />
                      <Field
                        optional
                        name="explanation"
                        label="Tie-break result"
                        maxLength={120}
                      />
                    </>
                  )}
                  {!!fields(g.sport).length && (
                    <>
                      <h3>{g.sport} player stats</h3>
                      <p>
                        Leave unrecorded stats blank. Enter 0 for a confirmed
                        zero.
                      </p>
                      {list
                        .filter(
                          (x) => x.checked && x.participation !== "casual",
                        )
                        .map((x) => (
                          <fieldset
                            key={x.id}
                            style={{
                              minWidth: 0,
                              border: "1px solid #284363",
                              borderRadius: 12,
                            }}
                          >
                            <legend>
                              {x.side} · {x.name}
                            </legend>
                            {fields(g.sport).map(([key, label, , max]) => (
                              <Field
                                key={key}
                                optional
                                type="number"
                                min={0}
                                max={max}
                                name={x.id + "-" + key}
                                value={x.details?.[key] ?? ""}
                                label={label}
                              />
                            ))}
                          </fieldset>
                        ))}
                    </>
                  )}
                  {g.records_goals &&
                    list
                      .filter((x) => x.checked)
                      .map((x) => (
                        <React.Fragment key={x.id}>
                          <Field
                            type="number"
                            name={x.id}
                            value={x.goals || 0}
                            label={x.name + " goals"}
                            min={0}
                          />
                          <Field
                            type="number"
                            min={0}
                            name={"assist-" + x.id}
                            label={x.name + " assists"}
                            value={x.assists || 0}
                          />
                        </React.Fragment>
                      ))}
                </Form>
              </>
            )}
          {owner && (result || (live && g.status === "Completed")) && (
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
                {["provider", "external_id", "url", "thumbnail", "access"].map(
                  (k) => (
                    <Field
                      key={k}
                      name={k}
                      value={video?.[k]}
                      optional={k === "thumbnail"}
                      items={
                        k === "access" ? ["Private", "Participants"] : null
                      }
                    />
                  ),
                )}
              </Form>
            </>
          )}
        </>
      </section>
    </>
  );
}
