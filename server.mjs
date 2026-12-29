import express from "express";
import { z } from "zod";
import {
  createPrimary,
  closeDatabase,
  transaction,
  local,
  hash,
  digest,
  secret,
} from "./db.mjs";
import { operate } from "./engine.mjs";
const app = express(),
  port = Number(process.env.PORT || 4173);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  next();
});
app.use(express.static("dist"), express.json({ limit: "450kb" }));
const attempts = new Map();
setInterval(() => attempts.clear(), 60000).unref();
const check = (v, m = "Access denied") => {
  if (!v) throw Object.assign(Error(m), { safe: true });
};
app.post("/api", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    check(
      req.is("application/json") &&
        (!req.headers.origin ||
          req.headers.origin ===
            (process.env.ORIGIN || "http://localhost:" + port) ||
          (local && req.headers.origin === "http://127.0.0.1:" + port)),
    );
    const { action, ...d } = req.body;
    const token = digest(
      req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1] || "",
    );
    const result = await transaction(async (q) => {
      const { one, all, save } = q;
      if (["register", "login", "forgot", "reset"].includes(action)) {
        const n = (attempts.get(req.ip) || 0) + 1;
        attempts.set(req.ip, n);
        check(n <= 40, "Try again in a minute");
        const email = z.email().parse(d.email.trim().toLowerCase());
        let user = await one("select * from profiles where email=$1", email);
        if (action === "forgot") {
          if (user && local) {
            const code = secret();
            await save("sessions", {
              player: user.id,
              token: digest(code),
              expires: new Date(Date.now() + 900000),
              purpose: "reset",
            });
            console.log("Local reset code for " + email, code);
          }
          check(local, "Connect a reset email provider first");
          return {};
        }
        const password = z.string().min(8).max(128).parse(d.password);
        if (action === "reset") {
          check(
            user &&
              (await one(
                "delete from sessions where player=$1 and purpose='reset' and token=$2 and expires>now() returning id",
                user.id,
                digest(d.code),
              )),
          );
          await save("profiles", { password: hash(password) }, user.id);
          await all("delete from sessions where player=$1", user.id);
          return {};
        }
        if (action === "register") {
          user = await save("profiles", {
            name: z.string().trim().min(2).max(80).parse(d.name),
            email,
            password: hash(password),
          });
          await createPrimary(q, user.id, z.uuid().parse(d.sport), check);
        } else
          check(
            user?.active &&
              hash(password, user.password.split(":")[0]) === user.password,
            "Invalid credentials or inactive account",
          );
        const value = secret();
        await save("sessions", {
          player: user.id,
          token: digest(value),
          purpose: "login",
          expires: new Date(Date.now() + 86400000),
        });
        res.cookie("sid", value, {
          httpOnly: true,
          sameSite: "strict",
          secure: !local,
          maxAge: 86400000,
        });
        return {};
      }
      if (action === "logout") {
        await all("delete from sessions where token=$1", token);
        res.clearCookie("sid");
        return {};
      }
      const me = await one(
        `select p.id,p.name,p.email,p.phone,p.city,p.position,p.photo,p.sports,p.role,v.venue,v.can_score,s.active_identity,s.id session_id from profiles p join sessions s on p.id=s.player left join venue_members v on v.player=p.id where p.active and s.token=$1 and s.purpose='login' and expires>now() for update of s`,
        token,
      );
      if (!me) {
        check(action === "state", "Sign in first");
        return {
          local,
          sports: await all(
            "select id,name from sports where active order by display_order,name",
          ),
          settings: await one("select brand from settings"),
        };
      }
      if (action === "identity.confirm") {
        check(me.role === "player");
        await createPrimary(q, me.id, z.uuid().parse(d.sport), check);
        return {};
      }
      const { active_identity, session_id, ...account } = me;
      return operate(q, account, action, d, check, {
        active_identity,
        session_id,
      });
    });
    res.json(result);
  } catch (e) {
    if (!e.safe && !e.issues)
      console.error(e.code || e.name, e.stack?.split("\n")[1]);
    res.status(400).json({
      error: e.safe
        ? e.message
        : e.code === "23505"
          ? "Already registered or duplicate entry"
          : e.issues?.[0]?.message || "Check your entries and try again",
    });
  }
});
const listener = app.listen(port, local ? "127.0.0.1" : "0.0.0.0", () =>
  console.log("Playra listening on " + port),
);

for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () =>
    listener.close(async () => {
      await closeDatabase();
      process.exit(0);
    }),
  );
