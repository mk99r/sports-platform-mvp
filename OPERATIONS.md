# Architecture and deployment

## Runtime

A single Node 24 process serves a Vite React client and a JSON API on the same origin. The client uses JavaScript JSX, plain CSS, Inter, Barlow Condensed and Lucide. The temporary brand is Playra. The database settings row controls the wordmark. Change the document title, static assets and sample clip separately for a rebrand.

- **main.jsx** owns authentication and selects the workspace. In src, session.js handles API calls, Player.jsx handles hash navigation, Play.jsx and Bookings.jsx handle discovery and receipts, and Operations.jsx and MatchDesk.jsx serve managers, staff and administrators. English copy is inline. The HTML lang and dir attributes, logical spacing and Dubai formatting helpers are starting points for localization. Extract a message catalog, mirror directional graphics and test RTL before enabling Arabic.
- **server.mjs** handles sessions, password reset, request limits, origin checks, static files and errors. Local credentials use salted scrypt hashes. Random session IDs are stored as digests with 24-hour expiry and sent using HttpOnly SameSite Strict cookies. Network database mode requires HTTPS cookies.
- **engine.mjs** dispatches authenticated commands. The server reads the actor from the session, limits reads to venue membership, referee assignment or player ownership, and checks permissions again on writes. Zod validates inputs. The match roster shares opted-in first names with confirmed participants using their matching identity. Captain and staff views have distinct permissions. Staff receive operational booking information including payment status. Admin actions and financial changes write audit events.
- **db.mjs** implements a common parameterized query and transaction layer over PGlite or a pg connection pool. Local PGlite uses a single database instance and serialized transactions. Network PostgreSQL locks facilities during scheduling and match rows before computing remaining capacity. The partial unique booking index and unique receipt and refund constraints provide additional protection. All writers must use this API to preserve cross-table invariants.
- **supabase/migrations/001_core.sql** creates the relational model and defaults. Row-level security is enabled on every table with closed public policies. The API uses the database owner privilege to perform operations. Tenant isolation is enforced in server code, with no direct client access. There are no per-tenant Supabase Auth JWT policies. Never put this connection string into a Vite variable or ship it to clients.

## Relationships and business rules

Each profile has a role and at most one staff or manager venue membership. Facilities belong to a venue and a configurable sport. Operating hours belong to facilities. Matches also represent private hires and availability blocks. Drafts reserve time. Slot overlap uses a half-open interval, so adjacent reservations are allowed. Hours use integer values and the same pattern each day. Blocks handle exceptions. A venue can have any number of facilities. Use Settings to activate another sport, then create its facilities and matches.

Registrations reference matches and profiles. Match players record attendance, side and goals. Match results and player statistics are written together on completion for checked-in players. Team sides A/B are currently stored on participation records. Teams belong to sporting communities. Subscriptions remain a future feature. Notifications belong to profiles. Approaching matches are derived within 24 hours. Full and nearly full status comes from live registrations. Below minimum at cutoff appears under Needs review for manual intervention. Managers must cancel explicitly to trigger refunds.

A booking has one payment and at most one refund. Simulation writes pending then paid or failed inside the transaction. A decline leaves a cancelled entry and does not consume capacity. Cancellation of a paid test booking records a simulated refund. For manual hires, cancellation leaves a pending refund until the manager or admin supplies a receipt reference. Reports use booking creation date, show paid gross volume and exclude refunded amounts. Fees are computed using the configured percentage at receipt time. Amounts include demo transactions. No profit, remittance or payout is inferred.

## Configuration

Set environment variables on the server. No dotenv loader is used. The frontend needs no secrets.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Omit for loopback demo. For remote PostgreSQL use a verified TLS connection string from a server-side secret manager. |
| DATA_DIR | Local persistent folder, default ./data/club. Use memory:// only for temporary tests. |
| PORT | HTTP port, default 4173. Tests use 4188. |
| ORIGIN | Exact browser origin without trailing slash. Required for a hosted domain, for example https://sports.example.org. |
| NODE_ENV | Set production for hosted deployments. A network database is mandatory in that mode. |
| BROWSER_CHANNEL | Optional Playwright channel, defaults to msedge. Set chromium with Playwright Chromium installed on Linux. |

