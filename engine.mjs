import {
  opponentState,
  challengeState,
  challengeAction,
  prepareFixture,
  fixtureTerms,
} from "./challenges.mjs";
import {
  policies,
  competitionState,
  competitionAction,
  validateResult,
} from "./competitions.mjs";
import { validateDetails } from "./sportStats.mjs";
import { teamState, manageTeam } from "./teams.mjs";
import { inbox, inboxAction, seasonNews } from "./notifications.mjs";
import { rankings, syncTiers } from "./rankings.mjs";
import { progression, earnedStats, levels } from "./progression.mjs";
import { z } from "zod";
const str = z.string().trim().min(1).max(160),
  id = z.uuid(),
  num = z.coerce.number().int().min(0).max(100000);
const money = z.coerce.number().min(0).max(999999).multipleOf(0.01);
const gameQuery = `select m.*,cx.team_payment,cx.fixture,sn.id season_id,sn.rules,co.kind competition_kind,co.name competition,f.venue,f.name as pitch,s.name as sport,s.records_goals,v.name as club,v.location,
 v.active and f.active and s.active as available,sa.player as referee,
 (select count(*)::int from bookings b where b.game=m.id and b.status='Confirmed') as count
 from matches m left join challenges cx on cx.id=m.challenge left join season_fixtures sf on sf.id=cx.fixture left join seasons sn on sn.id=sf.season left join competitions co on co.id=sn.competition join facilities f on m.facility=f.id join venues v on v.id=f.venue join sports s on s.id=m.sport_id left join staff_assignments sa on sa.game=m.id`;
