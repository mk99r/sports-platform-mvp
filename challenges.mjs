import { z } from "zod";
const id = z.uuid();
const title = (c) =>
  c.host_name + " vs " + c.guest_name + " · " + c.side_size + "v" + c.side_size;
async function tell(all, targets, message, topic = "Challenges") {
  await all(
    "insert into notifications(player,identity_id,message,topic) select player,id,$2,$3 from sport_identities where id=any($1::uuid[])",
    targets,
    message,
    topic,
  );
}
async function captains(all, c, check) {
  const rows = await all(
    `select m.club,i.id from clubs t join club_members m on m.club=t.id and m.role='Captain' and m.left_at is null
 join sport_identities i on i.id=m.identity_id and i.sport=t.sport join profiles p on p.id=i.player and p.role='player' and p.active
 where t.sport=$1 and t.id in ($2,$3) order by t.id for update of t,m`,
    c.sport,
    c.host,
    c.guest,
  );
  check(
    rows.length === 2 && rows[0].id !== rows[1].id,
    "Choose two teams with different active captains.",
  );
  return [c.host, c.guest].map((t) => rows.find((r) => r.club === t).id);
}
async function represents(one, club, identity) {
  return !!(await one(
    "select id from club_members where club=$1 and identity_id=$2 and left_at is null and (role='Captain' or can_challenge) for update",
    club,
    identity,
  ));
}
export async function challengeState(all, me, i) {
  const player = me.role === "player";
  if ((!i && player) || me.role === "staff") return [];
  const rows = await all(
    `select c.id,c.fixture,c.team_payment,c.held_facility,c.hold_until,exists(select 1 from staff_assignments sa where sa.game=g.id) official_assigned,c.classification,c.sport,c.venue,c.host,c.guest,c.host_name,c.guest_name,c.starts,c.ends,c.price,c.side_size,
 v.name venue_name,s.name sport_name,g.id game,f.name pitch,r.a,r.b,r.decider,r.ranking_verified_at verified,
 exists(select 1 from result_appeals a where a.game=g.id and a.decision is null) disputed,
 case when g.id is not null then g.status when c.status in ('Proposed','Accepted') and c.starts<=now() then 'Expired' else c.status end status
 from challenges c join sports s on s.id=c.sport join venues v on v.id=c.venue
 left join matches g on g.challenge=c.id left join facilities f on f.id=g.facility left join match_results r on r.game=g.id
 where ` +
      (player
        ? `c.sport=$1 and exists(select 1 from club_members m where m.identity_id=$2 and m.club in (c.host,c.guest) and m.left_at is null)`
        : "c.status='Accepted' and c.starts>now()" +
          (me.role === "manager" ? " and c.venue=$1" : "")) +
      " order by c.starts desc",
    ...(player ? [i.sport, i.id] : me.role === "manager" ? [me.venue] : []),
  );
  if (player) {
    const games = rows.map((c) => c.game).filter(Boolean);
    const lineup = games.length
      ? await all(
          `select l.id,l.game,l.member,l.side,l.name,l.identity_id=$1 as self,l.booking is not null as confirmed
 from challenge_lineup l where l.game=any($2::uuid[]) order by l.side,l.name`,
          i.id,
          games,
        )
      : [];
    const responses = games.length
      ? await all(
          `select a.game,a.member,a.response from fixture_availability a
join club_members cm on cm.id=a.member and cm.left_at is null
join club_members mine on mine.club=cm.club and mine.identity_id=$1 and mine.left_at is null
where a.game=any($2::uuid[]) and (mine.role='Captain' or mine.id=cm.id)`,
          i.id,
          games,
        )
      : [];
    const help = games.length
      ? await all(
          "select h.game,h.club from fixture_help h join club_members m on m.club=h.club where m.identity_id=$1 and m.left_at is null and h.game=any($2::uuid[])",
          i.id,
          games,
        )
      : [];
    for (const c of rows) {
      c.lineup = lineup.filter((l) => l.game === c.game);
      c.responses = responses.filter((r) => r.game === c.game);
      c.help = help.filter((h) => h.game === c.game).map((h) => h.club);
    }
  }
  return rows;
}