GITHUB_TOKEN is unrelated to application execution. No token is saved in this project.

## Hosted staging procedure

1. Provision a private, empty PostgreSQL database or a separate Supabase project. Back up existing data before migrations. Use an isolated schema owner for the application tables. Deny direct access from anonymous and authenticated web roles. Check grants and verify RLS with actual roles on the target instance.
2. As the future table owner apply the migration once with `psql -v ON_ERROR_STOP=1 --single-transaction -f supabase/migrations/001_core.sql` using standard secure PostgreSQL connection environment settings. The SQL editor is another option if the same owner will run the backend. There is no hosted seed of demo credentials.
3. Build with `docker build -t playra .`, run with DATABASE_URL, ORIGIN, NODE_ENV=production and PORT configured through the host, and terminate TLS at a reverse proxy. Alternatively use Node 24, `npm ci`, `npm run build`, `npm start`. Keep /api and the app on the same HTTPS origin. Restrict staging access. A static Vercel deployment alone cannot run this API.
4. Register the first admin through a restricted session and verify their identity independently. From the database owner console select the exact new profile and run `UPDATE profiles SET role='admin' WHERE id='<verified-profile-uuid>' AND role='player';` replacing the placeholder. Check that exactly one row changed. Record this bootstrap in the deployment log. Sign in again. Create venues, assign registered managers and staff, then configure facilities. Manager accounts can suspend or enable assigned staff and change result permission. Initial assignments are admin-only.
5. Verify access boundaries, session cookies, registration, time display, concurrent last-spot booking and rollback on the hosted database. Store encrypted backups and run restore drills. This staging path and Docker build were not exercised locally.

## Verification

Run `npm run verify` after installation with Edge available. This builds production assets and starts a private Playwright server using in-memory PostgreSQL. Keep DATABASE_URL unset and NODE_ENV out of production for tests. See acceptance.mjs and flows.spec.mjs. The suite checks API isolation and concurrent booking, test and manual payment flows, refunds, admin reassignment, mobile registration, cancellation and rebooking, venue setup, scoring, replay attachment and admin search. Automated accessibility checks cover the player home, filtered discovery, review and receipt. Width checks cover 375, 768 and 1440 pixels. Screenshots are in test-results. The sample clip can be regenerated with `node sample.mjs`.

## Before real customers

- Provision managed PostgreSQL and validate cross-venue access and concurrency against real independent connections. The local race test exercises serialized PGlite. For direct Supabase access, integrate Supabase Auth, map identities, replace closed policies with verified per-tenant policies and move sensitive operations into trusted transactions. Do not enable broad policies. Use a least-privileged service role, tamper-resistant audit retention and secrets rotation.
- Add verified registration, hosted email recovery, MFA for privileged roles, distributed rate limits, session revocation administration and monitoring. The existing login limiter is per process. Hosted reset is disabled. Add email, SMS or push providers only if required. In-app notifications work without credentials.
- Obtain a UAE merchant account and server credentials. Replace testGateway with a provider adapter, add expiring reservations, verified idempotent webhook settlement and reconciliation for failures, partial refunds and chargebacks. Never mark a payment paid on a client callback. The existing simulator stays enabled in staging. It does not move money or collect card data.
- Use protected object storage, image verification and signed media delivery for private assets. Photos currently use small data URLs. Linked video visibility protects the record, not access to an external URL. The bundled title card is public. No AI camera or tracking provider is connected.
- Review sport-specific score validation, time gating, dispute resolution, roster privacy, financial reconciliation and account retention. Add pagination, background expiry and notification jobs, and load, accessibility, RTL and device testing before wider rollout.

## Sports and earned tiers

