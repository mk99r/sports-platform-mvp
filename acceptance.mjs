import assert from "node:assert/strict";
const url = "http://127.0.0.1:" + (process.env.PORT || 4175) + "/api";
function client() {
  let cookie = "";
  return async (action, data = {}, reject = false) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, action }),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    const json = await res.json();
    assert.equal(
      res.ok,
      !reject,
      action + ": " + (json.error || "unexpected access"),
    );
    return json;
  };
}
const [a, m, p, q, s] = Array.from({ length: 5 }, client);
const password = "KickDemo!26",
  key = Date.now();
for (const [c, role] of [
  [a, "admin"],
  [m, "manager"],
  [s, "staff"],
])
  await c("login", { email: role + "@playra.test", password });
const catalogue = (await p("state")).sports;
const football = catalogue.find((s) => s.name === "Football").id;
await p(
  "register",
  { email: "missing@example.com", name: "Missing", password },
  true,
);
await p("venue", {}, true);
for (const [c, name] of [
  [p, "Fresh"],
  [q, "Other"],
]) {
  const email = name + key + "@example.com";
  await c("register", { name, email, password, sport: football });
  assert.equal((await c("state")).me.progress.tier, "Rookie");
  await c(
    "profile",
    {
      skill: "Advanced",
      tier: "Elite",
      points: 10000,
      name,
      phone: "",
      city: "RAK",
      position: "",
      sports: "",
      photo: "",
    },
    true,
  );
  assert.equal((await c("state")).me.progress.points, 0);
  await c("logout");
  await c("login", { email, password });
  await c("profile", {
    name,
    city: "RAK",
    sports: "Football",
    position: "Forward",
    phone: "555",
    birth_date: "1995-01-12",
    instagram: "@player_test",
    photo: "",
  });
}
const identity = (await p("state")).me;
assert.equal(identity.birth_date, "1995-01-12");
assert.equal(identity.instagram, "player_test");
await p("club.create", {
  name: "Falcons",
  sport: football,
});
const captain = (await p("state")).me.teams[0];
assert.equal(captain.role, "Captain");
await q("club.join", { code: captain.invite_code });
const member = (await q("state")).me.teams[0];
assert.equal(member.members, 2);
assert.equal(member.invite_code, null);
await q("club.rotate", { club: member.id }, true);
await q("club.leave", { club: member.id });
assert.equal((await q("state")).me.teams.length, 0);
await p("club.rotate", { club: captain.id });
await q("club.join", { code: captain.invite_code }, true);
const candidate = (await q("state")).me.identity;
const club = captain.id;
const opening = { club, name: "Falcons", recruiting: true, opening: "Forward" };
await q("team.update", opening, true);
await p("team.update", opening);
assert((await q("state")).me.community.openings.some((t) => t.id === club));
assert.equal((await p("state")).me.community.players.length, 0);
await q("team.visibility", { visible: true });
const listed = (await p("state")).me.community.players[0];
assert.equal(listed.player_code, candidate.player_code);
assert.deepEqual(Object.keys(listed).sort(), [
  "name",
  "player_code",
  "position",
  "unavailable",
]);
await q("team.visibility", { visible: false });
await p("team.invite", { club, code: candidate.player_code });
await p("team.invite", { club, code: candidate.player_code }, true);
const response = async () => ({
  club,
  request: (await q("state")).me.community.requests.find(
    (r) => r.status === "Pending",
  ).id,
  decision: "Accepted",
});
const invite = await response();
await p("team.respond", invite, true);
await p("team.respond", { ...invite, decision: "Revoked" });
await q("team.respond", invite, true);
await q("team.apply", { club, message: "Available" });
const application = await response();
await q("team.respond", application, true);
await p("team.respond", application);
await p("team.respond", application, true);
await q("team.update", opening, true);
const target = (await p("state")).me.community.roster.find((m) => !m.self);
await p("team.remove", { club, member: target.id });
assert.equal((await q("state")).me.teams.length, 0);
await p("team.invite", { club, code: candidate.player_code });
const again = await response();
const concurrent = await Promise.allSettled([
  q("team.respond", again),
  q("team.respond", again),
]);
assert.equal(concurrent.filter((r) => r.status === "fulfilled").length, 1);
const current = (await p("state")).me.community.roster.find((m) => !m.self);
await q("team.transfer", { club, member: current.id }, true);
await p("team.transfer", { club, member: current.id });
await p("team.update", opening, true);
const promoted = (await q("state")).me;
assert.equal(promoted.teams[0].role, "Captain");
await q("team.transfer", {
  club,
  member: promoted.community.roster.find((m) => !m.self).id,
});
await q("club.leave", { club });
await p("team.update", { ...opening, recruiting: false });
await q("team.apply", { club }, true);
console.log(
  "PASS recruitment, invite revocation, acceptance race, roster removal and captain transfer",
);
const { venues, sports, users } = await m("state"),
  venue = venues[0].id;
