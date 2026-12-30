import { levels } from "./progression.mjs";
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
export function samples(sport) {
  const col = Object.keys(names).indexOf(sport);
  return (names[sport] || []).map((name, row) => {
    const k = (row * 7 + col * 3) % 10;
    const played = 7 + k * 3 + col;
    const wins = Math.floor(played * (0.31 + k * 0.054));
    const draws = ["Football", "Cricket"].includes(sport)
      ? Math.min(played - wins, (k + 2) % 5)
      : 0;
    return {
      name,
      portrait: [col, row],
      tier: levels[Math.floor(k / 2)],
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
      // Two neutral games smooth the rating for new players.
      const rating = Math.round(
        (100 * (r.wins + r.draws / 2 + 1)) / (r.played + 2),
      );
      const points =
        r.played * 2 +
        r.wins * 5 +
        r.draws * 2 +
        rating +
        (football ? 3 * r.goals + 2 * r.assists : 0);
      return { ...r, rating, points, losses: r.played - r.wins - r.draws };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  sorted.forEach(
    (p, i) =>
      (p.rank =
        i && sorted[i - 1].points === p.points ? sorted[i - 1].rank : i + 1),
  );
  return sorted;
}