export async function opponentState(all, i) {
  const rows = await all(
    `select o.id,o.team_payment,o.host,o.venue,o.starts,o.ends,o.classification,o.level,o.side_size,o.price,
v.name venue_name,v.location,t.name host_name,t.city,
(select count(*)::int from club_members m where m.club=t.id and m.left_at is null and m.availability='Available') available,
(select count(*)::int from club_members m where m.club=t.id and m.left_at is null) members,
exists(select 1 from club_members m where m.club=t.id and m.identity_id=$2 and m.left_at is null and (m.role='Captain' or m.can_challenge)) managed
from opponent_search o join venues v on v.id=o.venue join clubs t on t.id=o.host and t.sport=o.sport
where o.sport=$1 and not o.closed and o.starts>now() and v.active order by o.starts`,
    i.sport,
    i.id,
  );
  if (!rows.length) return [];
  const ids = rows.map((o) => o.id);
  const requests = await all(
    `select r.search,r.guest,c.name,c.city from opponent_requests r join clubs c on c.id=r.guest join opponent_search o on o.id=r.search
where r.search=any($1::uuid[]) and exists(select 1 from club_members m where m.identity_id=$2 and m.left_at is null and m.club in(o.host,r.guest) and (m.role='Captain' or m.can_challenge))`,
    ids,
    i.id,
  );
  const form = await all(
    `select t.id club,recent.* from clubs t cross join lateral (
 select m.starts,case when t.id=c.host then c.guest_name else c.host_name end opponent,
 case when t.id=c.host then r.a else r.b end scored,case when t.id=c.host then r.b else r.a end conceded,
 case when r.decider is null then null else (r.decider='A')=(c.host=t.id) end won_tie
 from challenges c join matches m on m.challenge=c.id join match_results r on r.game=m.id
 where t.id in(c.host,c.guest) and m.classification='Competitive' and m.status='Completed' and r.ranking_verified_at is not null
 and not exists(select 1 from result_appeals a where a.game=m.id and a.decision is null)
 order by m.starts desc limit 5) recent where t.id=any($1::uuid[])`,
    [...new Set(rows.map((r) => r.host))],
  );
  return rows.map((o) => ({
    ...o,
    requests: requests.filter((r) => r.search === o.id),
    form: form.filter((f) => f.club === o.host),
  }));
}

async function checkSlot(one, check, c) {
  const day =
    Math.floor((+c.starts + 14400000) / 86400000) * 86400000 - 14400000;
  const free =
    c.starts > Date.now() &&
    (await one(
      `select f.id from facilities f join venues v on v.id=f.venue join facility_availability a on a.facility=f.id join sports s on s.id=f.sport
where f.venue=$1 and f.sport=$2 and v.active and f.active and s.active and f.capacity>=$3 and $4=any(s.side_sizes)
and not exists(select 1 from active_team_holds h where h.facility=f.id and h.id is distinct from $9 and h.starts<$7 and h.ends>$8) and a.opens<=$5::numeric and a.closes>=$6::numeric and not exists(select 1 from matches m where m.facility=f.id and m.status!='Cancelled' and m.starts<$7 and m.ends>$8) order by f.id limit 1`,
      c.venue,
      c.sport,
      2 * c.side_size,
      c.side_size,
      (+c.starts - day) / 3600000,
      (+c.ends - day) / 3600000,
      c.ends,
      c.starts,
      c.id || null,
    ));
  check(free, "No free facility for that time and format.");
  check(
    !(await one(
      `select m.id from matches m join challenges x on x.id=m.challenge where m.status!='Cancelled' and m.starts<$1 and m.ends>$2 and (x.host in ($3,$4) or x.guest in ($3,$4))`,
      c.ends,
      c.starts,
      c.host,
      c.guest || null,
    )),
    "A team already has a fixture at this time.",
  );
  return free.id;
}

