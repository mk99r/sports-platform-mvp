import React, { useState } from "react";
import { ProfileTeams } from "./ProfileTeams";

import { Fixtures } from "./Fixtures";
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
            {me.teams.length > 0 && <Fixtures {...props} />}
            <ProfileTeams {...props} />
            {me.teams.length > 0 && (
              <button className="link" onClick={() => props.go("Challenges")}>
                View {me.identity.name} challenges & fixtures
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
