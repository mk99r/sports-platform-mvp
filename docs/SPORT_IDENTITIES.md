# Sport identities in Playra

Approved architecture and roadmap. This updates the sequencing in FEATURE_PRIORITY, PRODUCT_VISION, REDESIGN_PLAN and TECHNICAL_ROADMAP. No runtime changes or database migrations are included.

Launch with Football, Cricket, Basketball, Badminton and Tennis. Volleyball is deferred. Reconsider replacing Tennis only after reviewing facility availability and demand.

## Product contract

One account owns personal details, login, permissions, bookings, receipts, refunds and notifications. Each player chooses one primary sport at registration. That creates their first sporting identity at Rookie. The primary sport is the default on sign-in. Later the player can explicitly add another sport or switch between existing identities. Changing the default never overwrites an identity. A session's active identity determines the community being viewed. A Home sport filter changes only the fixtures being browsed.

The primary identity defines the default competitive community. Only an explicit identity switch changes which community the player acts in. Teams, memberships, statistics, progression, achievements, rankings and competitive history belong to individual identities. No account-wide sporting totals or shared awards.

Home opens on the active sport and keeps today's strip, scrolling schedule, venue grouping and availability. Other sports remain easy to browse for casual play. Show “Casual only · Won’t count toward your record” before confirmation when applicable. Never create an identity from a booking or invitation.

Profile shows one sport at a time, with its own position or role, optional portrait override, Played/Wins/Losses/Draws where meaningful, streak, XP, tier, clubs and results. Keep all upcoming bookings visible with sport and casual labels so switching cannot hide a commitment. Keep the existing scheduled-end and completion rules. Private booking history retains casual games. Notifications deep-link into the appropriate community after an ownership check.

## What changes in the existing MVP

| Area | Current implementation | Proposed change |
| --- | --- | --- |
| Registration and profile | profiles.sports is free text and position is global. Migration 003 added personal details and clubs. | Keep profiles as accounts. Add sport_identities with id, account, sport, position, optional photo and created time. Enforce unique(account, sport) and one primary per player using an owned primary reference. Create account and first identity atomically. |
| Catalogue | src/Hub.jsx enumerates sports. src/Home.jsx and src/Play.jsx prioritize Football. friendlies.mjs has sport templates. | Load selectable sports from the existing sports table. Use stable sport keys for icons, formats, seeding and rules. Display names can change. Provide a generic icon. |
| Scheduling | Facilities supply the sport. Matches have kind and status. | Snapshot sport on each fixture from its facility on the server. Prevent changing it after bookings. Keep Match versus hire separate from friendly versus competitive. |
| Booking and attendance | Bookings and check-in are account based. | Preserve account ownership, payment and duplicate checks. Store nullable participating identity and participation mode at entry. Preserve through waitlist promotion and check-in. Validate owner and sport on the server. |
| Scoring and progress | engine.mjs records outcomes for every checked-in player. progression.mjs and admin tiers aggregate by account. src/MatchDesk.jsx branches on Football. | Keep attendance and scores. Associate credited statistics with the captured identity. Filter the shared earnedStats query, profile history, streaks, admin views and future boards by identity. Keep unique(player, game). |
| Teams | clubs already have a sport. club_members uses account IDs. teams holds A/B sides for one game. | Extend club_members with the matching identity. Reuse club roles, invite rotation and leaves. Keep A/B sides separate and link them to entrants when applicable. |

Use the existing API, database and React navigation. Enforce ownership and sport consistency in shared server checks and database constraints where practical. Scope role checks to the selected club or competition. Never rely on a browser filter for access or credit. Keep account-level venue staff and finance permissions unchanged.

## Crediting a game

Recommended policy preserves the current friendly-led MVP while separating participation and competition. The server fixes the participation mode when the player commits. Switching, adding a sport later or viewing another community never reclassifies an existing booking.

| Entry | Private booking | Sport record, streak and XP | Ranking and competitive history |
| --- | --- | --- | --- |
| Friendly with active matching identity | Yes | Yes after checked-in, verified result | No |
| Friendly in another sport, even if a second identity exists | Yes | No | No |
| Eligible competition with matching identity | Yes | Yes after verified participation | Only under published rules |
| Competition without matching identity | Reject | No | No |

