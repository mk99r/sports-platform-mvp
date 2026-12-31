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
  assert.equal((await c("state")).me.progress.tier, "Beginner");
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
const squad = { club, member: target.id, shirt: "9", assignment: "Forward" };
await q("team.squad", squad, true);
await q("team.deputy", { ...squad, deputy: true }, true);
await p("team.deputy", { ...squad, deputy: true });
await q("team.squad", squad);
await q("team.update", opening, true);
await q("team.availability", { club, availability: "Available" });
const squadList = (await p("state")).me.community.roster;
const assigned = squadList.find((m) => m.id === target.id);
assert.deepEqual(
  [assigned.shirt, assigned.assignment, assigned.availability, assigned.deputy],
  [9, "Forward", "Available", true],
);
await p(
  "team.squad",
  { ...squad, member: squadList.find((m) => m.self && m.club === club).id },
  true,
);
await p("team.remove", { club, member: target.id });
await q("team.squad", squad, true);
assert.equal((await q("state")).me.teams.length, 0);
await p("team.invite", { club, code: candidate.player_code });
const again = await response();
const concurrent = await Promise.allSettled([
  q("team.respond", again),
  q("team.respond", again),
]);
assert.equal(concurrent.filter((r) => r.status === "fulfilled").length, 1);
const current = (await p("state")).me.community.roster.find((m) => !m.self);
assert.equal(current.deputy, false);
assert.equal(current.shirt, null);
await p("team.deputy", { club, member: current.id, deputy: true });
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
await m("score", { game, a: 2, b: 1 }, true);
await s("score", { game, a: 2, b: 1 }, true);
await winner("finish", { game }, true);
await s("finish", { game });
const closed = await winner("state");
assert.equal(closed.stats.length, 0);
assert.equal(closed.me.progress.points, 0);
assert(!closed.results.some((r) => r.game === game));
assert(closed.bookings.find((b) => b.id === rows[0].id).checked);
await m(
  "schedule",
  { ...plan, classification: "Competitive", referee: "" },
  true,
);
const { id: second } = await m("schedule", {
  ...plan,
  classification: "Competitive",
  capacity: 2,
  starts: date + "T09:00Z",
  ends: date + "T10:00Z",
  deadline: date + "T08:00Z",
  status: "Open",
});
const { id: seat } = await winner("join", { game: second, price: 30 });
const rival = race[0].status === "fulfilled" ? q : p;
const opponent = await rival("join", { game: second, price: 30 });
await m(
  "schedule",
  {
    ...plan,
    id: second,
    status: "Open",
    capacity: 2,
    classification: "Friendly",
  },
  true,
);
await m("status", { game: second, status: "Confirmed" });
await s("check", { game: second, booking: opponent.id, side: "A" });
await m("finish", { game: second }, true);
await m("score", { game: second, a: 0, b: 1 }, true);
await s("check", { game: second, booking: seat, side: "B" });
await s(
  "score",
  { game: second, a: 0, b: 1, goals: { [seat]: 1 }, assists: { [seat]: 1 } },
  true,
);
await s("score", { game: second, a: 0, b: 1, assists: { [seat]: 1 } });
const contribution = (await winner("state")).stats.find(
  (x) => x.game === second,
);
assert.equal(contribution.assists, 1);
assert.equal(contribution.contributions, 1);
await m("score", { game: second, a: 0, b: 1 }, true);
const earned = (await winner("state")).me.progress;
assert.equal(earned.points, 0);
assert.equal(contribution.xp_eligible, false);
assert.equal(earned.tier, "Beginner");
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
const requestId = crypto.randomUUID();
const regular = await winner("join", { game: mixed, price: 30, requestId });
assert.deepEqual(
  await winner("join", { game: mixed, price: 30, requestId }),
  regular,
);
await winner("join", { game: mixed, price: 31, requestId }, true);
assert(!(await winner("state")).roster.some((r) => r.game === mixed));
await winner("roster.visibility", { visible: true });
assert((await winner("state")).roster.some((r) => r.game === mixed));
assert(!(await casualPlayer("state")).roster.some((r) => r.game === mixed));
const bookingUpdate = (await winner("state")).notes.find(
  (n) => n.game === mixed && n.topic === "Bookings",
);
assert(bookingUpdate.identity_id);
await casualPlayer("inbox.read", { ids: [bookingUpdate.id] }, true);
await winner("inbox.preferences", { muted: ["Results"] });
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
assert.equal(secondId.share_roster, false);
assert(!(await winner("state")).roster.some((r) => r.game === mixed));
assert.equal((await winner("state")).me.progress.points, 0);
await m("status", { game: mixed, status: "Confirmed" });
await s("check", { game: mixed, booking: guest.id, side: "A" });
await s("check", { game: mixed, booking: regular.id, side: "B" });
await m("score", { game: mixed, a: 1, b: 0, goals: { [guest.id]: 1 } }, true);
await m("finish", { game: mixed });
const after = await casualPlayer("state");
assert(
  after.notes.some(
    (n) => n.game === mixed && n.topic === "Bookings" && !n.identity_id,
  ),
);
await winner("inbox.read", { ids: [bookingUpdate.id] }, true);
assert(!(await winner("state")).notes.some((n) => n.game === mixed));
assert.equal(after.stats.length, 0);
assert.equal(after.me.progress.points, 0);
assert.equal(after.bookings[0].participation, "casual");
assert.equal(after.bookings[0].identity_id, null);
assert(!after.results.some((r) => r.game === mixed));
assert.equal(after.me.teams[0].id, newTeam.id);
assert.equal(after.me.position, "Keeper");
assert.equal((await winner("state")).stats.length, 0);
assert.equal((await winner("state")).me.progress.points, 0);
await winner("identity.switch", { identity: original.id });
const footballInbox = await winner("state");
assert(
  !footballInbox.notes.some((n) => n.game === mixed && n.topic === "Results"),
);
assert(!footballInbox.notes.some((n) => n.topic === "Progress"));
await winner("inbox.read", { ids: [bookingUpdate.id] });
assert(
  (await winner("state")).notes.find((n) => n.id === bookingUpdate.id).read_at,
);
await winner("inbox.preferences", { muted: [] });
assert.equal((await winner("state")).me.progress.points, 0);
assert.equal((await winner("state")).stats.length, 1);
await winner("identity.switch", { identity: secondId.id });
assert.equal((await winner("state")).me.progress.tier, "Beginner");
const independent = client();
await independent("login", { email: key + "tennis@example.com", password });
assert.equal((await independent("state")).me.identity.id, tennisIdentity.id);
assert.equal((await casualPlayer("state")).me.identity.id, added.id);
console.log(
  "PASS independent session, XP, results, memberships, position and immutable casual bookings",
);
assert.equal(
  (await a("state")).users.find((u) => u.id === after.me.id).tier,
  "Beginner",
);
console.log(
  "PASS separate sport credit, club eligibility and casual result retention",
);
assert((await m("state")).results.some((x) => x.game === second));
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