After 001, apply `supabase/migrations/002_racket_sports.sql` once on hosted PostgreSQL. Existing installations should run only the new migration. It enables Badminton and Tennis and retires the default for the old self-reported profile skill. PGlite applies it automatically, tracking completion in schema_migrations. Only the local Kick Sports demo receives sample courts and doubles matches.

XP is calculated from checked-in results for the relevant sport identity. Player tiers are now separate from XP. See migration 013 below.

After migration 002, apply `supabase/migrations/003_player_identity.sql` once on hosted PostgreSQL before deploying the updated API. Local PGlite runs it automatically.

## Sport identities (004)

For hosted PostgreSQL, back up first, pause writes, and run supabase/migrations/004_sport_identities.sql after 003 in one transaction. Deploy the API and frontend together. Local PGlite runs the migration once automatically. Restore the backup and matching application version together if rollback is necessary.

Check that all fixtures have a sport and that existing booking, payment and result IDs remain intact. New registrations require an active sport UUID. Existing players confirm once, with an exact prior preference offered as a suggestion. Only built-in local sample players with matching preferences are preconfigured. Pending accounts show no earned tier until confirmation. A confirmed sport links matching legacy bookings and memberships, including checked-in verified results. Other completed bookings remain available in Matches and other memberships remain under Previous memberships. No competition or ranking credit is imported.

Participation is fixed at booking or waitlist entry. Only identity bookings contribute to earnedStats. Use that query for future progression and achievement features. Never aggregate raw player_statistics by account for competitive purposes.

## Identity switching (005)

Apply supabase/migrations/005_identity_switching.sql once, after 004, on hosted PostgreSQL before deploying the updated server and client. Back up first and apply in one transaction. PGlite runs it automatically. Existing sessions with no active selection resolve to the primary identity. Each session reference is constrained to the same player. New logins use the primary identity independently.

Identity mutations require a signed-in player. Clients send expectedIdentity for stale-tab detection. Creation only restores matching active legacy memberships. It does not update bookings or stats. The admin account directory continues to show the primary sport and tier.

## Team management (006)

Back up PostgreSQL and run supabase/migrations/006_team_management.sql once in a transaction after 005. Deploy teams.mjs with the updated server and client. Local PGlite runs the migration automatically. All existing teams start with recruitment closed and player discovery off. The existing Captain remains the sole owner. Legacy memberships require the matching identity before management.

The API locks the club for decisions and verifies current role, identity, candidate and expiry. Invitations and applications share a single pending slot per player identity and team. Requests expire after seven days and recent decisions appear for 30 days. Expiry is checked at read and decision time without a background worker. Joining by existing team code supersedes pending requests. Closing recruitment cancels open applications. Removing a member or transferring captaincy replaces the join code. Transfer revokes outstanding invitations. Member departures retain historical records. Recruitment search is intended for the local MVP and filters the opt-in sport directory on the client.

## Team challenges (007)

For hosted PostgreSQL, back up and apply supabase/migrations/007_challenges.sql after 006 in a transaction. Deploy challenges.mjs alongside engine.mjs and the matching client. Local PGlite upgrades on startup. The formats initially match the Kick Sports sample schedule. Set sports.side_sizes for any future sport before enabling challenges.

An accepted challenge is a request. The venue assigns a facility and optional official in Schedule. The agreed time, duration, format, venue and per-player fee are fixed. Reject and propose again to change terms. A unique challenge reference and the existing facility lock protect scheduling. Cancel a scheduled fixture through the match desk to refund bookings. No second invoice or team payment is created.

Registration closes at kickoff. Team fixtures require full, paid rosters to confirm. If a lineup is incomplete at kickoff the venue should cancel and refund it. A pre-kickoff cancellation releases that nomination and requires a fresh nomination to rebook. Leaving the club drops pending nominations only. Confirmed places keep the original name and side unless cancelled. Scoring requires at least one check-in on each side. Challenge history uses the existing result and does not award league points.

## Competition rollout (008)

