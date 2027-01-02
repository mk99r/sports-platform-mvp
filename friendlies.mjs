// Schedule only the two local demo venues and their named facilities.
const formats = {
  Football: [
    "Pitch 01",
    [
      ["5v5", 10, 35],
      ["7v7", 14, 45],
      ["6v6", 12, 40],
    ],
  ],
  Cricket: ["Ground 01", [["8v8", 16, 30]]],
  Basketball: [
    "Court 01",
    [
      ["3v3", 6, 30],
      ["5v5", 10, 35],
    ],
  ],
  Badminton: [
    "Badminton Court 01",
    [
      ["2v2", 4, 30],
      ["1v1", 2, 45],
    ],
  ],
  Tennis: [
    "Tennis Court 01",
    [
      ["1v1", 2, 50],
      ["2v2", 4, 30],
    ],
  ],
};
const hour = 3600000,
  day = 24 * hour;
export async function fillDemoSchedule(
  { all, save, one },
  now = Date.now(),
  prefix = "friendly-demo-",
) {
  const start = Math.floor((now + 4 * hour) / day) * day - 4 * hour;
  const version = prefix + start;
  if (
    await one("select version from schema_migrations where version=$1", version)
  )
    return;
  const created = [];
  const courts =
    await all(`select f.id,f.name,f.capacity,s.name sport,p.id creator,a.opens,a.closes
 from facilities f join venues v on v.id=f.venue join sports s on s.id=f.sport
 join facility_availability a on a.facility=f.id
 join venue_members vm on vm.venue=v.id join profiles p on p.id=vm.player
 where ((v.name='Kick Sports' and p.email='manager@playra.test') or (v.name='Sevens Club' and p.email='sevens@playra.test')) and p.active and p.role='manager'
 and s.active and f.active and v.active for update of f`);
  for (const court of courts) {
    const config = formats[court.sport];
    if (
      !config ||
      (court.name !== config[0] &&
        !(court.sport === "Football" && court.name === "Pitch 02"))
    )
      continue;
    const variants = config[1].filter(
      ([, capacity]) => capacity <= court.capacity,
    );
    if (!variants.length) continue;
    const slots = await all(
      "select starts,ends,kind,status from matches where facility=$1 and starts<$2 and ends>$3 union all select starts,ends,'Block','Open' from active_team_holds where facility=$1 and starts<$2 and ends>$3",
      court.id,
      new Date(start + 14 * day),
      new Date(start),
    );
    for (let i = 0; i < 14; i++) {
      const midnight = start + i * day;
      let count = slots.filter(
        (s) =>
          s.kind === "Match" &&
          ["Open", "Confirmed"].includes(s.status) &&
          +s.starts > now &&
          +s.starts >= midnight &&
          +s.starts < midnight + day,
      ).length;
      // Respect holds, custom hours and previously cancelled times.
      for (const h of [
        16, 18, 20, 22, 14, 17, 19, 21, 23, 15, 13, 12, 11, 10, 9, 8, 7, 6,
      ]) {
        if (count >= 3) break;
        const from = midnight + h * hour,
          to = from + hour;
        if (
          from <= now + 600000 ||
          h < court.opens ||
          h + 1 > court.closes ||
          slots.some((s) => +s.starts < to && +s.ends > from)
        )
          continue;
        const [format, capacity, price] =
          variants[(i + count) % variants.length];
        const game = await save("matches", {
          facility: court.id,
          creator: court.creator,
          kind: "Match",
          format,
          starts: new Date(from),
          ends: new Date(to),
          deadline: new Date(from - 600000),
          minimum: Math.min(4, capacity),
          capacity,
          price,
          skill: "All levels",
          status: "Open",
        });
        created.push(game.id);
        count++;
      }
    }
  }
  await save("schema_migrations", { version });
  return created;
}