const home = client(),
  away = client();
for (const [c, name] of [
  [home, "Ace"],
  [away, "Rally"],
]) {
  await c("register", {
    name,
    email: name + key + "@example.com",
    password,
    sport: tennis,
  });
  await c("club.create", { name, sport: tennis });
}
const homeState = (await home("state")).me,
  awayState = (await away("state")).me;
const host = homeState.teams[0].id,
  guestClub = awayState.teams[0].id;
const offer = {
  host,
  classification: "Competitive",
  guest: guestClub,
  venue,
  starts: date + "T07:00Z",
  duration: 60,
  price: 25,
  size: 1,
};
await home("challenge.propose", { ...offer, guest: host }, true);
await home("challenge.propose", { ...offer, guest: club }, true);
await home("challenge.propose", { ...offer, size: 5 }, true);
const policy = { venue, hold_minutes: 15, team_payment: "Free" };
await home("venue.policy", policy, true);
await m("venue.policy", { ...policy, venue: other.id }, true);
await m("venue.policy", policy);
const freeDay = new Date(Date.now() + 31 * 86400000).toISOString().slice(0, 10);
const freeOffer = {
  ...offer,
  starts: freeDay + "T06:00Z",
  price: 0,
  classification: "Friendly",
};
await home("challenge.propose", { ...freeOffer, price: 10 }, true);
const invitation = await home("challenge.propose", freeOffer);
const held = (await m("state")).holds.find((h) => h.id === invitation.id);
assert(held && Date.parse(held.hold_until) > Date.now());
const conflict = {
  ...plan,
  facility: held.facility,
  starts: held.starts,
  ends: held.ends,
  deadline: held.starts,
  kind: "Block",
  status: "Open",
  referee: "",
};
await m("schedule", conflict, true);
await away("challenge.respond", {
  challenge: invitation.id,
  status: "Declined",
});
assert(!(await m("state")).holds.some((h) => h.id === invitation.id));
const secondInvite = await home("challenge.propose", freeOffer);
await away("challenge.respond", {
  challenge: secondInvite.id,
  status: "Accepted",
});
const reserved = (await m("state")).holds.find((h) => h.id === secondInvite.id);
assert(reserved);
await m("venue.policy", {
  ...policy,
  team_payment: "Per player",
  hold_minutes: 0,
});
const freeMatch = await m("schedule", {
  challenge: secondInvite.id,
  facility: reserved.facility,
});
assert(!(await m("state")).holds.some((h) => h.id === secondInvite.id));
await home("challenge.nominate", {
  game: freeMatch.id,
  club: host,
  member: homeState.community.roster[0].id,
});
const freeSeat = await home("join", { game: freeMatch.id, price: 0 });
const freeBooking = (await home("state")).bookings.find(
  (b) => b.id === freeSeat.id,
);
assert.equal(freeBooking.status, "Confirmed");
assert.equal(freeBooking.payment, null);
await m("status", { game: freeMatch.id, status: "Confirmed" }, true);
await away("challenge.nominate", {
  game: freeMatch.id,
  club: guestClub,
  member: awayState.community.roster[0].id,
});
await away("join", { game: freeMatch.id, price: 0 });
await m("status", { game: freeMatch.id, status: "Confirmed" });
assert(
  (await away("state")).notes.some(
    (n) =>
      n.game === freeMatch.id &&
      n.message.includes("Venue confirmed both squads"),
  ),
);
await home("leave", { game: freeMatch.id, booking: freeSeat.id });
console.log(
  "PASS venue policy, hold conflicts, release, conversion and free confirmation",
);
const openOffer = { ...offer, starts: date + "T05:00Z", level: "All levels" };
const thirdClub = client();
await thirdClub("register", {
  name: "Third Club",
  email: "thirdClub" + key + "@example.com",
  password,
  sport: tennis,
});
await thirdClub("club.create", { name: "Third Club", sport: tennis });
const thirdClubId = (await thirdClub("state")).me.teams[0].id;
const { id: search } = await home("challenge.publish", openOffer);
await thirdClub("challenge.apply", { search, guest: thirdClubId });
assert(!(await p("state")).searches.some((x) => x.id === search));
await home("challenge.apply", { search, guest: host }, true);
await away("challenge.apply", { search, guest: guestClub });
await away("challenge.apply", { search, guest: guestClub }, true);
await away("challenge.select", { search, guest: guestClub }, true);
await away("challenge.retract", { search, guest: guestClub });
await home("challenge.select", { search, guest: guestClub }, true);
await away("challenge.apply", { search, guest: guestClub });
await home("challenge.select", { search, guest: guestClub });
await home("challenge.select", { search, guest: guestClub }, true);
assert(
  (await thirdClub("state")).notes.some((n) =>
    n.message.includes("chose another opponent"),
  ),
);
const pendingSearch = (await m("state")).challenges.find(
  (x) => x.host === host && x.guest === guestClub,
);
assert(pendingSearch && !pendingSearch.game);
await m("challenge.respond", {
  challenge: pendingSearch.id,
  status: "Rejected",
});
const { id: challenge } = await home("challenge.propose", offer);
const accept = { challenge, status: "Accepted" };
await home("challenge.respond", accept, true);
await away("challenge.respond", accept);
await away("challenge.respond", accept, true);
assert(!(await m("state")).games.some((g) => g.challenge === challenge));
assert((await m("state")).challenges.some((c) => c.id === challenge));
assert(!(await q("state")).challenges.length);
const court = await m("facility", {
  ...data,
  name: "Challenge court",
  sport: tennis,
});
await m("schedule", { challenge, facility }, true);
const fixture = { challenge, facility: court.id, referee: users[0].id };
await m("schedule", { challenge, facility: court.id }, true);
const { id: match } = await m("schedule", fixture);
await m("schedule", fixture, true);
await m(
  "schedule",
  {
    ...plan,
    facility: court.id,
    starts: offer.starts,
    ends: date + "T08:00Z",
    deadline: offer.starts,
  },
  true,
);
assert(!(await p("state")).games.some((g) => g.id === match));
const place = { game: match, price: 25 };
await home("join", place, true);
const nomination = {
  game: match,
  club: host,
  member: homeState.community.roster[0].id,
};
await away("challenge.nominate", nomination, true);
const reply = { game: match, club: host, response: "Unavailable" };
await away("challenge.availability", reply, true);
await home("challenge.availability", reply);
await home("challenge.nominate", nomination, true);
assert.equal(
  (await away("state")).challenges.find((c) => c.game === match).responses
    .length,
  0,
);
await home("challenge.availability", { ...reply, response: "Available" });
await away("challenge.help", { game: match, club: host, enabled: true }, true);
await home("challenge.help", { game: match, club: host, enabled: true });
assert(
  (await m("state")).replacementRequests.some(
    (r) => r.game === match && r.needed === 1,
  ),
);
await independent("club.join", { code: homeState.teams[0].invite_code });
await independent(
  "challenge.help",
  { game: match, club: host, enabled: true },
  true,
);
await independent("club.join", { code: awayState.teams[0].invite_code });
const dual = (await independent("state")).me.community.roster.filter(
  (r) => r.self,
);
await home("challenge.nominate", {
  ...nomination,
  member: dual.find((r) => r.club === host).id,
});
await away(
  "challenge.nominate",
  {
    game: match,
    club: guestClub,
    member: dual.find((r) => r.club === guestClub).id,
  },
  true,
);
assert(!(await m("state")).replacementRequests.some((r) => r.game === match));
await independent("challenge.availability", reply, true);
await independent("club.leave", { club: host });
await independent("join", place, true);
await home("challenge.nominate", nomination);
await away("challenge.nominate", {
  game: match,
  club: guestClub,
  member: awayState.community.roster[0].id,
});
assert((await home("join", { ...place, fail: true })).failed);
const firstSeat = await home("join", place);
await home("leave", { game: match, booking: firstSeat.id });
assert.equal(
  (await home("state")).bookings.find((b) => b.id === firstSeat.id).payment,
  "Refunded",
);
await home("join", place, true);
await home("challenge.nominate", nomination);
const aSeat = await home("join", place);
await m("status", { game: match, status: "Confirmed" }, true);
const bSeat = await away("join", place);
await m("status", { game: match, status: "Confirmed" });
await s("check", { game: match, booking: aSeat.id, side: "B" }, true);
await s("check", { game: match, booking: aSeat.id, side: "A" });
await s("score", { game: match, a: 2, b: 1 }, true);
await s("check", { game: match, booking: bSeat.id, side: "B" });
await s("score", { game: match, a: 3, b: 0 }, true);
await s("score", { game: match, a: 2, b: 1 });
const finished = (await away("state")).challenges.find(
  (c) => c.id === challenge,
);
assert.equal(finished.status, "Completed");
assert.equal(finished.lineup.filter((l) => l.confirmed).length, 2);
assert.equal(finished.a, 2);
assert.equal((await home("state")).stats[0].outcome, "Win");
assert.equal((await away("state")).stats[0].outcome, "Loss");
console.log(
  "PASS challenge permissions, venue schedule, nominations, side locks and verified team result",
);