Back up first. Apply supabase/migrations/008_competitions.sql in a single transaction after 007 on hosted PostgreSQL and deploy competitions.mjs with the API and matching UI. Local PGlite applies it on startup. Existing games have no season fixture and remain outside standings. Competition seasons pin scoring rules at creation. Only approved entries and completed season fixtures contribute to tables. Cancelled fixtures require replacement. Scheduling, capacity, original per-player checkout and refunds still use the venue workflow.

Version 1 uses local pilot rules, not federation scoring or cross-season rankings. Football uses goals and 3/1/0. Cricket uses total runs and 2/1/0. A drawn knockout requires a winner and explanation for a penalty shootout or super over. Basketball uses final points after overtime with 2 per win. Badminton counts games and Tennis counts sets, both best of three with 1 per win. All losses earn zero. Tables break ties by score difference and then scores for, then share rank. No ball-by-ball, period or individual set logs are required.

Admins can correct a current competition result in the match desk with a reason. The API archives the prior score and player outcomes in audit_logs, checks the revision timestamp and updates the same result and statistics rows. Knockout corrections stop when the next round is drawn. Finalization locks the whole season. Check corrections before advancing. Fixed draws assume every approved entrant can finish within the season dates. There is no automatic forfeit, substitute entrant or date extension.

## Independent ranking verification (009)

Back up the database. Apply supabase/migrations/009_rankings.sql after 008 in one transaction on hosted PostgreSQL. Deploy rankings.mjs with the server and updated UI. Local PGlite upgrades on startup. Migration leaves all existing results unverified for ranking purposes.

An admin, venue manager or assigned scoring official can verify a completed competition fixture after its scheduled finish, provided they did not submit the current result or participate in it. Verification checks both sides and the reviewed result timestamp. Corrections clear verification automatically. Admins may withdraw ranking credit with a reason, independently of the locked season standings. Review actions are audited. No editable ranking totals are stored.

Version 1 uses season win and draw points divided by verified matches. It compares ratios before rounding and shares positions on equal scores. Ranking periods are the previous 90 days by scheduled start, or the full selected season. Five results qualify. Identity and team credit are separate. A pair is grouped by its two sport identity IDs in either order. Only the verified lineup and confirmed, checked-in bookings count. Each side is credited once. Prior club history does not move after a transfer. Existing friendly XP is unchanged. The local demo uses test checkout and isolated tests. No demo leaderboard entries are seeded.

The MVP recomputes projections from eligible results on read. Review query performance and pagination before scaling beyond the pilot. The regular verification suite includes a separate in-memory ranking test with historic fixtures, including tied positions, expiry, withdrawals, duplicate verification, correction, pairs and no-show coverage.

## Phase 7 competition integrity

Apply supabase/migrations/010_integrity.sql once after 009 on hosted PostgreSQL before releasing this version. Local startup registers the migration automatically. Back up the database first. Refresh open clients after upgrading.

A checked-in player can appeal a published competition score once per revision from the matching sporting identity on the booked match details page. Only one appeal can be open per match. The claimant and administrators see the reason and response. Other participants see the review status only. While open, the fixture is excluded from league points, rankings, competition levels and awards. The recorded result and ordinary profile statistics stay visible pending a decision.

Administrators use Matches, filter by sport and open Score appeals. Upholding restores the prior eligibility. Correcting replaces the score and player statistics in the same transaction, requires another official to verify ranking credit, and preserves the original evidence. An appeal permits correction of a finalized league fixture or last knockout round. Already drawn later rounds block earlier score replacements. Escalate those cases for manual bracket review and keep the appeal open until resolved. No automatic redraw or reversal of downstream games is provided. Competition audit history searches score and review events under the current filters.

## Phase 8 in-app notifications

Back up hosted PostgreSQL and apply supabase/migrations/011_notifications.sql once after 010 before deploying the new server and frontend together. Local startup records the migration automatically. Existing messages retain their original identity or account scope and start unread.

The bell totals unread alerts across owned identities and the account. Only the active sport and shared messages are returned. Selecting a sport changes the session identity. Account contains casual bookings and unassigned history. Each identity can mute new alerts independently. Muting leaves existing messages, invitations and booking obligations intact. Read actions check the recipient and current identity.

