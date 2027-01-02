// Vercel owns the HTTP listener. Never open the desktop demo database here.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  function unavailable(error) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error }));
  }
  if (!process.env.DATABASE_URL)
    return unavailable(
      "Database setup pending. Sign-in and booking will be available once PostgreSQL is connected.",
    );
  try {
    const { default: app } = await import("../playra-api.mjs");
    return app(req, res);
  } catch (e) {
    console.error("Playra API startup failed", e.code || e.name);
    return unavailable(
      "Playra could not start. Check the Vercel function logs.",
    );
  }
}