await p("identity.switch", { identity: identity.identity.id });
const seasonPlan = {
  sport: tennis,
  title: "Tennis Cup",
  kind: "Tournament",
  size: 1,
  name: "Spring",
  first_day: date,
  last_day: date,
};
await m("competition.create", seasonPlan, true);
const { id: season } = await a("competition.create", seasonPlan);
assert(!(await p("state")).seasons.some((x) => x.id === season));
await p("competition.enter", { season }, true);
for (const c of [home, away]) {
  await c("competition.enter", { season });
  await c("competition.enter", { season }, true);
}
const seasonView = async () =>
  (await a("state")).seasons.find((x) => x.id === season);
for (const entry of (await seasonView()).entries) {
  await a("competition.decide", {
    season,
    entry: entry.id,
    status: "Approved",
  });
}
await a("competition.start", { season });
await a("competition.advance", { season }, true);
const cup = (await seasonView()).fixtures[0];
const assignment = {
  season,
  fixture: cup.id,
  venue,
  starts: date + "T10:00Z",
  price: 15,
  duration: 60,
};
await a("competition.assign", assignment);
await a("competition.assign", assignment, true);
const proposal = (await seasonView()).fixtures[0].proposal;
const { id: finalGame } = await m("schedule", {
  challenge: proposal,
  referee: "self",
  facility: court.id,
});
const ticket = { game: finalGame, price: 15 };
await independent("join", ticket, true);
const first = await home("join", ticket);
const secondFinal = await away("join", ticket);
await m("status", { game: finalGame, status: "Confirmed" });
await m("check", { game: finalGame, booking: first.id, side: "A" });
await m("check", { game: finalGame, booking: secondFinal.id, side: "B" });
await m("score", { game: finalGame, a: 1, b: 1 }, true);
await m("score", { game: finalGame, a: 3, b: 0 }, true);
await m("score", { game: finalGame, a: 1, b: 2 });
const correction = {
  game: finalGame,
  a: 2,
  b: 1,
  reason: "Sides reversed",
  version: (await a("state")).results.find((r) => r.game === finalGame)
    .updated_at,
};
await m("ranking.verify", correction, true);
await a("ranking.verify", correction, true);
await home("ranking.verify", correction, true);
assert.equal((await home("state")).rankings.progress.played, 0);
assert.deepEqual(
  (await home("state")).rankings.pending.map((r) => r.game).sort(),
  [match, finalGame].sort(),
);
await m("correct", correction, true);
await a("correct", correction);
await a("correct", correction, true);
assert.deepEqual(
  (await home("state")).stats
    .filter((x) => x.game === finalGame)
    .map((x) => x.outcome),
  ["Win"],
);
await a("competition.advance", { season });
assert.equal((await seasonView()).status, "Completed");
assert.equal((await seasonView()).champion, "Ace");
await a("correct", correction, true);
const { id: pairSeason } = await a("competition.create", {
  ...seasonPlan,
  title: "Tennis Doubles",
  size: 2,
  kind: "League",
});
await home("competition.enter", {
  season: pairSeason,
  code: awayState.identity.player_code,
});
const pair = (await away("state")).seasons.find((s) => s.id === pairSeason)
  .entries[0];
