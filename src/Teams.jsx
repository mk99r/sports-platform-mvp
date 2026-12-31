import React, { useState } from "react";
import { ProfileTeams } from "./ProfileTeams";
import { Challenges } from "./Challenges";
import { Rankings } from "./Rankings";

export function Teams(props) {
  const [ranking, show] = useState(false);
  const { me } = props.db;
  return (
    <div className="rankHub">
      <div className="rankTabs">
        <button aria-pressed={!ranking} onClick={() => show(false)}>
          My teams
        </button>
        <button aria-pressed={ranking} onClick={() => show(true)}>
          Team rankings
        </button>
      </div>
      {ranking ? (
        <Rankings {...props} teamsOnly />
      ) : (
        <div className="personal teamPage">
          <div className="profileActivity">
            <ProfileTeams {...props} />
            <Challenges {...props} />
          </div>
        </div>
      )}
    </div>
  );
}