// One backfill for the optional local community, then only newly generated fixtures.
// Keep manual schedules, existing rosters and cancellations untouched.
export async function seedAttendance({ one, all, save }, created = []) {
  const marker = "rak-attendance-v2";
  if (
    !(await one(
      "select 1 from schema_migrations where version='rak-community-demo-v1'",
    ))
  )
    return;
  const first = !(await one(
    "select 1 from schema_migrations where version=$1",
    marker,
  ));
  if (!first && !created.length) return;
  const games = await all(
    `select m.*,s.name sport,f.name pitch,v.name club from matches m
 join sports s on s.id=m.sport_id join facilities f on f.id=m.facility
 join venues v on v.id=f.venue join profiles p on p.id=m.creator
 where ($1::boolean or m.id=any($2::uuid[])) and m.published_individual and (m.classification='Friendly' or m.id=any($2::uuid[]))
 and m.status='Open' and m.deadline>now() and m.deadline=m.starts-interval '10 minutes'
 and m.ends=m.starts+interval '1 hour' and (not $1::boolean or m.starts<now()+interval '14 days')
 and ((v.name='Kick Sports' and p.email='manager@playra.test') or (v.name='Sevens Club' and p.email='sevens@playra.test'))
 and not exists(select 1 from bookings b where b.game=m.id)
 order by m.starts,v.name,f.name for update of m`,
    first,
    created,
  );
  const people =
    await all(`select i.player,i.id,i.sport from sport_identities i join profiles p on p.id=i.player
 join sports s on s.id=i.sport where p.active and p.role='player' and i.is_primary
 and p.email ~ ('^'||lower(s.name)||'([1-9]|[1-4][0-9]|50)@playra[.]test$') order by p.email`);
  const busy = new Map();
  function reserve(player, game) {
    if (!busy.has(player)) busy.set(player, []);
    busy.get(player).push(game);
  }
  for (const b of await all(`select b.player,m.starts,m.ends from bookings b join matches m on m.id=b.game
 where b.status in ('Confirmed','Waiting') and m.ends>now() and m.status!='Cancelled'`))
    reserve(b.player, b);
  const order = new Map();
  for (const g of games) {
    if (
      !formats[g.sport]?.[1].some(
        ([label, size, price]) =>
          g.format === label &&
          g.capacity === size &&
          Number(g.price) === price,
      )
    )
      continue;
    const date = Math.floor((+g.starts + 4 * hour) / day);
    const key = g.facility + date + g.classification;
    const slot = order.get(key) || 0;
    order.set(key, slot + 1);
    const offset =
      g.club === "Kick Sports" ? 0 : g.pitch === "Pitch 02" ? 2 : 1;
    const variant = (slot + date + offset) % 3;
    const target =
      variant === 0
        ? g.capacity
        : variant === 1
          ? g.capacity - 1
          : Math.max(1, Math.floor(g.capacity * (0.32 + (date % 4) * 0.1)));
    const wait = target === g.capacity ? (date + offset) % 3 : 0;
    const pool = people.filter(
      (p) =>
        p.sport === g.sport_id &&
        !busy
          .get(p.player)
          ?.some((b) => b.starts < g.ends && b.ends > g.starts),
    );
    if (pool.length < target) continue;
    const chosen = Array.from(
      { length: Math.min(pool.length, target + wait) },
      (_, k) => pool[(date * 7 + slot * 17 + offset * 11 + k) % pool.length],
    );
    for (const p of chosen) reserve(p.player, g);
    await all(
      `with added as (
 insert into bookings(game,player,identity_id,participation,status)
 select $1,i.player,i.id,'identity',case when t.n<=$3 then 'Confirmed' else 'Waiting' end
 from unnest($2::uuid[]) with ordinality t(id,n) join sport_identities i on i.id=t.id
 returning id,status
 ), roster as (insert into match_players(booking) select id from added where status='Confirmed')
 insert into payments(booking,amount,status,method,commission)
 select added.id,$4::numeric,'Paid','Test',round($4::numeric*settings.commission)/100 from added cross join settings where status='Confirmed'`,
      g.id,
      chosen.map((p) => p.id),
      target,
      g.price,
    );
  }
  if (first) await save("schema_migrations", { version: marker });
}

