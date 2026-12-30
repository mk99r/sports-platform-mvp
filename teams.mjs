import { z } from "zod";
const id = z.uuid();
const message = z.string().trim().max(180).default("");

// Only return the active sport's directory and the viewer's own teams.
export async function teamState(all, identity, teams) {
  const mine = teams.map((t) => t.id);
  const managed = teams.filter((t) => t.role === "Captain").map((t) => t.id);
  const roster = mine.length
    ? await all(
        `select m.club,m.id,m.role,p.name,i.position,m.created_at,
 i.id=$2 as self from club_members m join profiles p on p.id=m.player
 join sport_identities i on i.id=m.identity_id and i.sport=$3
 where m.club=any($1::uuid[]) and m.left_at is null order by m.role,m.created_at`,
        mine,
        identity.id,
        identity.sport,
      )
    : [];
  const requests = await all(
    `select r.id,r.club,c.name team,r.kind,r.message,r.expires_at,
 case when r.status='Pending' and r.expires_at<=now() then 'Expired' else r.status end status,
 r.candidate=$1 as mine,p.name,i.position
 from team_requests r join clubs c on c.id=r.club join sport_identities i on i.id=r.candidate
 join profiles p on p.id=i.player
 where c.sport=$2 and i.sport=c.sport and (r.candidate=$1 or r.club=any($3::uuid[]))
 and (r.status='Pending' and r.expires_at>now() or r.updated_at>now()-interval '30 days')
 order by r.created_at desc`,
    identity.id,
    identity.sport,
    managed,
  );
  const openings = await all(
    `select c.id,c.name,c.opening from clubs c
 join club_members m on m.club=c.id and m.role='Captain' and m.left_at is null
 join profiles p on p.id=m.player and p.active and p.role='player'
 where c.recruiting and c.sport=$1 and m.identity_id is not null and not(c.id=any($2::uuid[])) order by c.name`,
    identity.sport,
    mine,
  );
  const players = managed.length
    ? await all(
        `select i.player_code,p.name,i.position,array(
 select m.club from club_members m where m.identity_id=i.id and m.left_at is null and m.club=any($3::uuid[])
 union select r.club from team_requests r where r.candidate=i.id and r.status='Pending' and r.expires_at>now() and r.club=any($3::uuid[])
 ) as unavailable from sport_identities i
 join profiles p on p.id=i.player where i.sport=$1 and i.discoverable and i.id<>$2 and p.active and p.role='player' order by p.name`,
        identity.sport,
        identity.id,
        managed,
      )
    : [];
  return { roster, requests, openings, players };
}

