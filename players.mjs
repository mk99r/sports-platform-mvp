import { fields, impact } from "./sportStats.mjs";
import { levels, metrics, attained } from "./progression.mjs";
// Column order matches the local portrait atlas. These are display fixtures only.
const names = {
  Football: [
    "Saeed Al Qasimi",
    "Hamdan Al Ali",
    "Khalid Al Shamsi",
    "Abdulla Al Nuaimi",
    "Mansoor Al Mazrouei",
    "Omar Al Suwaidi",
    "Sultan Al Zaabi",
    "Ali Al Shehhi",
    "Zayed Al Ketbi",
    "Mohammed Al Marri",
  ],
  Cricket: [
    "Arjun Nair",
    "Faisal Khan",
    "Rohit Menon",
    "Bilal Ahmed",
    "Hassan Raza",
    "Imran Malik",
    "Salman Ali",
    "Adil Hussain",
    "Kabir Shah",
    "Farhan Siddiqui",
  ],
  Basketball: [
    "Yousef Al Hammadi",
    "Rashid Al Blooshi",
    "Ahmed Al Mansoori",
    "Maktoum Al Falasi",
    "Majid Al Kaabi",
    "Nasser Al Dhaheri",
    "Salem Al Ameri",
    "Ahmed Al Tunaiji",
    "Khalifa Al Muhairi",
    "Abdulrahman Al Hosani",
  ],
  Badminton: [
    "Hamad Al Shamsi",
    "Ibrahim Adam",
    "Tariq Mahmoud",
    "Adnan Saleh",
    "Khaled Osman",
    "Zaid Hassan",
    "Karim Farouk",
    "Omar Yasin",
    "Humaid Al Naqbi",
    "Fahad Al Qubaisi",
  ],
  Tennis: [
    "Saif Al Ali",
    "Mansour Al Shehhi",
    "Marwan Al Zaabi",
    "Hussain Al Marri",
    "Sami Ibrahim",
    "Bader Al Kaabi",
    "Yahya Ahmed",
    "Mahmoud Adel",
    "Dhahi Al Ketbi",
    "Ismail Hassan",
  ],
};
function sampleStats(sport, played, k) {
  const details = {};
  let score = 0;
  for (let m = 0; m < played; m++) {
    const entry = {};
    fields(sport).forEach(([key], i) => {
      const max = {
        Cricket: [48, 3, 2],
        Basketball: [23, 9, 6],
        Tennis: [6, 16, 4],
        Badminton: [9, 6, 3],
      }[sport][i];
      entry[key] = (m * 7 + k * 5 + i * 3) % (max + 1);
      details[key] = (details[key] || 0) + entry[key];
    });
    score += impact(sport, entry);
  }
  return { details, impact: score };
}
export function samples(sport) {
  const col = Object.keys(names).indexOf(sport);
  return (names[sport] || []).map((name, row) => {
    const k = (row * 7 + col * 3) % 10;
    const played = 3 + k * 6 + col;
    const wins = Math.floor(played * (0.31 + k * 0.054));
    const draws = ["Football", "Cricket"].includes(sport)
      ? Math.min(played - wins, (k + 2) % 5)
      : 0;
    return {
      name,
      ...sampleStats(sport, played, k),
      portrait: [col, row],

      played,
      wins,
      draws,
      goals: col === 0 ? 2 * k + 1 : 0,
      assists: col === 0 ? (k * 3) % 11 : 0,
    };
  });
}
export function leaderboard(rows, football) {
  const sorted = rows
    .map((r) => {
      const score = metrics(r, football);
      return {
        ...r,
        ...score,
        tier: r.tier ?? levels[attained(r.played, score)],
        losses: r.played - r.wins - r.draws,
      };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  sorted.forEach(
    (p, i) =>
      (p.rank =
        i && sorted[i - 1].points === p.points ? sorted[i - 1].rank : i + 1),
  );
  const local = sorted.filter((p) => p.local);
  local.forEach((p, i) => {
    p.cityRank =
      i && local[i - 1].points === p.points ? local[i - 1].cityRank : i + 1;
  });
  return sorted;
}
