import { z } from "zod";

const topics = [
  "Bookings",
  "Reminders",
  "Teams",
  "Challenges",
  "Competitions",
  "Results",
  "Progress",
];
const visible = "not suppressed and (expires_at is null or expires_at>now())";
export async function inbox(all, me, identity, ranking) {
  if (identity) {
    // Reminders follow the original booking, even when a different sport is active.
    await all(
      `insert into notifications(player,identity_id,game,topic,message,event_key,expires_at)
 select b.player,b.identity_id,m.id,'Reminders',s.name||' · '||m.format||' at '||v.name||' · '||
 to_char(m.starts at time zone 'Asia/Dubai','DD Mon HH24:MI')||' GST',
 'reminder:'||b.id||':'||extract(epoch from m.starts),m.starts
 from bookings b join matches m on m.id=b.game join sports s on s.id=m.sport_id
 join facilities f on f.id=m.facility join venues v on v.id=f.venue
 where b.player=$1 and b.status='Confirmed' and m.status in ('Confirmed','Open')
 and m.starts>now() and m.starts<=now()+interval '24 hours'
 on conflict(player,event_key) do nothing`,
      me.id,
    );
    const progress = ranking.progress;
    const milestones = progress.awards
      .filter((a) => a.proof)
      .map((a) => ["award:" + a.name, "Achievement earned · " + a.name]);
    if (progress.level)
      milestones.push([
        "level:" + progress.level,
        "Competition level " + progress.level + " reached",
      ]);
    if (me.progress.tier !== "Rookie")
      milestones.push([
        "tier:" + me.progress.tier,
        me.progress.tier + " tier reached · " + me.progress.points + " XP",
      ]);
    for (const [key, text] of milestones)
      await all(
        "insert into notifications(player,identity_id,topic,message,event_key) values($1,$2,'Progress',$3,$4) on conflict(player,event_key) do nothing",
        me.id,
        identity.id,
        text,
        identity.id + ":" + key,
      );
  }
  const current = identity?.id || null;
  const notes = await all(
    `select id,created_at,identity_id,topic,message,read_at,game from notifications where player=$1 and (identity_id is null or identity_id=$2) and ${visible} order by created_at desc,id`,
    me.id,
    current,
  );
  const counts = await all(
    `select identity_id,count(*)::int total from notifications where player=$1 and read_at is null and ${visible} group by identity_id`,
    me.id,
  );
  return { notes, counts, topics };
}

export async function inboxAction(
  { one, all, check },
  me,
  identity,
  action,
  d,
) {
  if (action === "inbox.preferences") {
    check(identity);
    const muted = z.array(z.enum(topics)).max(topics.length).parse(d.muted);
    await all(
      "update sport_identities set muted_topics=$1 where player=$2 and id=$3",
      muted,
      me.id,
      identity.id,
    );
  } else {
    check(action === "inbox.read");
    const ids = z.array(z.uuid()).min(1).max(500).parse(d.ids);
    const rows = await all(
      `update notifications set read_at=coalesce(read_at,now()) where player=$1 and (identity_id is null or identity_id=$2) and id=any($3::uuid[]) and ${visible} returning id`,
      me.id,
      identity?.id || null,
      ids,
    );
    check(
      rows.length === new Set(ids).size,
      "Refresh this inbox before marking messages read.",
    );
  }
  return {};
}

export async function seasonNews(all, season, message) {
  await all(
    `insert into notifications(player,identity_id,message,topic)
 select distinct i.player,i.id,$2,'Competitions' from season_entries e
 join seasons s on s.id=e.season join competitions c on c.id=s.competition
 join sport_identities i on i.sport=c.sport and
 ((e.club is null and i.id in(e.applicant,e.partner)) or exists(select 1 from club_members cm where cm.club=e.club and cm.left_at is null and cm.identity_id=i.id))
 where e.season=$1 and e.status='Approved'`,
    season,
    message,
  );
}