Reminders are generated at refresh within 24 hours of confirmed bookings and expire at the start, cancellation or completion. Achievement and XP notices are generated when viewing the corresponding identity and deduplicated by milestone. Notices record events. Rankings remain authoritative after a review or correction. The player app refreshes on focus and every minute when visible. No email, SMS or background device push is configured.

## Pilot closeout after Phase 8

Apply 012_pilot.sql after 011 on hosted installations. Start with a backup and pause writes. Apply each missing migration once in filename order and deploy the matching API and client together. Local startup applies missing migrations automatically. Restore the matching database snapshot and application build together if rollback is needed.

- Players control first-name visibility in Profile independently for each sport. The match roster defaults to private. Confirmed participants can see only names shared within their active identity. Team management and operational check-in remain separate.
- Competitions supports search and a completed-season archive. Administrators can filter by sport. Finance filters by sport, facility, date, method and payment status. Export uses the same selection and includes receipt and sport IDs. Combined totals include simulations. Use Manual for real-world recorded receipts.
- The browser retries selected booking, payment, result and review commands once on a network failure with the same request ID. Receipts are scoped by account and action. Payload, role, venue or active identity changes invalidate a retry. Hourly cleanup removes expired sessions and receipts older than seven days.
- Local checkout remains simulated. Network PostgreSQL rejects simulated checkout and early scoring unless DEMO_MODE=true is explicitly set for an isolated demonstration. There is no live payment provider.
- Run npm run verify for the in-memory API and browser suite. For npm run test:postgres supply PILOT_TEST_DATABASE_URL pointing to a dedicated disposable database named playra_test with schema creation permission. Never reuse the application database. The test applies the migrations in a unique schema, verifies disabled checkout rollback, races two real connections, checks payment and identity linkage, and drops the test schema.
- Before live onboarding, validate the hosted environment, least-privilege database roles, shared authentication limits, elevated-user MFA, account recovery delivery, private media access, monitoring, load, backup recovery and provider reconciliation. Local verification does not certify these production controls.

## Player points and football contributions

Apply 013_player_points.sql after 012 before deploying the server and client together. Local startup applies it once. Existing identities retain XP and history. The replacement tier starts at Beginner. Automatic promotions use the verified progression policy below. Users cannot set their tier.

Football scoring records assists by booking alongside goals. Old records default to zero recorded assists. G/A is computed from goals plus assists. The server rejects per-player contributions or team assist totals above the team score. It cannot identify individual goal events from aggregate totals.

The all-format player board uses verified competitive results in the active sport. Rating is the rounded percentage of wins plus half draws, with one win and one loss added to stabilize small samples. Points equal rating plus 2 per game, 5 per win and 2 per draw. Football adds 3 per goal and 2 per assist. Equal scores share a position. Existing format and period tables remain under Competition records. These are provisional weights.

The local demo loads read-only fixtures from players.mjs and a generated portrait atlas in public/players.jpg. These 50 fictional profiles do not create logins, transactions or match history. Network database mode omits demo rankings.

## Automatic promotion policy v1

A sporting identity earns the highest tier for which all three thresholds were reached together after any verified competitive match. Read the thresholds in progression.mjs. Amateur requires 5 games, 10 performance points and a 45 rating. Semi-Pro requires 15, 35 and 50. Pro requires 30, 80 and 60. Superstar requires 50, 150 and 70.

Only confirmed, checked-in participants with statistics in the verified lineup qualify. Count the full history across formats in this sport, in scheduled order. Use the existing leaderboard rating and performance weights. Performance points exclude the games and rating components of the total leaderboard score. Other sports currently record outcomes only. Football also counts individual goals and assists. Further losses may lower a rating without revoking a tier.

The API updates sport_identities.player_tier in the result or appeal transaction and reconciles previously verified history on startup. No new migration after 013 is required. A disputed, corrected or withdrawn result leaves the calculation until eligible again. Replay prevents duplicate credit. Promotion notifications respect the Progress preference and occur once per tier per identity. Fictional display profiles use their sample totals independently.

