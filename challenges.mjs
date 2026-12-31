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
    `select c.id,c.fixture,c.classification,c.sport,c.venue,c.host,c.guest,c.host_name,c.guest_name,c.starts,c.ends,c.price,c.side_size,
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

export async function challengeAction(
  { one, all, save, check, audit },
  me,
  i,
  action,
  d,
) {
  if (action === "challenge.propose") {
    check(i);
    const host = id.parse(d.host),
      guest = id.parse(d.guest),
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
    const names = await one(
      `select a.name host_name,b.name guest_name from clubs a join clubs b on b.sport=a.sport join sports s on s.id=a.sport where a.id=$1 and b.id=$2 and s.id=$3 and s.active and $4=any(s.side_sizes)`,
      host,
      guest,
      i.sport,
      side_size,
    );
    check(names, "Choose teams and a format in your active sport.");
    check(
      await one(
        "select f.id from facilities f join venues v on v.id=f.venue where f.venue=$1 and f.sport=$2 and v.active and f.active and f.capacity>=$3",
        venue,
        i.sport,
        2 * side_size,
      ),
      "No suitable facility at this venue.",
    );
    const proposal = {
      host,
      guest,
      venue,
      starts,
      ends,
      side_size,
      price,
      sport: i.sport,
      classification: z
        .enum(["Friendly", "Competitive"])
        .default("Friendly")
        .parse(d.classification),
      proposer: i.id,
      ...names,
    };
    const [a, b] = await captains(all, proposal, check);
    check(
      (await represents(one, host, i.id)) &&
        b !== i.id &&
        !(await represents(one, guest, i.id)),
    );
    const c = await save("challenges", proposal);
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