// Lock before checking occupancy so another writer cannot book the last court
// while this transaction is choosing it. No hold for a public listing.
async function reservation(all, one, check, c) {
  const venue = await one(
    "select hold_minutes from venues where id=$1 and active for share",
    c.venue,
  );
  check(venue, "Venue unavailable.");
  if (!venue.hold_minutes) return {};
  await all(
    "select id from facilities where venue=$1 and sport=$2 and active order by id for update",
    c.venue,
    c.sport,
  );
  const held_facility = await checkSlot(one, check, c);
  const { hold_until } = await one(
    "select least($1::timestamptz,now()+$2::integer*interval '1 minute') hold_until",
    c.starts,
    venue.hold_minutes,
  );
  return { held_facility, hold_until };
}

async function searchAction({ one, all, save, check, audit }, i, action, d) {
  check(i);
  const o = await one(
    "select * from opponent_search where id=$1 and sport=$2 and starts>now() and not closed for update",
    id.parse(d.search),
    i.sport,
  );
  check(o, "This search is closed or unavailable.");
  const home = await represents(one, o.host, i.id);
  if (action === "challenge.close") {
    check(home);
    await save("opponent_search", { closed: true }, o.id);
  } else {
    const guest = id.parse(d.guest);
    check(guest !== o.host);
    const away = await represents(one, guest, i.id);
    if (action === "challenge.retract") {
      check(away);
      check(
        await one(
          "delete from opponent_requests where search=$1 and guest=$2 returning guest",
          o.id,
          guest,
        ),
      );
    } else {
      const c = {
        host: o.host,
        guest,
        venue: o.venue,
        sport: o.sport,
        starts: o.starts,
        ends: o.ends,
        side_size: o.side_size,
        classification: o.classification,
        price: o.price,
      };
      const [a, b] = await captains(all, c, check);
      await checkSlot(one, check, c);
      if (action === "challenge.apply") {
        check(
          away && !home && i.id !== o.proposer,
          "Represent a different team to request this game.",
        );
        check(
          await one(
            "insert into opponent_requests(search,guest,responder) values($1,$2,$3) on conflict do nothing returning guest",
            o.id,
            guest,
            i.id,
          ),
          "Already requested.",
        );
        await tell(all, [a], "New opponent request · Review in Challenges");
      } else {
        check(action === "challenge.select" && home && !away);
        const request = await one(
          "select responder from opponent_requests where search=$1 and guest=$2",
          o.id,
          guest,
        );
        check(
          request &&
            request.responder !== i.id &&
            (await represents(one, guest, request.responder)) &&
            !(await represents(one, o.host, request.responder)),
          "Opponent must renew their request.",
        );
        const names = await one(
          "select h.name host_name,g.name guest_name from clubs h,clubs g where h.id=$1 and g.id=$2",
          o.host,
          guest,
        );
        const match = await save("challenges", {
          ...c,
          ...names,
          status: "Accepted",
          team_payment: o.team_payment,
          ...(await reservation(all, one, check, c)),
          proposer: i.id,
          responder: request.responder,
        });
        await save(
          "opponent_search",
          { closed: true, challenge: match.id },
          o.id,
        );
        await tell(all, [a, b], "Awaiting venue approval · " + title(match));
      }
    }
  }
  if (action === "challenge.close" || action === "challenge.select") {
    const others = await all(
      "select distinct r.responder from opponent_requests r where r.search=$1 and r.guest is distinct from $2::uuid",
      o.id,
      action === "challenge.select" ? d.guest : null,
    );
    if (others.length) {
      const host = await one("select name from clubs where id=$1", o.host);
      await tell(
        all,
        others.map((r) => r.responder),
        host.name +
          (action === "challenge.close"
            ? " closed the opponent search."
            : " chose another opponent."),
      );
    }
  }
  await audit({ search: o.id, guest: d.guest });
  return {};
}

