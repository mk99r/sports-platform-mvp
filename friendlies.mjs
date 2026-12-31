// Only the local Kick Sports sample venue receives automatically scheduled games.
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
export async function fillDemoSchedule({ all, save, one }, now = Date.now()) {
  const start = Math.floor((now + 4 * hour) / day) * day - 4 * hour;
  const version = "friendly-demo-" + start;
  if (
    await one("select version from schema_migrations where version=$1", version)
  )
    return;
  const courts =
    await all(`select f.id,f.name,f.capacity,s.name sport,p.id creator,a.opens,a.closes
 from facilities f join venues v on v.id=f.venue join sports s on s.id=f.sport
 join facility_availability a on a.facility=f.id
 join venue_members vm on vm.venue=v.id join profiles p on p.id=vm.player
 where v.name='Kick Sports' and p.email='manager@playra.test' and p.active and p.role='manager'
 and s.active and f.active and v.active for update of f`);
  for (const court of courts) {
    const config = formats[court.sport];
    if (!config || court.name !== config[0]) continue;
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
        await save("matches", {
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
        count++;
      }
    }
  }
  await save("schema_migrations", { version });
}