If a second identity exists, offer “Switch to Basketball” before booking alongside “Play casually”. A switch requires an explicit choice. An official roster requires a matching identity, even for team friendlies. Casual guests may play open friendlies without joining a club. No XP for no-shows or cancelled games. Keep XP separate from rankings. Do not infer ranking eligibility from a final score alone.

Example test case: a Football player books Basketball casually, then adds Basketball before tip-off. After check-in and scoring, both official profiles remain unchanged. A subsequent eligible Basketball match credits only Basketball. Switching to Football before the result is posted changes nothing.

## Community features in delivery order

1. **Teams and invitations.** Create clubs in the active sport. Validate existing codes against that sport. Target direct invitations to an identity, with pending, accepted, declined, revoked and expired states. Check current authority and membership on acceptance. Allow multiple clubs but enforce season roster restrictions at entry.
2. **Recruitment.** Scope openings, positions, search, applications and captain review to one sport. Make discovery opt-in. Show only the matching public sporting profile. Never expose other identities, private contact details or birth dates. Acceptance reuses membership checks.
3. **Challenges.** Require matching sport, format and eligible entrants. Captain acceptance creates a proposal. Venue confirmation allocates one existing fixture. Snapshot approved rosters and actual participants so transfers never rewrite results. A friendly cannot award league points. Only an authorized competition fixture can affect a season.
4. **Leagues and tournaments.** Give each competition one sport and format. Freeze a rules version per season. Support a club, individual or pair as the entrant when the format requires it. Start with manual scheduling. Reuse venue slots, check-in, scoring and disputes. Keep knockout advancement pending until a valid winner exists.
5. **Standings and rankings.** Standings belong to one season and division. Individual and team rankings are separate, scoped by sport, format and published eligibility window. Never combine sports into a global score. The previous football five-game and 90-day proposal remains a pilot option only. Recompute from verified results after audited corrections, without double credit. Flag affected downstream knockout fixtures for review before advancing again.

## Sport rules

Keep one shared fixture lifecycle. Start with a small registry of supported formats and result validators, plus versioned rules for competitive play. Use common result fields for winner, outcome and status, with validated sport-specific score details when needed. Retain current simple score entry for compatible friendlies. Do not invent detail for old scores. Enable competitive formats only once their rules are tested.

| Sport | Examples of distinct requirements to define per format |
| --- | --- |
| Football | Goals, draws, points, goal difference, knockout shootouts separate from normal score |
| Cricket | Runs, wickets, legal balls, innings, ties and no-results, net run rate if required |
| Basketball | Points, periods, overtime and points differential |
| Badminton | Singles or pairs, games won, game scores and deciding game |
| Tennis | Singles or pairs, sets, games and tie-breaks |

These are design examples. Competition organizers approve formats, tie-break order, forfeits and ranking criteria before publication. Keep the requested summary stats for now. Never turn a no-result into a draw or apply football goals to other sports.

## Safe rollout

- Keep all five current sport IDs. If Tennis is replaced later, create a separate Volleyball sport, keep Tennis records and honor outstanding bookings. Never rename Tennis rows into Volleyball.
- Back up and rehearse on a database copy. Add nullable fields before changing reads. Reconcile fixture sports against venue and booking history. Flag ambiguous records. Prompt existing players to confirm their primary sport, with a suggested choice only for an unambiguous match. Do not use a Football fallback.
- Preserve existing club memberships and captain access. Link them on confirmation of the corresponding sport identity. Keep unmatched memberships available for reconciliation without granting competitive eligibility. No silent creation of extra identities.
- Keep previous results accessible as legacy history. Reconcile verified matching results once per identity for progression after review. Keep unresolved credit separate and disclose any XP differences before cutover. Never seed rankings from unreviewed history. Preserve existing booking IDs, payments and audit logs.
- First release registration, one identity, sport-aware Home and Profile, casual cross-sport booking, scoring isolation and existing club checks together. Then enable additional identities and switching. Expand teams, challenges and competitions only after isolation tests pass. Keep legacy fields until rollback and reconciliation have been verified.
- Test every sport, forged identity IDs, duplicate registration and simultaneous booking, stale sessions, waitlists, captain transfers, mixed-sport invitations, early completion, payment reconciliation, score corrections and repeat migrations. Run the existing mobile, accessibility, role and booking tests throughout.
