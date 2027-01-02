import React from "react";
import {
  Video,
  CirclePlay,
  Trophy,
  ChartNoAxesColumn,
  UserCheck,
} from "lucide-react";
import "./matchType.css";

export function MatchType({ game: g, video, detail = false }) {
  const competitive = g.classification === "Competitive";
  const replay = !!video?.url;
  const recording = replay
    ? "Replay available"
    : g.recording_scheduled
      ? g.status === "Completed" || Date.parse(g.ends) <= Date.now()
        ? "Replay not available"
        : "Recording scheduled"
      : "Not recorded";
  const Camera = replay ? CirclePlay : Video;
  return (
    <small className="matchType" data-type={g.classification}>
      <strong>
        {competitive && <Trophy aria-hidden="true" />}
        {g.classification}
      </strong>
      {competitive && (g.referee || g.official_assigned) && (
        <em title="Referee assigned">
          <UserCheck aria-hidden="true" />
          {detail ? (
            "Referee assigned"
          ) : (
            <span className="typeHint">Referee assigned</span>
          )}
        </em>
      )}
      {competitive && (
        <em title="Individual statistics">
          <ChartNoAxesColumn aria-hidden="true" />
          {detail ? (
            "Individual statistics"
          ) : (
            <span className="typeHint">Individual statistics</span>
          )}
        </em>
      )}
      {(detail || replay || g.recording_scheduled) && (
        <em title={recording}>
          {(replay || g.recording_scheduled) && <Camera aria-hidden="true" />}
          {detail || replay ? (
            recording
          ) : (
            <span className="typeHint">{recording}</span>
          )}
        </em>
      )}
      {g.minimum_tier && <em>{g.minimum_tier}+</em>}
    </small>
  );
}