export async function manageTeam(
  { one, all, save, check, audit },
  identity,
  action,
  d,
) {
  if (action === "team.visibility") {
    const discoverable = z.boolean().parse(d.visible);
    await save("sport_identities", { discoverable }, identity.id);
    await audit({ identity: identity.id, discoverable });
    return {};
  }
  // Serialize decisions, admission, transfer and removal for this club.
  const club = await one(
    "select c.* from clubs c join sports s on s.id=c.sport where c.id=$1 and c.sport=$2 and s.active for update of c",
    id.parse(d.club),
    identity.sport,
  );
  check(club, "Choose a team in your active sport.");
  const captain = await one(
    "select * from club_members where club=$1 and role='Captain' and left_at is null",
    club.id,
  );
  const manages = captain?.identity_id === identity.id;
  const notify = async (target, text) => {
    if (target)
      await all(
        "insert into notifications(player,identity_id,message,topic) select player,id,$2,'Teams' from sport_identities where id=$1",
        target,
        club.name + " · " + text,
      );
  };
  const eligible = async (candidate) => {
    const result = await one(
      `select i.id,i.player from sport_identities i join profiles p on p.id=i.player
 where i.id=$1 and i.sport=$2 and p.active and p.role='player'
 and not exists(select 1 from club_members m where m.club=$3 and m.player=i.player and m.left_at is null)`,
      candidate,
      identity.sport,
      club.id,
    );
    check(result, "Player unavailable or already on this roster.");
    return result;
  };
  const log = { club: club.id, identity: identity.id };
  if (action === "team.update") {
    check(manages);
    const name = z.string().trim().min(2).max(60).parse(d.name);
    const recruiting = z.boolean().parse(d.recruiting);
    const opening = message.parse(d.opening);
    check(!recruiting || opening, "Describe the opening first.");
    await save("clubs", { name, recruiting, opening }, club.id);
    if (!recruiting)
      await all(
        "update team_requests set status='Revoked' where club=$1 and kind='Application' and status='Pending' and expires_at>now()",
        club.id,
      );
  } else if (action === "team.transfer" || action === "team.remove") {
    check(manages);
    const member = await one(
      "select * from club_members where id=$1 and club=$2 and role='Member' and left_at is null for update",
      id.parse(d.member),
      club.id,
    );
    check(member, "Choose a current member.");
    log.member = member.id;
    if (action === "team.transfer") {
      check(
        await one(
          "select i.id from sport_identities i join profiles p on p.id=i.player where i.id=$1 and i.sport=$2 and p.active and p.role='player'",
          member.identity_id,
          identity.sport,
        ),
        "Choose an active player.",
      );
      await save("club_members", { role: "Member" }, captain.id);
      await save("club_members", { role: "Captain" }, member.id);
      await all(
        "update team_requests set status='Revoked' where club=$1 and kind='Invite' and status='Pending' and expires_at>now()",
        club.id,
      );
      await notify(member.identity_id, "You are now captain.");
    } else {
      await save("club_members", { left_at: new Date() }, member.id);
      await notify(member.identity_id, "Your membership has ended.");
    }
    await all("update clubs set invite_code=default where id=$1", club.id);
  } else if (action === "team.invite" || action === "team.apply") {
    const invite = action === "team.invite";
    check(
      invite ? manages : club.recruiting && captain?.identity_id,
      "This team is not accepting requests.",
    );
    const candidate = invite
      ? await one(
          "select id from sport_identities where sport=$1 and player_code=$2",
          identity.sport,
          z.string().trim().toUpperCase().parse(d.code),
        )
      : identity;
    check(candidate, "No available player with this code in your sport.");
    await eligible(candidate.id);
    await all(
      "update team_requests set status='Expired' where club=$1 and candidate=$2 and status='Pending' and expires_at<=now()",
      club.id,
      candidate.id,
    );
    check(
      !(await one(
        "select id from team_requests where club=$1 and candidate=$2 and status='Pending'",
        club.id,
        candidate.id,
      )),
      "A request is already pending.",
    );
    const request = await save("team_requests", {
      club: club.id,
      sender: identity.id,
      candidate: candidate.id,
      kind: invite ? "Invite" : "Application",
      message: message.parse(d.message),
    });
    log.request = request.id;
    await notify(
      invite ? candidate.id : captain.identity_id,
      invite ? "You have a team invitation." : "New player application.",
    );
  } else if (action === "team.respond") {
    const request = await one(
      "select * from team_requests where club=$1 and id=$2 and status='Pending' and expires_at>now() for update",
      club.id,
      id.parse(d.request),
    );
    check(request, "This request is closed or expired.");
    log.request = request.id;
    const invite = request.kind === "Invite",
      mine = request.candidate === identity.id;
    const decision = z
      .enum(["Accepted", "Declined", "Withdrawn", "Revoked"])
      .parse(d.decision);
    check(
      decision === "Withdrawn"
        ? mine && !invite
        : decision === "Revoked"
          ? manages && invite
          : invite
            ? mine
            : manages,
    );
    if (decision === "Accepted") {
      check(
        invite ? captain?.identity_id === request.sender : club.recruiting,
        "Request no longer available.",
      );
      const target = await eligible(request.candidate);
      await save("club_members", {
        club: club.id,
        player: target.player,
        identity_id: target.id,
        role: "Member",
      });
    }
    await save("team_requests", { status: decision }, request.id);
    log.decision = decision;
    await notify(
      mine ? captain.identity_id : request.candidate,
      request.kind + " · " + decision,
    );
  } else check(false);
  await audit(log);
  return {};
}
