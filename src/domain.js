export const levels = ["All levels", "Beginner", "Intermediate", "Advanced"];
export const date = (x) =>
  new Date(+new Date(x) + 14400000).toISOString().slice(0, 10);
export const time = (x) =>
  new Date(+new Date(x) + 14400000).toISOString().slice(11, 16);
export const day = (x) =>
  new Date(x).toLocaleDateString("en-GB", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
export const money = (x) =>
  "AED " + Number(x).toLocaleString("en", { maximumFractionDigits: 2 });
export const sum = (xs, k) => xs.reduce((s, x) => s + Number(x[k] || 0), 0);
export const options = (xs) => xs.map((x) => [x.id, x.name]);
export const status = (g) =>
  g.kind !== "Match" || g.status !== "Open"
    ? g.status
    : Date.parse(g.deadline) <= Date.now()
      ? g.count < g.minimum
        ? "Needs review"
        : "Closed"
      : g.count >= g.capacity
        ? "Full"
        : g.count >= g.capacity * 0.7
          ? "Almost full"
          : "Open";