## Individual statistics and ratings

Apply 014_sport_statistics.sql once after 013 on hosted PostgreSQL before updating the API and frontend together. Local startup runs this additive migration automatically. The Tournaments page includes league seasons and knockouts. Existing #Competitions links, database identifiers and notification preferences remain compatible.

Officials may enter individual match statistics for checked-in players. Empty fields mean unrecorded. A zero means an observed zero. A score correction with no details object keeps the prior breakdown. When submitting a replacement line for a player, supply all known fields for that booking. Corrections clear verification. Profile totals cover recorded games of the active identity. Rating, ranking and tier calculations use independently verified eligible results only.

The provisional individual contribution weights are defined in sportStats.mjs. Cricket uses runs × 0.1, wickets × 2 and catches × 1. Basketball uses points × 0.2, rebounds × 0.25 and assists × 0.5. Badminton uses smash winners × 0.5, net winners × 0.5 and aces × 1. Tennis uses aces × 0.5, non-ace winners × 0.2 and break points converted × 1. Round each match total to the nearest whole number and cap at five. Add those points to performance. The rating adds three times the average contribution per verified game, rounded and capped at 100 overall. A missing breakdown adds no bonus. Existing Football scoring is unchanged.

## Phase 4 player analytics

No database migration is required after 014. Deploy analytics.mjs alongside the backend and rebuild the client. Analytics use the verified, checked-in projection in rankings.mjs. Game IDs are provided on the viewer’s own history only. Reports use numbered labels for participants who have not opted into roster visibility. Scorecards contain the competition, season, date, team names or side labels, side size and score. They do not include player lists, statistics, account IDs or private links.

The provisional per-match rating starts at five, adds two for a win or one for a draw, and adds 0.6 per performance point up to three more. Football uses three per goal and two per assist. Other sports use the weights in sportStats.mjs. A unique highest rating with complete participant statistics earns Player of the Match. Older football score-only records have zero-valued contribution fields. Records with absent breakdowns in other sports have no individual bonus. Scores and badges recalculate after a withdrawal, appeal or correction. Downloaded images and historical notifications do not update retroactively.

Lifetime badges include ten appearances, five straight wins, a perfect rating, Player of the Match and three single-match statistical thresholds per sport. See analytics.mjs for the thresholds. These distinctions have no effect on XP, the 100-point career rating, season standings or promotion.

## Team management and rankings

Apply supabase/migrations/015_squads.sql once after 014 on hosted databases before deploying the backend and rebuilt client. Local startup runs this migration automatically. Existing memberships default to unconfirmed availability, no number, no position override and no deputy privileges. Partial indexes enforce unique active numbers and a single active deputy per club. Rejoining creates a fresh membership. Captain transfers clear deputy status on the promoted member.

Ranking comparisons are computed on read with the existing verification and dispute rules. The default window is still 90 days. Scores use the recorded side totals, with any deciding side counted in the outcome only. Team filters do not change player progression or standings.

## UAE team locations

Apply supabase/migrations/016_team_city.sql after 015 on hosted databases before the backend update. Local startup applies it automatically. Legacy clubs default to the original launch city, Ras Al Khaimah. New clubs start with the creator's profile city and captains can edit this independently. Rankings use current home cities for every period. The national scope includes the entire UAE-only deployment. Add explicit country fields before expanding outside the UAE.

## Tournament area and combined team rankings

Apply supabase/migrations/017_season_city.sql on hosted databases after 016. Local startup applies it automatically. Existing seasons default to Ras Al Khaimah. Include city.mjs with the backend. The season host city is independent of individual fixture venues. Team rolling and lifetime rankings aggregate verified outcomes across team sizes within a sport, once per team per game. Season standings and individual format rankings are unchanged.

## Match classification and credit policy (018)