export async function challengeAction(
  { one, all, save, check, audit },
  me,
  i,
  action,
  d,
) {
  if (
    [
      "challenge.apply",
      "challenge.select",
      "challenge.close",
      "challenge.retract",
    ].includes(action)
  )
    return searchAction({ one, all, save, check, audit }, i, action, d);
  if (action === "challenge.slots") {
    check(i && (await represents(one, id.parse(d.host), i.id)));
    const day = new Date(z.iso.date().parse(d.day) + "T00:00:00+04:00");
    const duration = z.coerce.number().int().min(15).max(240).parse(d.duration);
    const size = z.coerce.number().int().positive().max(100).parse(d.size);
    check(
      await one(
        "select id from sports where id=$1 and active and $2=any(side_sizes)",
        i.sport,
        size,
      ),
    );
    return {
      slots: await all(
        `select distinct $1::timestamptz+n*interval '1 minute' as start from generate_series(0,1439,30) n
    join facilities f on f.venue=$2 and f.sport=$3 join facility_availability a on a.facility=f.id join venues v on v.id=f.venue
    where f.active and v.active and f.capacity>=$4 and n>=a.opens*60 and n+$5<=a.closes*60 and $1::timestamptz+n*interval '1 minute'>now()
    and not exists(select 1 from matches g join challenges c on c.id=g.challenge where $6::uuid in(c.host,c.guest) and g.status!='Cancelled' and g.starts<$1::timestamptz+(n+$5)*interval '1 minute' and g.ends>$1::timestamptz+n*interval '1 minute')
    and not exists(select 1 from active_team_holds h where h.facility=f.id and h.starts<$1::timestamptz+(n+$5)*interval '1 minute' and h.ends>$1::timestamptz+n*interval '1 minute')
    and not exists (select 1 from matches m where m.facility=f.id and m.status!='Cancelled' and m.starts<$1::timestamptz+(n+$5)*interval '1 minute' and m.ends>$1::timestamptz+n*interval '1 minute') order by start`,
        day,
        id.parse(d.venue),
        i.sport,
        size * 2,
        duration,
        d.host,
      ),
    };
  }
  if (action === "challenge.propose" || action === "challenge.publish") {
    check(i);
    const host = id.parse(d.host),
      guest = action === "challenge.publish" ? null : id.parse(d.guest),
      venue = id.parse(d.venue);
    const starts = z.coerce.date().parse(d.starts);
    const ends = new Date(
      +starts +
        60000 * z.coerce.number().int().min(15).max(240).parse(d.duration),
    );
    const side_size = z.coerce.number().int().positive().parse(d.size);
    const price = z.coerce
      .number()
      .nonnegative()
      .max(999999)
      .multipleOf(0.01)
      .parse(d.price);
    check(
      host !== guest && starts > Date.now(),
      "Choose another team and a future start.",
    );
    const classification = z
      .enum(["Friendly", "Competitive"])
      .default("Friendly")
      .parse(d.classification);
    const policy = await one(
      "select team_payment from venues where id=$1 and active",
      venue,
    );
    check(
      policy && (policy.team_payment !== "Free" || price === 0),
      "This venue only accepts free team proposals.",
    );
    const terms = {
      team_payment: policy.team_payment,
      host,
      venue,
      starts,
      ends,
      side_size,
      price,
      sport: i.sport,
      classification,
      proposer: i.id,
    };
    check(await represents(one, host, i.id));
    await checkSlot(one, check, { ...terms, guest });
    if (!guest) {
      check(
        await one(
          "select id from clubs where id=$1 and sport=$2",
          host,
          i.sport,
        ),
      );
      const level = z
        .enum([
          "All levels",
          "Beginner",
          "Amateur",
          "Semi-Pro",
          "Pro",
          "Superstar",
        ])
        .parse(d.level);
      const listing = await save("opponent_search", { ...terms, level });
      await audit({ search: listing.id });
      return { id: listing.id };
    }
    const names = await one(
      `select a.name host_name,b.name guest_name from clubs a join clubs b on b.sport=a.sport join sports s on s.id=a.sport where a.id=$1 and b.id=$2 and s.id=$3 and s.active and $4=any(s.side_sizes)`,
      host,
      guest,
      i.sport,
      side_size,
    );
    check(names, "Choose teams and a format in your active sport.");
    const proposal = { ...terms, guest, ...names };
    const [a, b] = await captains(all, proposal, check);
    check(
      (await represents(one, host, i.id)) &&
        b !== i.id &&
        !(await represents(one, guest, i.id)),
    );
    const c = await save("challenges", {
      ...proposal,
      ...(await reservation(all, one, check, proposal)),
    });
    await tell(all, [b], "Challenge invitation · " + title(c));
    await audit({ challenge: c.id });
    return { id: c.id };
  }
  if (action === "challenge.respond") {
    const c = await one(
      "select * from challenges where id=$1 and starts>now() and status in ('Proposed','Accepted') for update",
      id.parse(d.challenge),
    );
    check(c, "Challenge expired or already resolved.");
    const status = z
      .enum(["Accepted", "Declined", "Withdrawn", "Rejected"])
      .parse(d.status);
    if (status === "Rejected") {
      check(
        c.status === "Accepted" &&
          (me.role === "admin" ||
            (me.role === "manager" && me.venue === c.venue)),
      );
    } else check(i && i.sport === c.sport);
    if (c.fixture) {
      check(
        status === "Rejected",
        "Competition fixtures are managed by the organizer.",
      );
      await save("challenges", { status }, c.id);
      await tell(
        all,
        [c.proposer, c.responder],
        "Venue declined · " + title(c),
      );
      await audit({ challenge: c.id, status });
      return {};
    }
    if (status === "Accepted") await checkSlot(one, check, c);
    const [a, b] = await captains(all, c, check);
    if (status !== "Rejected") {
      const home = await represents(one, c.host, i.id),
        away = await represents(one, c.guest, i.id);
      if (status === "Withdrawn")
        check(home || (c.status === "Accepted" && away));
      else
        check(c.status === "Proposed" && away && !home && i.id !== c.proposer);
    }
    await save(
      "challenges",
      { status, ...(status === "Accepted" ? { responder: i.id } : {}) },
      c.id,
    );
    await tell(all, [a, b], title(c) + " · " + status);
    await audit({ challenge: c.id, status });
    return {};
  }
  check(
    i &&
      [
        "challenge.nominate",
        "challenge.release",
        "challenge.availability",
        "challenge.help",
      ].includes(action),
  );
  const g = await one(
    `select m.id,c.host,c.guest,c.side_size,m.format from matches m join challenges c on c.id=m.challenge
 where m.id=$1 and m.sport_id=$2 and m.status='Open' and m.deadline>now() for update of m`,
    id.parse(d.game),
    i.sport,
  );
  check(g, "Lineup changes are closed.");
  const club = id.parse(d.club),
    side = club === g.host ? "A" : "B";
  check([g.host, g.guest].includes(club));
  const captain = await one(
    "select id from club_members where club=$1 and role='Captain' and identity_id=$2 and left_at is null for update",
    club,
    i.id,
  );
  if (action === "challenge.availability") {
    const member = await one(
      "select id from club_members where club=$1 and identity_id=$2 and left_at is null for update",
      club,
      i.id,
    );
    check(member, "Join this team first.");
    check(
      !(await one(
        "select id from challenge_lineup where game=$1 and identity_id=$2",
        g.id,
        i.id,
      )),
      "Resolve your existing nomination or booking first.",
    );
    const response = z
      .enum(["Available", "Maybe", "Unavailable"])
      .parse(d.response);
    await all(
      "insert into fixture_availability(game,member,response) values($1,$2,$3) on conflict(game,member) do update set response=excluded.response",
      g.id,
      member.id,
      response,
    );
    return {};
  }
  if (action === "challenge.help") {
    check(captain, "Only the team captain can request replacement help.");
    if (z.boolean().parse(d.enabled)) {
      const { n } = await one(
        "select count(*)::int n from challenge_lineup where game=$1 and side=$2",
        g.id,
        side,
      );
      check(
        n < g.side_size,
        "Release a pending nomination before requesting a replacement.",
      );
      await all(
        "insert into fixture_help(game,club) values($1,$2) on conflict do nothing",
        g.id,
        club,
      );
    } else
      await all(
        "delete from fixture_help where game=$1 and club=$2",
        g.id,
        club,
      );
    await audit({ game: g.id, club, enabled: d.enabled });
    return {};
  }
  if (action === "challenge.release") {
    const row = await one(
      "select * from challenge_lineup where id=$1 and game=$2 and side=$3 and booking is null",
      id.parse(d.entry),
      g.id,
      side,
    );
    check(
      row && (captain || row.identity_id === i.id),
      "Only pending nominations can be released.",
    );
    await all("delete from challenge_lineup where id=$1", row.id);
    await tell(all, [row.identity_id], "Nomination closed · " + g.format);
  } else {
    check(captain);
    const member = await one(
      `select m.id,m.identity_id,p.name from club_members m join sport_identities i on i.id=m.identity_id
 join profiles p on p.id=m.player where m.id=$1 and m.club=$2 and m.left_at is null and i.sport=$3 and p.active and p.role='player' for update of m`,
      id.parse(d.member),
      club,
      i.sport,
    );
    check(member, "Choose an active member.");
    check(
      !(await one(
        "select member from fixture_availability where game=$1 and member=$2 and response='Unavailable'",
        g.id,
        member.id,
      )),
      "This player is unavailable for this fixture.",
    );
    check(
      !(await one(
        "select id from challenge_lineup where game=$1 and identity_id=$2",
        g.id,
        member.identity_id,
      )),
      "Player already nominated for this fixture.",
    );
    check(
      (
        await one(
          "select count(*)::int n from challenge_lineup where game=$1 and side=$2",
          g.id,
          side,
        )
      ).n < g.side_size,
      "Lineup is full.",
    );
    await save("challenge_lineup", {
      game: g.id,
      side,
      member: member.id,
      name: member.name,
      identity_id: member.identity_id,
    });
    await all(
      "delete from fixture_help where game=$1 and club=$2 and (select count(*) from challenge_lineup where game=$1 and side=$3)>=$4",
      g.id,
      club,
      side,
      g.side_size,
    );
    await tell(
      all,
      [member.identity_id],
      "Confirm your place in Teams · " + g.format,
    );
  }
  await audit({ game: g.id, club, member: d.member, entry: d.entry });
  return {};
}

