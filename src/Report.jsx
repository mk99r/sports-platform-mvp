import React, { useState } from "react";
import { date } from "./domain";
import { statLabels } from "../analytics.mjs";

function card(match, sport) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 680;
  const c = canvas.getContext("2d");
  const bg = c.createLinearGradient(0, 0, 1080, 680);
  bg.addColorStop(0, "#12385d");
  bg.addColorStop(1, "#030c1b");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, 680);
  c.strokeStyle = "#16e6ef";
  c.lineWidth = 4;
  c.strokeRect(30, 30, 1020, 620);
  c.textAlign = "center";
  const line = (s, y, size, color = "#f1f8ff") => {
    c.font = "bold " + size + "px Arial";
    c.fillStyle = color;
    c.fillText(s, 540, y, 900);
  };
  line("PLAYRA    /    " + sport.toUpperCase(), 116, 36, "#24ebfc");
  line(match.competition + " · " + match.season, 206, 44);
  line(match.a + "   –   " + match.b, 383, 152);
  line(match.home + "    /    " + match.away, 465, 45);
  if (match.decider)
    line("Side " + match.decider + " wins the tie-break", 526, 30);
  line(
    date(match.starts) + "    ·    " + match.format + "    ·    VERIFIED",
    602,
    29,
    "#24ebfc",
  );
  return canvas;
}
export function Report({ db, g }) {
  const [message, set] = useState("");
  const match = db.rankings.reports.find((r) => r.game === g.id);
  if (!match) return null;
  const labels = statLabels(g.sport);
  const star = match.lineup.find((p) => p.star);
  async function share() {
    try {
      const blob = await new Promise((resolve) =>
        card(match, g.sport).toBlob(resolve),
      );
      if (!blob) throw Error();
      const file = new File([blob], "playra-score.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const a = document.createElement("a");
      a.download = file.name;
      a.href = URL.createObjectURL(file);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      set("Scorecard downloaded.");
    } catch (e) {
      if (e.name !== "AbortError")
        set("Unable to share the scorecard on this device.");
    }
  }
  return (
    <section className="analysisBox">
      <h3>Verified match report</h3>
      <div className="scoreStrip">
        <span>{match.home}</span>
        <b>
          {match.a} – {match.b}
        </b>
        <span>{match.away}</span>
      </div>
      {match.decider && (
        <p>
          Side {match.decider} wins · {match.explanation}
        </p>
      )}
      {star ? (
        <p className="matchStar">
          ★ Player of the Match · {star.name} · {star.rating}/10
        </p>
      ) : (
        <p>
          {match.complete
            ? "Top rating shared. No individual award."
            : "Incomplete player stats. No individual award."}
        </p>
      )}
      {!!match.highlights.length && (
        <>
          <h4>Stat highlights</h4>
          {match.highlights.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </>
      )}
      {["A", "B"].map((side) => (
        <div key={side}>
          <h4>
            {side} · {side === "A" ? match.home : match.away}
          </h4>
          {match.lineup
            .filter((p) => p.side === side)
            .map((p, i) => (
              <div key={i} className="dataRow">
                <span>
                  {p.name}
                  <small>
                    {labels
                      .map((t, k) => t + " " + (p.stats[k] ?? "—"))
                      .join(" · ")}
                  </small>
                </span>
                <b>{p.rating.toFixed(1)}/10</b>
              </div>
            ))}
        </div>
      ))}
      <p>
        The scorecard contains the event, sides and result. Individual stats and
        player names stay here.
      </p>
      <button className="primary" onClick={share}>
        Share or save scorecard
      </button>
      <small role="status">{message}</small>
    </section>
  );
}