const bookingQuery = `select b.*,p.name,mp.checked,mp.side,mp.goals,mp.assists,ps.details,t.status as payment,t.amount,t.method,t.commission,t.id as receipt from bookings b left join profiles p on p.id=b.player left join match_players mp on b.id=mp.booking left join player_statistics ps on ps.game=b.game and ps.player=b.player left join payments t on t.booking=b.id`;
export async function operate(
  { one, all, save, sharedDemo },
  me,
  action,
  d,
  check,
  session,
) {
  const admin = me.role === "admin",
    manager = me.role === "manager",
    staff = me.role === "staff",
    player = me.role === "player";
  const identity = player
    ? await one(
        "select i.id,i.sport,i.position,i.is_primary,i.player_tier,i.muted_topics,i.share_roster,i.player_code,i.discoverable,i.photo,s.name from sport_identities i join sports s on s.id=i.sport where i.player=$1 and (case when $2::uuid is null then i.is_primary else i.id=$2 end)",
        me.id,
        session.active_identity,
      )
    : null;
  if (player && d.expectedIdentity !== undefined)
    check(
      identity?.id === d.expectedIdentity,
      "Your active sport changed. Review the updated profile and try again.",
    );
  const owns = (v) => admin || (manager && v && v === me.venue);
  if (!admin && !player)
    check(
      me.venue &&
        (await one("select id from venues where active and id=$1", me.venue)),
    );
  const settings = await one("select * from settings");
  if (action === "state") {
    const games = await all(
      gameQuery +
        (admin
          ? ""
          : manager
            ? " where f.venue=$1"
            : staff
              ? " where f.venue=$1 and sa.player=$2"
              : " where m.kind='Match' and (((m.published_individual or exists(select 1 from challenge_lineup l where l.game=m.id and l.identity_id=$2)) and v.active and s.active and f.active and (m.status not in ('Draft','Cancelled','Completed') or (m.published_individual and m.status='Completed' and m.ends>now()-interval '1 day'))) or exists(select 1 from bookings b where b.game=m.id and b.player=$1))") +
        " order by m.starts",
      ...(admin
        ? []
        : manager
          ? [me.venue]
          : staff
            ? [me.venue, me.id]
            : [me.id, identity?.id || null]),
    );
    const ids = games.map((g) => g.id);
    const bookings = await all(
      bookingQuery +
        " where b.game=any($1::uuid[])" +
        (player ? " and b.player=$2" : "") +
        " order by b.created_at desc",
      ids,
      ...(player ? [me.id] : []),
    );
    if (player || staff)
      for (const b of bookings) {
        delete b.commission;
        if (player && b.identity_id !== identity?.id) delete b.details;
      }
    const roster = player
      ? await all(
          "select b.game,split_part(p.name,' ',1) as name from bookings b join profiles p on p.id=b.player join sport_identities i on i.id=b.identity_id and i.player=b.player join matches m on m.id=b.game and m.sport_id=i.sport where b.game=any($1::uuid[]) and b.status='Confirmed' and b.participation='identity' and i.share_roster and exists(select 1 from bookings mine where mine.game=b.game and mine.identity_id=$2 and mine.status='Confirmed' and mine.participation='identity')",
          ids,
          identity?.id || null,
        )
      : [];
    const users = admin
      ? await all(
          "select p.id,p.name,p.email,p.phone,p.city,i.position,s.name sports,coalesce(i.player_tier,'Pending') tier,i.id identity_id,p.role,p.active,v.venue,v.can_score,v.can_publish from profiles p left join sport_identities i on i.player=p.id and i.is_primary left join sports s on s.id=i.sport left join venue_members v on v.player=p.id order by p.name",
        )
      : manager
        ? await all(
            "select p.id,p.name,p.email,p.active,p.role,v.venue,v.can_score,v.can_publish from profiles p join venue_members v on p.id=v.player where v.venue=$1 and role='staff'",
            me.venue,
          )
        : [];
    const stats = await all(
      earnedStats + " where i.id=$1 order by m.starts desc",
      identity?.id || null,
    );
    if (player) {
      Object.assign(
        me,
        await one(
          "select birth_date::text as birth_date,instagram,tiktok from profiles where id=$1",
          me.id,
        ),
      );
      me.identities = await all(
        "select i.id,i.sport,i.is_primary,s.name from sport_identities i join sports s on s.id=i.sport where i.player=$1 order by i.is_primary desc,s.display_order,s.name",
        me.id,
      );
      if (identity) {
        me.photo = identity.photo ?? (identity.is_primary ? me.photo : "");
        delete identity.photo;
      }
      me.identity = identity || null;
      me.suggestedSport = identity ? null : me.sports;
      me.sports = identity?.name || "";
      me.position = identity?.position || "";
      const memberships = await all(
        `select c.id,c.name,c.city,c.recruiting,c.opening,s.name as sport,m.can_challenge,m.role,m.identity_id,c.sport sport_id,
        case when m.role='Captain' then c.invite_code end as invite_code,
        (select count(*)::int from club_members r where r.club=c.id and r.left_at is null) as members
        from club_members m join clubs c on m.club=c.id join sports s on s.id=c.sport
        where m.player=$1 and m.left_at is null order by m.created_at`,
        me.id,
      );
      me.teams = memberships.filter(
        (t) =>
          identity &&
          t.identity_id === identity.id &&
          t.sport_id === identity.sport,
      );
      me.legacyTeams = memberships.filter((t) => !t.identity_id);
      if (identity) {
        me.community = await teamState(all, identity, me.teams);
        me.opponents = me.teams.some(
          (t) => t.role === "Captain" || t.can_challenge,
        )
          ? await all(
              "select c.id,c.name from clubs c join club_members m on m.club=c.id and m.role='Captain' and m.left_at is null join profiles p on p.id=m.player where c.sport=$1 and m.identity_id<>$2 and p.active and p.role='player' order by c.name",
              identity.sport,
              identity.id,
            )
          : [];
        me.challengeVenues = await all(
          "select v.id,v.name,v.hold_minutes,v.team_payment,max(f.capacity) capacity from venues v join facilities f on f.venue=v.id where f.sport=$1 and v.active and f.active group by v.id,v.name order by v.name,v.id",
          identity.sport,
        );
      }
    }
    if (player) {
      const credited = stats.filter((s) => s.xp_eligible);
      me.progress = progression(
        credited.length,
        credited.filter((s) => s.outcome === "Win").length,
        credited.filter((s) => s.outcome === "Draw").length,
      );
    }

    for (const game of games)
      if (!game.fixture && game.classification === "Competitive")
        game.rules = policies[game.sport];
    if (player)
      for (const g of games) {
        delete g.creator;
        g.official_assigned = !!g.referee;
        delete g.referee;
      }
    const ranking = identity
      ? await rankings({ one, all }, identity, me.teams, me.city)
      : null;
    if (identity) me.progress.tier = identity.player_tier = ranking.career.tier;
    return {
      me,
      settings: admin ? settings : { brand: settings.brand },
      games,
      interestVenues: identity
        ? await all(
            "select distinct v.id,v.name from venues v join facilities f on f.venue=v.id join facility_availability a on a.facility=f.id join sports s on s.id=f.sport where v.active and f.active and s.active and f.sport=$1 order by v.name",
            identity.sport,
          )
        : [],
      interest: identity
        ? await all(
            "select r.id,r.venue,r.starts,v.name from play_interest r join venues v on v.id=r.venue where r.identity_id=$1 and r.starts>now() order by r.starts",
            identity.id,
          )
        : admin || manager || (staff && me.can_publish)
          ? await all(
              `select r.venue,v.name,s.name sport_name,i.sport,r.starts,count(*)::int interested
from play_interest r join sport_identities i on r.identity_id=i.id join profiles p on p.id=i.player
join venues v on v.id=r.venue join sports s on s.id=i.sport
where r.starts>now() and p.active and v.active and s.active and ($1::boolean or r.venue=$2)
group by r.venue,v.name,s.name,i.sport,r.starts order by r.starts,interested desc`,
              admin,
              me.venue || null,
            )
          : [],
      replacementRequests:
        player || !ids.length
          ? []
          : await all(
              `select h.game,t.name, c.side_size-count(l.id)::int needed
from fixture_help h join matches m on m.id=h.game join challenges c on c.id=m.challenge join clubs t on t.id=h.club
left join challenge_lineup l on l.game=h.game and l.side=case when c.host=h.club then 'A' else 'B' end
where h.game=any($1::uuid[]) and m.status='Open' and m.deadline>now()
group by h.game,h.club,t.name,c.side_size having count(l.id)<c.side_size`,
              ids,
            ),
      searches:
        identity && me.teams.length ? await opponentState(all, identity) : [],
      holds:
        admin || manager
          ? await all(
              "select * from active_team_holds where $1::boolean or venue=$2 order by starts",
              admin,
              me.venue || null,
            )
          : [],
      challenges: await challengeState(all, me, identity),
      seasons: await competitionState(all, me, identity),
      rankings: ranking,
      bookings,
      roster,
      users,
      venues: await all(
        "select * from venues" +
          (admin ? "" : player ? " where active" : " where id=$1") +
          " order by name,id",
        ...(admin || player ? [] : [me.venue]),
      ),
      sports: await all(
        "select * from sports" +
          (admin ? "" : " where active") +
          " order by display_order,name",
      ),
      facilities:
        manager || admin
          ? await all(
              "select f.*,a.opens,a.closes,s.name as sport_name from facilities f join facility_availability a on f.id=a.facility join sports s on s.id=f.sport" +
                (admin ? "" : " where f.venue=$1"),
              ...(admin ? [] : [me.venue]),
            )
          : [],
      integrityLog: admin
        ? (
            await all(`select l.id,l.action,l.created_at,l.target,p.name actor from audit_logs l left join profiles p on p.id=l.actor
      where l.action in ('appeal.open','appeal.uphold','correct','ranking.verify','ranking.withdraw','score') order by l.created_at desc`)
          ).flatMap(({ target, ...event }) => {
            const { game, reason, appeal, decision } = JSON.parse(target);
            if (
              !game ||
              (event.action === "correct" && !reason) ||
              !games.some(
                (g) => g.id === game && g.classification === "Competitive",
              )
            )
              return [];
            const action = decision
              ? "Score " + decision.toLowerCase()
              : {
                  "appeal.open": "Appeal opened",
                  correct: "Score corrected",
                  "ranking.verify": "Result verified",
                  "ranking.withdraw": "Credit withdrawn",
                  score: "Score published",
                }[event.action];
            return [{ ...event, action, game, reason, appeal }];
          })
        : [],
      appeals:
        admin || identity
          ? await all(
              `select a.id,a.game,a.revision,a.reason,a.created_at,a.decision,a.resolution,a.resolved_at,
        a.evidence->>'a' as a,a.evidence->>'b' as b,a.evidence->>'decider' as decider,
        p.name reviewer from result_appeals a left join profiles p on p.id=a.reviewer
        where a.game=any($1::uuid[]) and ($2 or a.identity_id=$3)
        order by a.created_at desc`,
              ids,
              admin,
              identity?.id || null,
            )
          : [],
      results: await all(
        "select game,a,b,decider,explanation,revision,credit_policy,exists(select 1 from result_appeals a where a.game=match_results.game and a.decision is null) disputed,updated_at,ranking_verified_at,scorer=$2 as submitted_by_me from match_results where game=any($1::uuid[])",
        ids,
        me.id,
      ),
      stats,
      videos: await all(
        "select * from videos where game=any($1::uuid[])" +
          (admin || manager
            ? ""
            : " and access='Participants' and exists(select 1 from bookings b where b.game=videos.game and b.player=$2 and b.status='Confirmed')"),
        ids,
        ...(admin || manager ? [] : [me.id]),
      ),
      ...(await inbox(all, me, identity, ranking)),
    };
  }
  const parse = (shape) => z.object(shape).parse(d);
  if (action === "interest.add" || action === "interest.remove") {
    check(
      player && identity && d.expectedIdentity === identity.id,
      "Review your active sport before requesting a time.",
    );
    if (action === "interest.remove") {
      check(
        await one(
          "delete from play_interest where id=$1 and identity_id=$2 returning id",
          id.parse(d.id),
          identity.id,
        ),
        "Request unavailable.",
      );
      return {};
    }
    const { venue, starts } = parse({ venue: id, starts: z.coerce.date() });
    const dateIndex = (t) => Math.floor(+t / 86400000);
    const local = new Date(+starts + 14400000);
    check(
      starts > Date.now() &&
        dateIndex(local) < dateIndex(new Date(Date.now() + 14400000)) + 14 &&
        !starts.getUTCSeconds() &&
        !starts.getUTCMilliseconds(),
      "Choose a future time in the next 14 days.",
    );
    check(
      await one(
        "select f.id from facilities f join facility_availability a on a.facility=f.id join venues v on v.id=f.venue join sports s on s.id=f.sport where f.venue=$1 and f.sport=$2 and f.active and s.active and v.active and a.opens<=$3 and a.closes>$3 limit 1",
        venue,
        identity.sport,
        local.getUTCHours(),
      ),
      "Choose a time within this venue's operating hours for your sport.",
    );
    const request = await one(
      "insert into play_interest(identity_id,venue,starts) values($1,$2,$3) on conflict do nothing returning id",
      identity.id,
      venue,
      starts,
    );
    check(request, "You already requested that time at this venue.");
    return request;
  }
  if (action === "roster.visibility") {
    check(identity);
    await save(
      "sport_identities",
      { share_roster: z.boolean().parse(d.visible) },
      identity.id,
    );
    return {};
  }
  if (action?.startsWith?.("inbox."))
    return inboxAction({ all, one, check }, me, identity, action, d);
  const notify = (player, message, booking, topic = "Bookings") =>
    player &&
    save("notifications", {
      player,
      message,
      topic,
      identity_id: booking?.identity_id || null,
      game: booking?.game || null,
    });
  const audit = (target) =>
    save("audit_logs", {
      actor: me.id,
      action: str.parse(action),
      target: JSON.stringify(target),
    });
  if (action?.startsWith?.("competition."))
    return competitionAction(
      { one, all, save, audit, check },
      me,
      identity,
      action,
      d,
    );
  if (action?.startsWith?.("challenge."))
    return challengeAction(
      { one, all, save, check, audit },
      me,
      identity,
      action,
      d,
    );
  if (action === "identity.add" || action === "identity.switch") {
    check(player && identity);
    let target;
    if (action === "identity.add") {
      const sport = id.parse(d.sport);
      check(
        await one(
          "select id from sports where id=$1 and active for share",
          sport,
        ),
        "Choose an available sport.",
      );
      check(
        !(await one(
          "select id from sport_identities where player=$1 and sport=$2",
          me.id,
          sport,
        )),
        "You already have this sport.",
      );
      target = await save("sport_identities", { player: me.id, sport });
      // Restore only a pre-existing membership, never historic casual bookings.
      await all(
        "update club_members m set identity_id=$1 from clubs c where m.club=c.id and m.player=$2 and c.sport=$3 and m.identity_id is null and m.left_at is null",
        target.id,
        me.id,
        sport,
      );
    } else {
      target = await one(
        "select id,sport from sport_identities where player=$1 and id=$2",
        me.id,
        id.parse(d.identity),
      );
      check(target, "Choose one of your sport identities.");
    }
    await save("sessions", { active_identity: target.id }, session.session_id);
    await audit({ identity: target.id, sport: target.sport });
    return {};
  }
  if (action?.startsWith?.("team.")) {
    check(player && identity);
    return manageTeam({ one, all, save, check, audit }, identity, action, d);
  }
  if (
    ["club.create", "club.join", "club.leave", "club.rotate"].includes(action)
  ) {
    check(player);
    let club;
    if (action === "club.create") {
      const data = parse({
        name: str.min(2).max(60),
        sport: id,
        city: str.optional(),
      });
      check(
        await one("select id from sports where active and id=$1", data.sport),
        "Choose an active sport",
      );
      check(
        identity?.sport === data.sport,
        "Create a team in your active sport.",
      );
      data.city ??= me.city?.trim() || "Ras Al Khaimah";
      club = await save("clubs", data);
      await save("club_members", {
        club: club.id,
        player: me.id,
        identity_id: identity.id,
        role: "Captain",
      });
    } else if (action === "club.join") {
      club = await one(
        "select c.id,c.sport from clubs c join sports s on s.id=c.sport where s.active and c.invite_code=$1 for update of c",
        id.parse(d.code?.trim()),
      );
      check(club, "This team code is invalid or has expired.");
      check(
        identity?.sport === club.sport,
        "This team requires a matching sport identity.",
      );
      check(
        !(await one(
          "select id from club_members where club=$1 and player=$2 and left_at is null",
          club.id,
          me.id,
        )),
        "You already belong to this team.",
      );
      await all(
        "update team_requests set status='Superseded' where club=$1 and candidate=$2 and status='Pending'",
        club.id,
        identity.id,
      );
      await save("club_members", {
        club: club.id,
        player: me.id,
        identity_id: identity.id,
        role: "Member",
      });
    } else {
      club = await one(
        "select c.id,m.role,m.identity_id,m.id as membership from clubs c join club_members m on c.id=m.club where c.id=$1 and m.player=$2 and m.left_at is null for update",
        id.parse(d.club),
        me.id,
      );
      check(club && club.identity_id && club.identity_id === identity?.id);
      if (action === "club.rotate") {
        check(club.role === "Captain");
        await all("update clubs set invite_code=default where id=$1", club.id);
      } else {
        check(club.role === "Member");
        await save("club_members", { left_at: new Date() }, club.membership);
      }
    }
    await audit({ club: club.id });
    return { id: club.id };
  }
  if (action === "profile") {
    check(
      !["skill", "tier", "progress", "points"].some((k) => Object.hasOwn(d, k)),
      "Your tier is calculated from match results.",
    );
    const handle = z
      .string()
      .trim()
      .regex(/^@?[A-Za-z0-9._]{0,30}$/, "Enter a social username, not a URL")
      .transform((s) => s.replace(/^@/, ""))
      .optional();
    const data = parse({
      birth_date: z
        .union([
          z.literal("").transform(() => null),
          z.iso
            .date()
            .refine(
              (value) =>
                value >= "1900-01-01" &&
                value <=
                  new Date(Date.now() + 14400000).toISOString().slice(0, 10),
              "Choose a valid date of birth",
            ),
        ])
        .optional(),
      instagram: handle,
      tiktok: handle,
      name: str,
      position: z.string().max(80),

      phone: z.string().max(30),

      city: str,
      photo: z
        .string()
        .regex(/^(data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+)?$/)
        .max(400000),
    });
    check(player && identity, "Confirm your primary sport first.");
    check(
      !("sport" in d) &&
        !("identity_id" in d) &&
        (!("sports" in d) || d.sports === identity.name),
      "Your primary sport cannot be edited.",
    );
    const { position, photo, ...personal } = data;
    await save("sport_identities", { position, photo }, identity.id);
    await save("profiles", personal, me.id);
    return {};
  }
  if (["venue", "sport", "settings"].includes(action)) {
    check(admin);
    const data =
      action === "settings"
        ? parse({ brand: str, commission: money.max(100) })
        : parse({
            name: str,
            active: z.boolean(),
            ...(action === "venue" ? { location: str } : {}),
          });
    const row = await save(
      action === "settings" ? action : action + "s",
      data,
      action === "settings" ? settings.id : d.id,
    );
    await audit(row);
    return { id: row.id };
  }
  if (action === "user") {
    check(admin || manager);
    const u = await one(
      "select p.id,role from profiles p where id=$1 for update",
      id.parse(d.id),
    );
    check(u && u.id !== me.id);
    const { role, active, can_score, can_publish } = parse({
      role: z.enum(["player", "admin", "manager", "staff"]),
      active: z.boolean(),
      can_score: z.boolean(),
      can_publish: z.boolean().default(false),
    });
    if (manager)
      check(
        u.role === "staff" &&
          role === "staff" &&
          d.venue === me.venue &&
          (await one(
            "select id from venue_members where player=$1 and venue=$2",
            u.id,
            me.venue,
          )),
      );
    await all("delete from venue_members where player=$1", u.id);
    if (["manager", "staff"].includes(role))
      await save("venue_members", {
        player: u.id,
        venue: id.parse(d.venue),
        can_score,
        can_publish: role === "staff" && can_publish,
      });
    await save("profiles", { role, active }, u.id);
    await all("delete from sessions where player=$1", u.id);
    await audit({
      id: u.id,
      role,
      active,
      venue: d.venue,
      can_score,
      can_publish,
    });
    return {};
  }
  if (action === "venue.policy") {
    const { venue, hold_minutes, team_payment } = parse({
      venue: id,
      hold_minutes: num,
      team_payment: z.enum(["Per player", "Free"]),
    });
    check(owns(venue));
    check(await save("venues", { hold_minutes, team_payment }, venue));
    await audit({ venue, hold_minutes, team_payment });
    return {};
  }
  if (action === "facility") {
    const data = parse({
      venue: id,
      sport: id,
      name: str,
      description: z.string().max(400),
      capacity: num.min(1),
      rate: money,
      active: z.boolean(),
    });
    const hours = parse({ opens: num.max(23), closes: num.max(24) });
    check(owns(data.venue) && hours.opens < hours.closes);
    if (d.id) {
      const old = await one(
        "select * from facilities where id=$1 for update",
        d.id,
      );
      check(
        old?.venue === data.venue && old.sport === data.sport,
        "Venue and sport are fixed",
      );
      check(
        !(await one(
          "select id from active_team_holds where facility=$1 and (not $2::boolean or side_size*2>$3 or extract(hour from starts at time zone 'Asia/Dubai')<$4 or ends>(date_trunc('day',starts at time zone 'Asia/Dubai') + $5 * interval '1 hour') at time zone 'Asia/Dubai')",
          d.id,
          data.active,
          data.capacity,
          hours.opens,
          hours.closes,
        )),
        "An active team hold needs this facility.",
      );
      check(
        !(await one(
          "select id from matches where facility=$1 and ends>now() and status not in ('Cancelled','Completed') and (capacity>$2 or not $3 or extract(hour from starts at time zone 'Asia/Dubai')<$4 or ends>(date_trunc('day',starts at time zone 'Asia/Dubai') + $5 * interval '1 hour') at time zone 'Asia/Dubai')",
          d.id,
          data.capacity,
          data.active,
          hours.opens,
          hours.closes,
        )),
        "Resolve conflicting matches first",
      );
    }
    const f = await save("facilities", data, d.id);
    await save(
      "facility_availability",
      { facility: f.id, ...hours },
      (
        await one(
          "select id from facility_availability where facility=$1",
          f.id,
        )
      )?.id,
    );
    await audit(f);
    return { id: f.id };
  }
  async function eligibleOfficial(target, venue, competitive) {
    return one(
      `select p.id from profiles p left join venue_members v on p.id=v.player where p.id=$1 and p.active and
 (p.role='admin' or (v.venue=$2 and (p.role='manager' or (p.role='staff' and (not $3::boolean or v.can_score))))) for update of p`,
      target,
      venue,
      competitive,
    );
  }
  async function assignOfficial(game, venue, person, competitive) {
    const target = person === "self" ? me.id : id.parse(person);
    const valid = await eligibleOfficial(target, venue, competitive);
    check(
      valid &&
        (target === me.id ||
          (await one(
            "select id from profiles where id=$1 and role='staff'",
            target,
          ))),
      "Choose an active venue official with the required permission.",
    );
    await save("staff_assignments", { game, player: target });
  }
  if (action === "schedule") {
    const proposal = d.challenge
      ? await prepareFixture({ one, all, save, check }, me, d)
      : null;
    if (proposal) Object.assign(d, fixtureTerms(proposal));
    const data = parse({
      facility: id,
      kind: z.enum(["Match", "Block", "Private"]),
      format: str,
      starts: z.coerce.date(),
      ends: z.coerce.date(),
      deadline: z.coerce.date(),
      minimum: num.min(1),
      capacity: num.min(1),
      price: money,
      status: z.enum(["Draft", "Open"]),
    });
    data.classification =
      data.kind !== "Match"
        ? "Friendly"
        : proposal?.fixture
          ? "Competitive"
          : (proposal?.classification ??
            z
              .enum(["Friendly", "Competitive"])
              .default("Friendly")
              .parse(d.classification));
    const competitive = data.classification === "Competitive";
    if (data.kind !== "Match") data.recording_scheduled = false;
    else if (d.recording_scheduled !== undefined)
      data.recording_scheduled = z.boolean().parse(d.recording_scheduled);
    if (!competitive || proposal) data.minimum_tier = null;
    else if (d.minimum_tier !== undefined)
      data.minimum_tier = z
        .enum(levels.slice(1))
        .nullable()
        .parse(d.minimum_tier || null);
    data.skill = "All levels";
    const f = await one(
      "select f.*,a.opens,a.closes from facilities f join facility_availability a on a.facility=f.id join venues v on f.venue=v.id join sports s on f.sport=s.id where f.id=$1 and f.active and v.active and s.active for update of f",
      data.facility,
    );
    check(f && owns(f.venue));
    if (proposal) {
      check(
        f.venue === proposal.venue && f.sport === proposal.sport,
        "Select a facility for the agreed sport and venue.",
      );
      check(
        !proposal.hold_until ||
          +proposal.hold_until <= Date.now() ||
          f.id === proposal.held_facility,
        "Use the held facility until the hold expires.",
      );
      data.challenge = proposal.id;
    }
    const { starts, ends, deadline } = data,
      day = Math.floor((+starts + 14400000) / 86400000) * 86400000 - 14400000;
    check(
      starts > Date.now() &&
        ends > starts &&
        deadline <= starts &&
        starts >= day + 3600000 * f.opens &&
        ends <= day + 3600000 * f.closes &&
        data.minimum <= data.capacity &&
        data.capacity <= f.capacity,
      "Check hours, dates and capacity",
    );
    check(
      !(await one(
        "select id from matches where facility=$1 and starts<$2 and ends>$3 and status!='Cancelled' and id is distinct from $4",
        f.id,
        ends,
        starts,
        d.id || null,
      )),
      "Slot already reserved",
    );
    check(
      !(await one(
        "select id from active_team_holds where facility=$1 and starts<$2 and ends>$3",
        f.id,
        ends,
        starts,
      )),
      "Slot temporarily held for a team challenge.",
    );
    if (d.id) {
      const old = await one(
        "select * from matches where id=$1 and facility=$2 and kind=$3 and challenge is null and status in ('Draft','Open','Confirmed') for update",
        d.id,
        f.id,
        data.kind,
      );
      check(old);
      check(
        old.status === "Draft" ||
          data.minimum_tier === undefined ||
          old.minimum_tier === data.minimum_tier,
        "Published entry requirements are locked.",
      );
      check(
        old.classification === data.classification ||
          (old.status === "Draft" &&
            old.starts > Date.now() &&
            !(await one("select id from bookings where game=$1", old.id))),
        "Only unused drafts can change classification.",
      );
      const list = await all(
        "select * from bookings where game=$1 and status='Confirmed'",
        old.id,
      );
      check(
        !list.length ||
          (+old.price === data.price &&
            data.capacity >= list.length &&
            data.status === "Open"),
        "Cannot change price, hide bookings or reduce below attendance",
      );
      await all(
        "update notifications set expires_at=now() where game=$1 and topic='Reminders' and expires_at>now() and expires_at<>$2",
        old.id,
        starts,
      );
      for (const b of list)
        await notify(
          b.player,
          data.format +
            " schedule updated • " +
            starts.toLocaleString("en-GB", { timeZone: "Asia/Dubai" }),
          b,
        );
    }
    const g = await save(
      "matches",
      { ...data, ...(d.id ? {} : { creator: me.id }) },
      d.id,
    );
    for (const p of proposal?.people || [])
      await save("challenge_lineup", {
        game: g.id,
        identity_id: p.id,
        side: p.side,
        name: p.name,
      });
    if (!d.id && g.kind === "Private") {
      const b = await save("bookings", { game: g.id, customer: g.format });
      await save("payments", {
        booking: b.id,
        amount: g.price,
        status: "Pending",
        method: "Manual",
      });
    }
    if (g.kind === "Match") {
      await all("delete from staff_assignments where game=$1", g.id);
      check(
        !competitive || d.referee,
        "Assign a scoring official for competitive play.",
      );
      if (d.referee)
        await assignOfficial(g.id, f.venue, d.referee, competitive);
    }
    await audit(g);
    return { id: g.id };
  }

  // Always lock before counting registrations, including on network PostgreSQL.
  check(
    await one(
      "select id from matches where id=$1 for update",
      id.parse(d.game),
    ),
  );
  const g = await one(gameQuery + " where m.id=$1", d.game);
  const competitive = g.classification === "Competitive";
  const owner = owns(g.venue),
    official = owner || (staff && g.referee === me.id && g.venue === me.venue);
  if (action === "assignOfficial") {
    check(
      owner &&
        g.kind === "Match" &&
        !["Completed", "Cancelled"].includes(g.status),
    );
    await all("delete from staff_assignments where game=$1", g.id);
    await assignOfficial(g.id, g.venue, d.referee, competitive);
    await audit({
      game: g.id,
      previous: g.referee,
      assigned: d.referee === "self" ? me.id : d.referee,
    });
    return {};
  }
  const list = await all(
    bookingQuery +
      " where b.game=$1 and b.status!='Cancelled' order by b.created_at",
    g.id,
  );
  const b = list.find((x) => x.id === d.booking);
  const active = list.filter((x) => x.status === "Confirmed");
  const label =
    g.club +
    " • " +
    g.format +
    " • " +
    g.starts.toLocaleString("en-GB", { timeZone: "Asia/Dubai" });
  const commission = (amount) => Math.round(amount * settings.commission) / 100;
  if (action === "video") {
    check(owner && g.status === "Completed");
    const data = parse({
      url: z.union([z.literal("/sample.webm"), z.url({ protocol: /^https$/ })]),
      thumbnail: z.union([z.literal(""), z.url({ protocol: /^https$/ })]),
      provider: str,
      external_id: str,
      access: z.enum(["Private", "Participants"]),
    });
    await save(
      "videos",
      { ...data, game: g.id, status: "Ready" },
      (await one("select id from videos where game=$1", g.id))?.id,
    );
    await audit(data);
    return {};
  }
  if (action === "refund") {
    check(owner);
    const receipt = await one(
      "select p.id from payments p join bookings b on p.booking=b.id where b.game=$1 and b.id=$2 and p.status='Refund pending' and p.method='Manual' for update",
      g.id,
      d.booking,
    );
    check(receipt, "No pending manual refund");
    await save("payments", { status: "Refunded" }, receipt.id);
    await all(
      "update refunds set status='Refunded' where payment=$1",
      receipt.id,
    );
    await audit({
      game: g.id,
      payment: receipt.id,
      reference: str.parse(d.reference),
    });
    return {};
  }
  const pending =
    competitive && g.status === "Completed"
      ? await one(
          "select * from result_appeals where game=$1 and decision is null",
          g.id,
        )
      : null;
  const resolveAppeal = async (decision) => {
    check(
      admin && pending && d.appeal === pending.id,
      "Reload the open appeal.",
    );
    await save(
      "result_appeals",
      {
        decision,
        resolution: str.parse(d.reason),
        reviewer: me.id,
        resolved_at: new Date(),
      },
      pending.id,
    );
    await audit({
      game: g.id,
      appeal: pending.id,
      revision: pending.revision,
      decision,
    });
    for (const x of active)
      if (x.checked)
        await notify(
          x.player,
          g.sport + " · Score " + decision.toLowerCase() + " · " + label,
          x,
          "Results",
        );
  };
  if (action === "appeal.open" || action === "appeal.uphold") {
    check(competitive && g.status === "Completed");
    await one("select id from seasons where id=$1 for update", g.season_id);
    const result = await one("select * from match_results where game=$1", g.id);
    check(
      result && d.version && +new Date(d.version) === +result.updated_at,
      "Reload the current score.",
    );
    if (action === "appeal.uphold") {
      await resolveAppeal("Upheld");
      await syncTiers({ all }, g.sport_id, g.id);
      return {};
    }
    check(
      identity &&
        identity.sport === g.sport_id &&
        active.some(
          (x) =>
            x.player === me.id &&
            x.identity_id === identity.id &&
            x.participation === "identity" &&
            x.checked,
        ),
      "Use the checked-in sporting identity.",
    );
    check(!pending, "This result is already under review.");
    check(
      !(await one(
        "select id from result_appeals where game=$1 and revision=$2 and identity_id=$3",
        g.id,
        result.revision,
        identity.id,
      )),
      "You already appealed this score.",
    );
    const appeal = await save("result_appeals", {
      game: g.id,
      identity_id: identity.id,
      revision: result.revision,
      reason: str.parse(d.reason),
      evidence: JSON.stringify(result),
    });
    await syncTiers({ all }, g.sport_id, g.id);
    await audit({ game: g.id, appeal: appeal.id, revision: result.revision });
    for (const a of await all(
      "select id from profiles where role='admin' and active",
    ))
      await notify(a.id, g.sport + " · Score appeal · " + label, {
        game: g.id,
      });
    return {};
  }
  if (action === "ranking.verify" || action === "ranking.withdraw") {
    check(!pending, "Resolve the appeal before reviewing ranking credit.");
    const verify = action === "ranking.verify";
    check(
      competitive &&
        g.status === "Completed" &&
        (verify ? owner || (official && me.can_score) : admin),
      "Only authorized officials can review competition results.",
    );
    const row = await one(
      "select * from match_results where game=$1 for update",
      g.id,
    );
    check(
      row && d.version && +new Date(d.version) === +row.updated_at,
      "Result changed. Reload before reviewing.",
    );
    check(
      verify ? !row.ranking_verified_at : row.ranking_verified_at,
      "This result was already reviewed.",
    );
    if (verify) {
      check(
        row.scorer &&
          row.scorer !== me.id &&
          !active.some((x) => x.player === me.id),
        "An independent official must verify the result.",
      );
      check(
        +g.ends <= Date.now(),
        "Wait until the scheduled end before verifying.",
      );
      check(
        ["A", "B"].every((side) =>
          active.some((x) => x.checked && x.side === side && x.identity_id),
        ),
        "Both sides require checked-in participants.",
      );
    }
    await save(
      "match_results",
      {
        ranking_verified_at: verify ? new Date() : null,
        ranking_verified_by: verify ? me.id : null,
      },
      row.id,
    );
    await syncTiers({ all }, g.sport_id, g.id);
    await audit({
      game: g.id,
      previous: row.ranking_verified_by,
      reason: verify ? null : str.parse(d.reason),
    });
    for (const x of active.filter((x) => x.checked))
      await save("notifications", {
        player: x.player,
        identity_id: x.identity_id,
        game: g.id,
        topic: "Results",
        message:
          (verify ? "Verified for rankings" : "Credit withdrawn") +
          " · " +
          label,
      });
    return {};
  }
  let revision;
  if (action === "correct") {
    check(admin && competitive && g.status === "Completed");
    const season = await one(
      "select id,status from seasons where id=$1 for update",
      g.season_id,
    );
    check(
      !g.fixture ||
        season.status === "Active" ||
        (pending && season.status === "Completed"),
      "This season is locked.",
    );
    if (pending) await resolveAppeal("Corrected");
    else check(!d.appeal, "Reload the current appeal.");
    if (g.competition_kind === "Tournament")
      check(
        !(await one(
          "select id from season_fixtures where season=$1 and round_no>(select round_no from season_fixtures where id=$2)",
          season.id,
          g.fixture,
        )),
        "The next round has already been drawn.",
      );
    revision = await one("select * from match_results where game=$1", g.id);
    check(
      revision &&
        d.version &&
        new Date(d.version).getTime() === +revision.updated_at,
      "Reload this result before correcting it.",
    );
    await audit({
      game: g.id,
      reason: str.parse(d.reason),
      before: revision,
      players: await all(
        "select player,goals,assists,details,outcome from player_statistics where game=$1",
        g.id,
      ),
    });
  } else
    check(!["Cancelled", "Completed"].includes(g.status), "Match is closed");
  if (["join", "wait"].includes(action)) {
    check(
      player &&
        g.kind === "Match" &&
        g.available &&
        ["Open", "Confirmed"].includes(g.status) &&
        g.deadline > Date.now(),
      "Registration closed",
    );
    check(identity, "Confirm your primary sport before booking.");
    check(
      !competitive || identity.sport === g.sport_id,
      "Switch to the matching sporting identity before booking a competitive game.",
    );
    check(
      !g.minimum_tier ||
        levels.indexOf(identity.player_tier) >= levels.indexOf(g.minimum_tier),
      "Requires " + g.minimum_tier + " or higher for this sport.",
    );
    let nomination;
    if (g.challenge) {
      check(
        action === "join" &&
          identity.sport === g.sport_id &&
          g.status === "Open",
        "Only nominated players can confirm.",
      );
      nomination = g.rules?.racket
        ? await one(
            "select id,side from challenge_lineup where game=$1 and identity_id=$2 and member is null and booking is null",
            g.id,
            identity.id,
          )
        : await one(
            "select l.id,l.side from challenge_lineup l join club_members m on m.id=l.member where l.game=$1 and l.identity_id=$2 and m.left_at is null and l.booking is null for update of m",
            g.id,
            identity.id,
          );
      check(nomination, "An active nomination is required.");
      await one("select id from profiles where id=$1 for update", me.id);
      if (g.fixture && !g.rules.racket)
        check(
          !(await one(
            `select l.id from challenge_lineup l join matches m on m.id=l.game join challenges c on c.id=m.challenge join season_fixtures f on f.id=c.fixture join club_members a on a.id=l.member join club_members b on b.id=(select member from challenge_lineup where id=$3)
       where l.identity_id=$1 and l.booking is not null and f.season=$2 and a.club<>b.club and m.status!='Cancelled'`,
            identity.id,
            g.season_id,
            nomination.id,
          )),
          "You already represent another team this season.",
        );
      check(
        !(await one(
          "select b.id from bookings b join matches x on x.id=b.game where b.player=$1 and b.status='Confirmed' and x.challenge is not null and x.status not in ('Cancelled','Completed') and x.starts<$2 and x.ends>$3",
          me.id,
          g.ends,
          g.starts,
        )),
        "You already have a team fixture at that time.",
      );
    }
    const previous = list.find((x) => x.player === me.id);
    const waiting = action === "wait";
    check(
      !previous || (!waiting && previous.status === "Waiting"),
      "Already registered",
    );
    check(
      waiting ? g.count >= g.capacity : g.count < g.capacity,
      "Availability changed",
    );
    check(
      waiting || Number(d.price) === Number(g.price),
      "Review the updated price",
    );
    const booking = await save(
      "bookings",
      {
        game: g.id,
        player: me.id,
        ...(previous
          ? {}
          : identity.sport === g.sport_id
            ? { identity_id: identity.id, participation: "identity" }
            : { participation: "casual" }),
        status: waiting ? "Waiting" : "Confirmed",
      },
      previous?.id,
    );
    if (!waiting) {
      await save("match_players", {
        booking: booking.id,
        ...(nomination ? { side: nomination.side } : {}),
      });
      if (g.team_payment !== "Free") {
        const payment = await save("payments", {
          booking: booking.id,
          amount: g.price,
          method: "Test",
          status: "Pending",
        });
        check(
          sharedDemo ||
            !process.env.DATABASE_URL ||
            process.env.DEMO_MODE === "true",
          "Simulated checkout is disabled on this server.",
        );
        const result = await testGateway.authorize(payment, d.fail === true);
        await save(
          "payments",
          {
            status: result,
            commission: result === "Paid" ? commission(g.price) : 0,
          },
          payment.id,
        );
        if (result === "Failed") {
          await save("bookings", { status: "Cancelled" }, booking.id);
          await audit(payment.id);
          return { failed: true };
        }
      }
      if (nomination)
        await save("challenge_lineup", { booking: booking.id }, nomination.id);
      if (g.count + 1 === g.capacity)
        await notify(g.creator, "Match full • " + label, { game: g.id });
    }
    await notify(
      me.id,
      (waiting
        ? "Waitlisted"
        : g.team_payment === "Free"
          ? "Booking confirmed • No payment required"
          : "Booking confirmed • Test payment") +
        " • " +
        label,
      booking,
    );
    await audit(booking.id);
    return { id: booking.id };
  }
  const cancel = async (item) => {
    await save("bookings", { status: "Cancelled" }, item.id);
    if (item.payment === "Paid") {
      const status = item.method === "Test" ? "Refunded" : "Refund pending";
      await save("refunds", {
        payment: item.receipt,
        amount: item.amount,
        status,
      });
      await save("payments", { status }, item.receipt);
    }
    await all(
      "update notifications set expires_at=now() where game=$1 and player=$2 and topic='Reminders' and expires_at>now()",
      g.id,
      item.player,
    );
    await notify(item.player, "Booking cancelled • " + label, item);
  };
  if (action === "leave") {
    check(
      b &&
        (owner || (b.player === me.id && g.deadline > Date.now())) &&
        !b.checked &&
        g.status !== "In progress",
      "Cancellation unavailable",
    );
    await cancel(b);
    if (g.challenge) {
      if (g.rules?.racket)
        await all(
          "update challenge_lineup set booking=null where booking=$1",
          b.id,
        );
      else await all("delete from challenge_lineup where booking=$1", b.id);
      await all(
        "insert into notifications(player,identity_id,message,topic) select m.player,m.identity_id,$2,'Challenges' from challenges c join club_members m on m.club in (c.host,c.guest) where c.id=$1 and m.role='Captain' and m.left_at is null",
        g.challenge,
        "Roster place reopened · " + g.format,
      );
    }
    if (b.status === "Confirmed") {
      if (g.status === "Confirmed" && active.length <= g.minimum)
        await save("matches", { status: "Open" }, g.id);
      for (const w of list.filter((x) => x.status === "Waiting"))
        await notify(w.player, "Spot available • " + label, w);
    }
  } else if (action === "cancel") {
    check(owner);
    for (const item of list) await cancel(item);
    await save("matches", { status: "Cancelled" }, g.id);
    if (g.challenge)
      await all(
        "insert into notifications(player,identity_id,message,topic) select m.player,m.identity_id,$2,'Challenges' from challenges c join club_members m on m.club in (c.host,c.guest) where c.id=$1 and m.left_at is null",
        g.challenge,
        "Team fixture cancelled · " + g.format,
      );
  } else if (action === "paid") {
    check(official && b?.payment === "Pending");
    await save(
      "payments",
      { status: "Paid", commission: commission(b.amount) },
      b.receipt,
    );
  } else if (action === "check") {
    check(
      official &&
        b?.status === "Confirmed" &&
        g.kind === "Match" &&
        g.status !== "Draft",
    );
    if (g.challenge)
      check(
        g.status !== "Open" && b.side === d.side,
        "Confirm the fixture first and use the assigned team.",
      );
    await all(
      "update match_players set checked=true,side=$1 where booking=$2",
      z.enum(["A", "B"]).parse(d.side),
      b.id,
    );
  } else if (action === "status") {
    check(
      (owner ||
        (staff &&
          me.can_publish &&
          official &&
          !g.challenge &&
          g.status === "Draft" &&
          d.status === "Open")) &&
        g.kind === "Match",
    );
    const next = z
      .enum(["Open", "Draft", "Confirmed", "In progress"])
      .parse(d.status);
    if (g.challenge)
      check(
        next === "Confirmed" || next === "In progress",
        "Team fixtures cannot be republished.",
      );
    check(
      {
        Draft: ["Open"],
        Open: ["Draft", "Confirmed"],
        Confirmed: ["Open", "In progress"],
      }[g.status]?.includes(next) &&
        !(next === "Draft" && list.length) &&
        (!["Confirmed", "In progress"].includes(next) || g.count >= g.minimum),
      "Check minimum attendance and current status",
    );
    if (competitive && next !== "Draft")
      check(
        g.referee && (await eligibleOfficial(g.referee, g.venue, true)),
        "Assign an active scoring official first.",
      );
    if (g.challenge) {
      check(
        ["A", "B"].every(
          (side) =>
            active.filter(
              (b) =>
                b.side === side &&
                (g.team_payment === "Free" || b.payment === "Paid"),
            ).length ===
            g.capacity / 2,
        ),
        "Both sides must confirm every place and complete any required checkout.",
      );
    }
    await save("matches", { status: next }, g.id);
    if (g.challenge && next === "Confirmed")
      for (const b of active)
        await notify(
          b.player,
          "Venue confirmed both squads · " + label,
          b,
          g.fixture ? "Competitions" : "Challenges",
        );
  } else if (action === "finish") {
    check(
      official &&
        !competitive &&
        g.kind === "Match" &&
        ["Open", "Confirmed", "In progress"].includes(g.status),
      "Only an active friendly can be finished.",
    );
    check(
      +g.ends <= Date.now() ||
        (process.env.NODE_ENV === "test" && !process.env.DATABASE_URL),
      "Wait until the scheduled end.",
    );
    for (const x of list.filter((x) => x.status === "Waiting")) await cancel(x);
    await save("matches", { status: "Completed" }, g.id);
    await all(
      "update notifications set expires_at=now() where game=$1 and topic='Reminders' and expires_at>now()",
      g.id,
    );
    for (const x of active)
      await notify(x.player, "Friendly finished · " + label, x, "Bookings");
  } else if (action === "score" || revision) {
    check(
      competitive,
      "Friendlies are participation only. Finish without a score.",
    );
    check(
      revision || (official && g.referee === me.id),
      "Only the assigned scoring official can submit this result.",
    );
    check(
      (owner || (official && me.can_score)) &&
        g.kind === "Match" &&
        (revision || ["Confirmed", "In progress"].includes(g.status)),
    );
    check(
      +g.ends <= Date.now() ||
        (process.env.NODE_ENV === "test" && !process.env.DATABASE_URL),
      "Wait until the scheduled end to publish the result.",
    );
    const score = parse({ a: num, b: num });
    validateResult(g, score, d, check);
    const present = active.filter((x) => x.checked);
    check(present.length, "Check players in first");
    if (competitive)
      check(
        ["A", "B"].every((side) => present.some((p) => p.side === side)),
        "Check in both teams before scoring.",
      );
    const breakdown = validateDetails(
      g.sport,
      present,
      score,
      d.details,
      check,
    );
    const totals = { A: 0, B: 0 },
      help = { A: 0, B: 0 };
    for (const x of present) {
      const goals = g.records_goals ? num.parse(d.goals?.[x.id] ?? 0) : 0;
      const assists = g.records_goals
        ? num.parse(d.assists?.[x.id] ?? (revision ? x.assists : 0))
        : 0;
      const teamScore = x.side === "A" ? score.a : score.b;
      help[x.side] += assists;
      check(
        help[x.side] <= teamScore && goals + assists <= teamScore,
        "Assists must be for teammates’ goals, at most one per goal.",
      );
      totals[x.side] += goals;
      await all(
        "update match_players set goals=$1,assists=$3 where booking=$2",
        goals,
        x.id,
        assists,
      );
      const delta =
        (score.decider ? (score.decider === "A" ? 1 : -1) : score.a - score.b) *
        (x.side === "A" ? 1 : -1);
      // Keep legacy results for later confirmation. Casual attendance never earns a stat.
      if (x.participation !== "casual")
        await save(
          "player_statistics",
          {
            game: g.id,
            player: x.player,
            goals,
            assists,
            details: breakdown.get(x.id)
              ? JSON.stringify(breakdown.get(x.id))
              : null,
            outcome: delta === 0 ? "Draw" : delta > 0 ? "Win" : "Loss",
          },
          revision
            ? (
                await one(
                  "select id from player_statistics where game=$1 and player=$2",
                  g.id,
                  x.player,
                )
              ).id
            : undefined,
        );
      await notify(
        x.player,
        "Result published • " + score.a + " – " + score.b + " • " + label,
        x,
        "Results",
      );
    }
    check(
      totals.A <= score.a && totals.B <= score.b,
      "Goals exceed team score",
    );
    for (const item of list.filter((x) => x.status === "Waiting"))
      await cancel(item);
    await save(
      "match_results",
      {
        game: g.id,
        decider: null,
        explanation: null,
        ...score,
        revision: revision ? revision.revision + 1 : 1,
        scorer: me.id,
        ranking_verified_by: null,
        ranking_verified_at: null,
      },
      revision?.id,
    );
    await save("matches", { status: "Completed" }, g.id);
    if (revision) await syncTiers({ all }, g.sport_id, g.id);
    await all(
      "update notifications set expires_at=now() where game=$1 and topic='Reminders' and expires_at>now()",
      g.id,
    );
    if (g.fixture)
      await seasonNews(
        all,
        g.season_id,
        g.competition +
          (revision ? " · Corrected result" : " · New result") +
          " · " +
          (g.competition_kind === "League"
            ? "Standings updated"
            : "Draw updated"),
      );
  } else check(false);
  await audit({ game: g.id, booking: b?.id, status: d.status, side: d.side });
  return {};
}
const testGateway = {
  async authorize(payment, fail) {
    return fail ? "Failed" : "Paid";
  },
};