Back up the database first. Apply 018_match_policy.sql once after 017 in a transaction as the table owner, then deploy the matching backend and client together. The local database migrates on startup. Compare bookings, payments, identities, results, player statistics and progression with the backup before reopening writes. For rollback restore the matching backup and previous application together.

The cutoff is result creation. Existing results keep policy 1 and their existing statistics, XP and ranking eligibility. Preserve those rows and their policy on correction. Do not rewrite historical friendly credit without a documented impact review and approval. Existing season fixtures are classified Competitive. Other existing games default to Friendly. Review upcoming games and assign eligible scoring officials to pending competitive fixtures before play.

New results use policy 2. Friendly attendance never creates performance records. Competitive statistics follow submission for checked-in participants with a matching identity. XP and streak eligibility require independent verification and no unresolved appeal. Season standings remain separate. See the Phase 7 rules for standalone competitive results.

Only published individual games appear in the public game feed. A Full game may accept waitlist entries before cutoff. Finished reflects scheduled end or completion and does not certify a result. Staff publication permission covers assigned individual drafts only. Team challenge delegation is per membership. Neither grant confers scoring rights.

## Preferred times (019)

Apply supabase/migrations/019_play_interest.sql after 018 before deploying the server and player UI. Local startup applies this additive migration once. Requests belong to the active sporting identity. Unique keys prevent duplicate venue and time entries for an identity. Only future requests appear. Past entries remain stored pending a retention decision. No booking, waitlist, payment, hold or sporting credit is created. Managers and staff with publication permission see only their venue's aggregate demand. Administrators see all venues. A suggested start is checked against opening hours. Scheduling still performs the authoritative availability check.

## Team fixture coordination (020)

Back up first. Apply supabase/migrations/020_fixture_squads.sql after 019 before deploying the application. Local startup applies it automatically. Responses are per game and active membership. Only the member and their captain receive individual responses. Replacement requests are per team and game, visible to venue operators through their existing match scope. No public recruitment post, automatic assignment, payment, hold or scoring change is made.

## Opponent search (021)

Back up first and apply supabase/migrations/021_opponent_search.sql after 020. Local startup applies this additive migration automatically. Search and request records are separate from matches. Search selection locks the listing and creates a single Accepted challenge in the same transaction. The venue's existing scheduling transaction checks the facility again. No fee or payment is triggered by an invitation, search or selection. See 022 for optional holds. Unselected requesters receive an in-app update. Expired searches leave the feed and remain stored.

## Team reservations (022)

Back up first. Apply supabase/migrations/022_team_reservations.sql after 021 on PostgreSQL 15 or later, then deploy the server and client together. Local startup applies the migration once. Existing challenges retain per-player checkout and no hold. Existing bookings, payments and historical credit are unchanged.

Venue managers configure their venue in Schedule. Admins can configure any venue. The default hold duration is zero (disabled). A direct invitation starts a hold when sent. An open search starts one only at opponent selection. Accepting a direct invitation does not extend it. A hold expires at the earlier of the configured deadline and kickoff. Rejection, withdrawal, decline or scheduling ends it immediately. Availability reads use the active_team_holds view without a cleanup worker. A proposal can survive expiry but requires an available facility when approved. While held, schedule the specified facility. The scheduling transaction rechecks overlap and rolls back the entire conversion if validation fails.

New invitations and open listings snapshot the venue checkout policy when created. Free requires a zero price and creates no payment or refund row. Per player retains the existing simulated checkout. These options apply to team challenges only. Holds use the policy at hold creation. Neither option enables live payment collection. Commercial terms and production billing remain open decisions.

## Phase 7 — Verified match records across playing modes

No schema migration. Back up before deploying the server and client. Startup recalculates tiers for identities in sports with verified results. This can add ranking and progression credit for previously verified policy 2 individual games and direct team challenges outside a season. Check those results before a hosted rollout. No legacy friendly is reclassified or added to a ranking. Policy 1 results retain prior statistics and XP treatment. Existing season eligibility and standings are unchanged.