await a(
  "competition.decide",
  { season: pairSeason, entry: pair.id, status: "Approved" },
  true,
);
await away("competition.decide", {
  season: pairSeason,
  entry: pair.id,
  status: "Pending",
});
await a("competition.decide", {
  season: pairSeason,
  entry: pair.id,
  status: "Approved",
});
console.log(
  "PASS season eligibility, venue allocation, singles scoring, tournament champion and doubles consent",
);

import { validateResult } from "./competitions.mjs";
const clubs = [club];
for (const captain of [home, away]) {
  await captain("identity.add", { sport: football });
  clubs.push(
    (
      await captain("club.create", {
        sport: football,
        name: "Team " + clubs.length,
      })
    ).id,
  );
}
for (const kind of ["League", "Tournament"]) {
  const { id: league } = await a("competition.create", {
    ...seasonPlan,
    kind,
    sport: football,
    size: 5,
    title: "Football " + kind,
  });
  const view = async () =>
    (await a("state")).seasons.find((s) => s.id === league);
  for (const [index, c] of [p, home, away].entries()) {
    await c("competition.enter", { season: league, club: clubs[index] });
    const entry = (await view()).entries.find((e) => e.club === clubs[index]);
    await a("competition.decide", {
      season: league,
      entry: entry.id,
      status: "Approved",
    });
  }
  await a("competition.start", { season: league });
  const state = await view();
  assert.equal(state.fixtures.length, kind === "League" ? 3 : 2);
  assert.equal(
    state.fixtures.filter((f) => f.status === "Bye").length,
    kind === "League" ? 0 : 1,
  );
  const matchRules = { rules: state.rules, competition_kind: kind };
  if (kind === "Tournament") {
    assert.throws(() => validateResult(matchRules, { a: 1, b: 1 }, {}, assert));
    const score = { a: 1, b: 1 };
    validateResult(
      matchRules,
      score,
      { decider: "B", explanation: "3-4 on penalties" },
      assert,
    );
    assert.equal(score.decider, "B");
  } else {
    assert.equal(
      new Set(state.fixtures.map((f) => [f.home, f.away].sort().join())).size,
      3,
    );
    assert.equal(state.table.length, 3);
    const f = state.fixtures[0];
    await a("competition.assign", {
      ...assignment,
      season: league,
      fixture: f.id,
      starts: date + "T17:00Z",
    });
    const requested = (await view()).fixtures[0];
    await home(
      "challenge.respond",
      { challenge: requested.proposal, status: "Withdrawn" },
      true,
    );
    const entry = state.entries.find((e) => e.id === f.home);
    const c = [p, home, away][clubs.indexOf(entry.club)];
    const scheduled = await m("schedule", {
      challenge: requested.proposal,
      referee: "self",
      facility,
    });
    await c("challenge.nominate", {
      game: scheduled.id,
      club: entry.club,
      member: (await c("state")).me.community.roster.find(
        (r) => r.club === entry.club && r.self,
      ).id,
    });
    await m("cancel", { game: scheduled.id });
    assert.equal((await view()).fixtures[0].status, "Cancelled");
  }
}
for (const sportName of ["Basketball", "Cricket"]) {
  const sport = catalogue.find((t) => t.name === sportName);
  const created = await a("competition.create", {
    ...seasonPlan,
    sport: sport.id,
    size: sportName === "Cricket" ? 8 : 3,
    title: sportName + " Trophy",
  });
  const { rules } = (await a("state")).seasons.find((t) => t.id === created.id);
  assert.throws(() =>
    validateResult(
      { rules, competition_kind: "Tournament" },
      { a: 45, b: 45 },
      {},
      assert,
    ),
  );
  assert.equal(rules.ties, sportName === "Cricket");
}
console.log(
  "PASS team season, odd draws, venue cancellation and five sport policies",
);
import { progression } from "./progression.mjs";
assert.equal(progression(2, 2, 0).tier, "Beginner");
assert.equal(progression(1, 0, 1).points, 12);
assert.equal(progression(10, 0, 0).tier, "Beginner");
assert.equal(progression(25, 0, 0).tier, "Beginner");
assert.equal(progression(50, 0, 0).tier, "Beginner");
console.log("PASS read-only tier and earned XP");