export async function prepareFixture({ one, all, save, check }, me, d) {
  const c = await one(
    "select * from challenges where id=$1 and status='Accepted' and starts>now() for update",
    id.parse(d.challenge),
  );
  check(
    c &&
      !d.id &&
      (me.role === "admin" || (me.role === "manager" && me.venue === c.venue)),
    "This proposal cannot be scheduled.",
  );
  if (c.fixture && !c.host) {
    const people = await all(
      `select i.id,p.name,case when f.home=e.id then 'A' else 'B' end side
 from season_fixtures f join season_entries e on e.id in (f.home,f.away)
 join sport_identities i on i.id in (e.applicant,e.partner) join profiles p on p.id=i.player
 where f.id=$1 and e.status='Approved' and i.sport=$2 and p.active and p.role='player' order by i.id for update of i`,
      c.fixture,
      c.sport,
    );
    check(people.length === 2 * c.side_size, "Entrants no longer eligible.");
    const ids = people.map((p) => p.id);
    check(
      !(await one(
        "select l.id from challenge_lineup l join matches m on m.id=l.game where l.identity_id=any($1::uuid[]) and m.status!='Cancelled' and m.starts<$2 and m.ends>$3",
        ids,
        c.ends,
        c.starts,
      )),
      "Entrant has another fixture at that time.",
    );
    await save("challenges", { status: "Scheduled" }, c.id);
    await tell(
      all,
      ids,
      "Confirm your place in Tournaments · " + title(c),
      "Competitions",
    );
    return { ...c, people };
  }
  const targets = await captains(all, c, check);
  check(
    !(await one(
      `select g.id from matches g join challenges x on x.id=g.challenge where g.status!='Cancelled' and g.starts<$1 and g.ends>$2 and (x.host in ($3,$4) or x.guest in ($3,$4))`,
      c.ends,
      c.starts,
      c.host,
      c.guest,
    )),
    "A team already has a fixture at this time.",
  );
  await save("challenges", { status: "Scheduled" }, c.id);
  await tell(
    all,
    targets,
    "Fixture scheduled · Nominate your players · " + title(c),
  );
  return c;
}
export function fixtureTerms(c) {
  return {
    format: title(c),
    kind: "Match",
    status: "Open",
    price: c.price,
    starts: c.starts,
    ends: c.ends,
    deadline: c.starts,
    capacity: 2 * c.side_size,
    minimum: 2 * c.side_size,
  };
}