The assigned scoring official checks attendance on both sides and submits the score and player statistics. The profile shows recorded totals immediately and labels unverified history. A different authorized official who did not participate may verify after the scheduled end. Pending appeals suspend credit. Corrections clear verification and require a new review. Withdrawal removes ranking credit and policy 2 XP. Do not manually edit the stored tier.

Standalone games use the same five sport scoring policies as competitions. Confirmed, checked-in identity bookings with submitted statistics count toward player reports, badges, rating, progression and rankings. Both sides must qualify. Team credit requires the scheduled challenge and matching original side and roster membership. Each eligible club counts once per game, even when multiple players checked in. Individual games cannot award credit to a player's current club. Season filters include only the corresponding season. Individual formats use explicit balanced labels such as 5v5 when present, otherwise half of even capacity. Odd capacity without a recognized label and uneven formats appear under Other formats.

## Phase 8 operational checks

Needs attention appears on Overview, Assignments and Notifications when tasks exist. It uses the current operator's visible matches and permissions. Open the match to review attendance, assign an official, close a friendly, submit a score or verify a result. The queue grants no extra permissions.

Player alerts reconcile on state refresh. They are in-app only and respect sport notification preferences. Time requests do not reserve capacity. Nomination prompts expire at the booking deadline or clear when no longer actionable. No schema or historical credit changes are required.

Before a hosted rollout, build the container and run the pilot tests against a disposable migrated PostgreSQL database. The static container test checks module inclusion only.

## Match recording and entry requirements

Back up the database and apply supabase/migrations/023_match_recording.sql after 022 before deploying the client and API. Local startup applies it once. Existing matches default to no scheduled recording and no new entry restriction. Replays still use the existing access controls.

Select Competitive when scheduling an officiated match. Individual games can have an optional minimum earned tier. The server checks the active identity on joining or waitlisting. Entry requirements lock at publication. Friendly attendance does not earn official statistics or XP. Independent verification remains required for competitive XP and ranking credit.

Select Recording scheduled only when the venue has arranged capture. This also applies to fixture requests. Attach a replay after completion and select its audience. Scheduled recording alone does not make a video available.

## Vercel hosting

Use the repository root with the Vite preset. Keep the build command from vercel.json. Vercel serves dist and runs api/index.mjs for POST /api. The function shares the same Express routes as the standalone server. It never starts a listener or creates the local demo database.

1. Connect a dedicated empty PostgreSQL 15+ database to the project and check that DATABASE_URL is set for the target environment. Keep it server-side. Use a pooled URL for requests. Avoid sharing production data with previews.
2. For the first deployment to an empty database only, set PLAYRA_INIT_EMPTY_DB to 1 for that environment. Redeploy the latest main commit. The build applies the numbered migrations in a transaction and refuses to initialize a populated schema. Remove the flag after successful setup. Existing installations require incremental migrations.
3. Vercel system domains use the deployment, branch and production URL variables. For a custom domain set ORIGIN to the exact HTTPS site origin. Check the startup POST /api for HTTP 200 with JSON containing sports and settings. Sign-in and registration require a live database.
4. The hosted database starts with sports and settings. Local demo logins, venues and bookings are never copied. Configure operators and venues separately. Schedule session and receipt cleanup separately on hosted PostgreSQL and apply shared rate limiting before a public launch. The standalone server keeps its own cleanup timer.

Run node vercel.test.mjs locally to exercise first-time setup and API configuration errors against disposable test resources.

## Hosted demo snapshot

The one-time production import uses marker rak-demo-2027-v1 in playra_demo_imports. Ordinary builds do not run the import. The snapshot is generated in memory from fictional fixtures and mapped to existing sport IDs. It excludes local credentials, personal accounts, sessions and command history. All generated accounts have randomized unusable login digests, including privileged operators. Use an independently registered account to browse the community.

Run node import-community.test.mjs for a disposable import, collision rollback and repeat-run check. The hosted snapshot has real dates and no recurring demo scheduler. Upcoming fixtures eventually expire. Never drop the marker to refresh the schedule.