const other = await a("venue", {
  name: "New " + key,
  location: "RAK",
  active: true,
});
const account = (await a("state")).users.find(
  (x) => x.name === "Other" && x.email.includes(key),
);
const data = {
  venue,
  sport: sports.find((x) => x.name === "Football").id,
  name: "Test " + key,
  capacity: 10,
  active: true,
  rate: 20,
  description: "Test",
  opens: 6,
  closes: 23,
};
await m("facility", { ...data, venue: other.id }, true);
await p("facility", data, true);
const { id: facility } = await m("facility", data);
const date = new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10);
const plan = {
  facility,
  kind: "Match",
  format: "Singles",
  starts: date + "T12:00Z",
  ends: date + "T13:00Z",
  deadline: date + "T11:00Z",
  minimum: 1,
  capacity: 1,
  price: 30,
  skill: "Advanced",
  status: "Draft",
  referee: users[0].id,
};
const { id: game } = await m("schedule", plan);
await m("schedule", plan, true);
assert(!(await p("state")).games.some((x) => x.id === game));
await m("status", { game, status: "Open" });
assert(
  (await p("state")).games.some((x) => x.id === game && x.sport === "Football"),
);
const join = { game, price: 30 };
assert((await p("join", { ...join, fail: true })).failed);
await p("join", join);
const b = (await p("state")).bookings.find((x) => x.status === "Confirmed");
assert.equal(b.payment, "Paid");
await p("join", join, true);
await q("join", join, true);
await q("leave", { game, booking: b.id }, true);
const otherView = await q("state");
assert(
  !otherView.bookings.length &&
    !otherView.users.length &&
    !JSON.stringify(otherView).includes("Fresh" + key),
);
await q("wait", join);
await p("leave", { game, booking: b.id });
assert((await p("state")).bookings.some((x) => x.payment === "Refunded"));
const race = await Promise.allSettled([p("join", join), q("join", join)]);
assert.equal(race.filter((x) => x.status === "fulfilled").length, 1);
const rows = (await m("state")).bookings.filter(
  (x) => x.game === game && x.status === "Confirmed",
);
assert.equal(rows.length, 1);
await m("status", { game, status: "Confirmed" });
await s("check", { game, booking: rows[0].id, side: "A" });
const winner = race[0].status === "fulfilled" ? p : q;
assert.equal((await winner("state")).me.progress.points, 0);
await m("score", { game, a: 2, b: 1, goals: { [rows[0].id]: 2 } });
assert.equal(
  (await (race[0].status === "fulfilled" ? p : q)("state")).stats[0].goals,
  2,
);
assert.equal((await winner("state")).me.progress.points, 15);
const { id: second } = await m("schedule", {
  ...plan,
  starts: date + "T09:00Z",
  ends: date + "T10:00Z",
  deadline: date + "T08:00Z",
  status: "Open",
});
const { id: seat } = await winner("join", { game: second, price: 30 });
await m("status", { game: second, status: "Confirmed" });
await s("check", { game: second, booking: seat, side: "B" });
await m("score", { game: second, a: 0, b: 1 });
await m("score", { game: second, a: 0, b: 1 }, true);
const earned = (await winner("state")).me.progress;
assert.equal(earned.points, 30);
assert.equal(earned.tier, "Regular");
const casualPlayer = client();
const tennis = catalogue.find((s) => s.name === "Tennis").id;
await casualPlayer("register", {
  name: "Tennis player",
  email: key + "tennis@example.com",
  password,
  sport: tennis,
});
const tennisIdentity = (await casualPlayer("state")).me.identity;
assert.equal(tennisIdentity.sport, tennis);
await p("team.invite", { club, code: tennisIdentity.player_code }, true);
await casualPlayer("team.apply", { club }, true);
await casualPlayer("identity.confirm", { sport: football }, true);
await casualPlayer(
  "club.create",
  { sport: football, name: "Wrong sport" },
  true,
);
await casualPlayer(
  "club.join",
  { code: (await p("state")).me.teams[0].invite_code },
  true,
);
await casualPlayer(
  "profile",
  {
    name: "Tennis player",
    city: "RAK",
    sports: "Football",
    position: "",
    phone: "",
    photo: "",
  },
  true,
);
const { id: mixed } = await m("schedule", {
  ...plan,
  capacity: 2,
  status: "Open",
  starts: date + "T16:00Z",
  ends: date + "T17:00Z",
});
const guest = await casualPlayer("join", {
  game: mixed,
  price: 30,
  identity_id: identity.identity.id,
  participation: "identity",
});
const regular = await winner("join", { game: mixed, price: 30 });
await casualPlayer("identity.switch", { identity: identity.identity.id }, true);
await casualPlayer("identity.add", { sport: football });
await casualPlayer("identity.add", { sport: football }, true);
const added = (await casualPlayer("state")).me.identity;
assert.equal(added.sport, football);
await casualPlayer("club.create", { name: "Extra football", sport: football });
await casualPlayer("profile", {
  name: "Tennis player",
  position: "Keeper",
  phone: "",
  city: "RAK",
  photo: "",
});
const newTeam = (await casualPlayer("state")).me.teams[0];
await casualPlayer("identity.switch", { identity: tennisIdentity.id });
await casualPlayer("club.rotate", { club: newTeam.id }, true);
await casualPlayer(
  "club.create",
  { sport: tennis, name: "Stale", expectedIdentity: added.id },
  true,
);
assert.equal((await casualPlayer("state")).me.position, "");
assert.equal((await casualPlayer("state")).me.teams.length, 0);
await casualPlayer("identity.switch", { identity: added.id });
const original = (await winner("state")).me.identity;
await winner("identity.add", { sport: tennis });
const secondId = (await winner("state")).me.identity;
assert.equal((await winner("state")).me.progress.points, 0);
await m("status", { game: mixed, status: "Confirmed" });
await s("check", { game: mixed, booking: guest.id, side: "A" });
await s("check", { game: mixed, booking: regular.id, side: "B" });
await m("score", { game: mixed, a: 1, b: 0, goals: { [guest.id]: 1 } });
const after = await casualPlayer("state");
assert.equal(after.stats.length, 0);
assert.equal(after.me.progress.points, 0);
assert.equal(after.bookings[0].participation, "casual");
assert.equal(after.bookings[0].identity_id, null);
assert(after.results.some((r) => r.game === mixed));
assert.equal(after.me.teams[0].id, newTeam.id);
assert.equal(after.me.position, "Keeper");
assert.equal((await winner("state")).stats.length, 0);
assert.equal((await winner("state")).me.progress.points, 0);
await winner("identity.switch", { identity: original.id });
assert.equal((await winner("state")).me.progress.points, 40);
assert.equal((await winner("state")).stats.length, 3);
await winner("identity.switch", { identity: secondId.id });
assert.equal((await winner("state")).me.progress.tier, "Rookie");
const independent = client();
await independent("login", { email: key + "tennis@example.com", password });
assert.equal((await independent("state")).me.identity.id, tennisIdentity.id);
assert.equal((await casualPlayer("state")).me.identity.id, added.id);
console.log(
  "PASS independent session, XP, results, memberships, position and immutable casual bookings",
);
assert.equal(
  (await a("state")).users.find((u) => u.id === after.me.id).tier,
  "Rookie",
);
console.log(
  "PASS separate sport credit, club eligibility and casual result retention",
);
assert((await m("state")).results.some((x) => x.game === game));
await a("user", {
  id: account.id,
  role: "manager",
  venue: other.id,
  can_score: false,
  active: true,
});
await q("login", { email: account.email, password });
assert(!(await q("state")).games.length);
await q("cancel", { game }, true);
assert(
  (await a("state")).bookings.some(
    (x) => x.game === game && x.payment === "Paid",
  ),
);
console.log(
  "PASS registration, sessions, isolation, venue, publication, scheduling, payments, refunds, waitlist, race, check-in, stats, admin",
);
const { id: privateGame } = await m("schedule", {
  ...plan,
  kind: "Private",
  starts: date + "T14:00Z",
  ends: date + "T15:00Z",
  format: "Group hire",
  status: "Open",
});
const privateBooking = (await m("state")).bookings.find(
  (b) => b.game === privateGame,
);
const manual = { game: privateGame, booking: privateBooking.id };
await m("paid", manual);
await m("paid", manual, true);
await m("cancel", manual);
await q("refund", { ...manual, reference: "test" }, true);
await m("refund", { ...manual, reference: "test" });
await m("refund", { ...manual, reference: "test" }, true);
assert(
  (await m("state")).bookings.find((b) => b.id === privateBooking.id)
    .payment === "Refunded",
);
console.log("PASS manual receipts, refunds and duplicate prevention");

import { progression } from "./progression.mjs";
assert.equal(progression(2, 2, 0).tier, "Regular");
assert.equal(progression(1, 0, 1).points, 12);
assert.equal(progression(10, 0, 0).tier, "Contender");
assert.equal(progression(25, 0, 0).tier, "Pro");
assert.equal(progression(50, 0, 0).tier, "Elite");
console.log("PASS read-only tier and earned XP");