// In the expanded local demo, add nine officiated games to each day's
// 21 public friendlies. Never reclassify a published game or repurpose a slot.
export async function fillCompetitiveSchedule(q, now = Date.now()) {
  const { one, all, save } = q;
  if (
    !(await one(
      "select 1 from schema_migrations where version='rak-competitive-demo-v1'",
    ))
  )
    return;
  const start = Math.floor((now + 4 * hour) / day) * day - 4 * hour;
  const courts =
    await all(`select f.id,f.name,s.name sport,v.name club,p.id creator,r.id referee,a.opens,a.closes,f.capacity
 from facilities f join sports s on s.id=f.sport join venues v on v.id=f.venue
 join facility_availability a on a.facility=f.id
 join venue_members vm on vm.venue=v.id join profiles p on p.id=vm.player
 join venue_members rm on rm.venue=v.id join profiles r on r.id=rm.player
 where p.active and p.role='manager' and r.active and r.role='staff' and rm.can_score and f.active and s.active and v.active
 and ((v.name='Kick Sports' and p.email='manager@playra.test' and r.email='staff@playra.test')
 or (v.name='Sevens Club' and p.email='sevens@playra.test' and r.email='sevens.ref@playra.test'))
 order by s.display_order,v.name,f.name for update of f`);
  const slots = await all(
    `select m.facility,m.starts,m.ends,a.player referee from matches m left join staff_assignments a on a.game=m.id
 where m.starts<$2 and m.ends>$1 union all select facility,starts,ends,null from active_team_holds where starts<$2 and ends>$1`,
    new Date(start),
    new Date(start + 14 * day),
  );
  const created = [];
  for (let i = 0; i < 14; i++) {
    const midnight = start + i * day;
    const version = "competitive-slots-" + midnight;
    if (
      await one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      continue;
    const queue = [
      ...courts,
      ...courts.filter((c) => ["Cricket", "Basketball"].includes(c.sport)),
    ];
    for (const [j, c] of queue.entries()) {
      const config = formats[c.sport];
      if (
        !config ||
        !(
          c.name === config[0] ||
          (c.sport === "Football" && c.name === "Pitch 02")
        )
      )
        continue;
      const variants = config[1].filter((v) => v[1] <= c.capacity);
      if (!variants.length) continue;
      const seed = Math.floor((midnight + 4 * hour) / day) + j;
      const times = [
        17, 19, 21, 15, 13, 11, 9, 10, 12, 14, 16, 18, 20, 22, 8, 7, 6, 23,
      ];
      const h = times.find((t) => {
        const from = midnight + t * hour;
        return (
          t >= c.opens &&
          t + 1 <= c.closes &&
          from > now + 600000 &&
          !slots.some(
            (b) =>
              (b.facility === c.id || b.referee === c.referee) &&
              +b.starts < from + hour &&
              +b.ends > from,
          )
        );
      });
      if (!h) continue;
      const [format, capacity, price] = variants[seed % variants.length];
      const from = midnight + h * hour;
      const g = await save("matches", {
        facility: c.id,
        creator: c.creator,
        kind: "Match",
        classification: "Competitive",
        format,
        capacity,
        minimum: Math.min(4, capacity),
        price,
        starts: new Date(from),
        ends: new Date(from + hour),
        deadline: new Date(from - 600000),
        skill: "All levels",
        status: "Open",
        recording_scheduled: seed % 2 === 0,
      });
      await save("staff_assignments", { game: g.id, player: c.referee });
      slots.push({ ...g, referee: c.referee });
      created.push(g.id);
    }
    await save("schema_migrations", { version });
  }
  await seedAttendance(q, created);
  return created;
}
