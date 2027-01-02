# Playra | Ras Al Khaimah demo

## Launch

Use Node 24 and npm. In the project folder run `npm ci`, `npm run build`, then `npm start`. Open [the local app](http://127.0.0.1:4173). No credentials or network connection are needed after installing packages. Use a single server process per local data directory. Shut down with Ctrl+C and wait for exit before restarting.

The local-only seed runs once on first launch. On the welcome screen select **Sign In**. The four demo buttons use these accounts with password `KickDemo!26`.

| Email | Access |
| --- | --- |
| player@playra.test | Alex, individual player |
| manager@playra.test | Omar, Kick Sports manager |
| staff@playra.test | Sam, assigned referee |
| admin@playra.test | Layla, platform administrator |

Use fictional data. The example roster, schedules and payment entries are seeded for demonstration. The base demo has no player performance statistics. The venue location is city-level. Confirm the actual address, operating hours and commercial terms before use.

## Player navigation

Play opens individual games for the active sport. Browsing a different sport leaves your active identity unchanged. Use Filter to choose friendly or competitive games. Play and game details refresh every ten seconds while visible. Bookings are checked against current availability on submission.

Teams contains membership, recruitment, squad management and team rankings. Challenges contains direct invitations and non-tournament fixtures. Players without a team can go straight to Teams from Challenges. Tournaments and Rankings have separate tabs. Open the menu for venues, bookings and receipts, or tap the avatar for Profile. Switching identities clears the previous feed filters. Old #Home links still open Play.

## A five-minute presentation

1. Enter as Player. Open Play, select Football and choose a match. Review the price and cutoff, join and confirm the test payment. Open Bookings & receipts from the menu. Cancel to show the refund, then join again.
2. Open Profile and sign out and enter as Manager. Open Matches and choose the same date and pitch. Confirm the match once the minimum is met. Check players into A or B. After the scheduled end, choose Finish friendly. Attendance is retained without a score or progression.
3. Attach the sample replay. It is a silent title card made for testing playback. Sign in as the player again and find the completed match in My matches.
4. In Manager → Schedule, choose a date, switch to Week and create a Private slot. Set the **total** hire price. Record manual payment on the slot. Cancel the slot and record the refund in Finance only after returning the funds. A Block reserves time without a payment.
5. In Admin, add a venue. Have a test account registered first, then select it in Users, assign Manager and choose the venue. Role changes invalidate old sessions. Use Settings for sports, commission percentage on future payments and in-app wordmark. Search Matches and review Finance or export CSV.

Return to a navigation item to fetch fresh data after actions in another browser. The back button within match details returns to the previous screen. Times are Dubai local time, prices in AED. A player on the waitlist receives an in-app notice when a spot opens and must confirm before another player takes it.

## Troubleshooting

- If the calendar seed is in the past, create future slots or start a fresh demo by setting DATA_DIR to an unused folder such as `./data/demo2` before starting. Keep the original directory intact.
- If a forced exit leaves a database lock, first verify that no instance is using that directory. Preserve it for recovery. Use a fresh directory for a new demo. Never run multiple instances against the same PGlite files.
- Local password recovery prints a one-use code in the server terminal, valid for 15 minutes. The reset form needs the same email and a new password of at least eight characters.
- Windows PowerShell can run `npm.cmd` if script execution is restricted. Do not use the Vite development server alone. The Express process serves the built UI and API together.

## Friendly schedule

Play opens on Today in Dubai time. Swipe the calendar or tap a date to jump to its divider. Scroll the list in either direction to update the selected date. All friendlies are open to every tier.

The local Kick Sports demo fills the next two weeks once per Dubai date using free slots on the five seeded facilities. It aims for three upcoming sessions per sport per day. Past times, closures, reserved slots and previously cancelled times are skipped. Games disappear from the upcoming list as they start. Hosted databases receive no automatic fixtures.

## Player profile

Edit your optional date of birth and social usernames in Profile. Streak counts consecutive seven-day windows back from today with at least one XP-eligible checked-in result each. Confirmed bookings disappear at the scheduled end or on refresh after completion or cancellation. Recorded results remain in match history.

Create a team, select Invite and share the code with another player. They can enter it under Join team. Only captains can replace codes. Members can leave. Team challenges and competitions are future features.

## Primary sport

Register with Badminton and open Play. Choose Tennis to browse a casual friendly. Review the casual notice, book a place and check the receipt and Profile. The booking is visible, and the active profile remains Badminton. After scoring, the result stays in Matches and adds no XP. A checked-in Badminton game with a published result counts toward the Badminton profile. The built-in player demo starts with Football.

## Switch sports

In Profile, expand Switch sport and choose a new sport under Add a sport identity. Add & switch activates it immediately. Each identity has its own position, profile photo, results, teams, XP and tier. Other personal details are shared. Select an existing sport in the same panel to return. Refresh keeps the selection and a new login opens the primary identity.

New friendlies never grant sporting credit. For competitive games, add or switch to the matching identity before booking or joining the waitlist. A booking or waitlist entry keeps its original participation mode even after a switch. Matches lists all account bookings and receipts.

## Teams, invitations and recruitment

Open Teams in two separate browser profiles with players in the same sport. In the first account, create a team and open Manage team. Use Team settings & recruitment to publish an opening. From the second profile open Find a team and apply. Review the application under Manage team in the first profile. Approve to add a member, then check the roster in both profiles.

For an invitation, share the individual player code under the teams section or opt into discovery under Find a team. A captain can send an invitation under Manage team and Invite a player. Respond in Teams or Notifications. Join code remains a separate reusable way to join directly. Only share a join code with people who should have immediate access.

Team permissions follow the active sport. A captain must transfer control to another active member before leaving. Removing a member preserves their past matches.

## Team challenges

Use two player accounts and a manager in separate browser profiles. For a short demo, create two Badminton teams and select 1v1. In Challenges, choose Challenge a team, pick an opponent and propose a future Dubai time and AED per player. The opponent accepts in Challenges. A venue manager opens Schedule, chooses a free matching court and schedules the fixture. A conflicting slot leaves the request pending venue approval.

Each captain nominates one player in Challenges. Each nominee chooses Review & confirm, reviews the price and completes test checkout. Both sides can follow confirmed counts. The manager confirms the full match and checks in players on their assigned sides. For friendly challenges, finish without scoring. For competitive challenges, assign a scoring official when scheduling. That official publishes after the scheduled end and a different authorized official verifies. For larger formats repeat nominations and confirmations until both sides are full.

## Tournaments and seasons

As admin, open Tournaments. Choose a sport and format, a competition name, a season name, and inclusive Dubai dates. Reuse the same competition name and format for a separate season. Registration opens on creation. Players open Tournaments from the main navigation for the active sport. Club captains enter Football, Basketball or Cricket teams. Tennis and Badminton accept individual entrants and doubles partners. Use a partner code for doubles. The partner must accept before the admin can approve the entry.

Approve 2–32 entrants and start the season. Registration locks. Draws follow application order. For a league each entrant plays every other entrant once. For a tournament the highest seeds receive any first-round byes. Admin assigns a venue, Dubai time, duration and price per fixture. A manager confirms the facility in Schedule. If rejected, expired or cancelled, assign the fixture again from Tournaments.

For club fixtures nominate players in the season fixture. Singles and doubles entrants are nominated automatically. Each participant checks out individually. Officials confirm, check in and score the existing match. View the updated league standings or bracket in Tournaments. An admin verifies the round before generating the next knockout round or finalizing the season. A final standing shared on every tie-break stays shared.

## Rankings and achievements

Choose Rankings in the main navigation. Tap the header avatar to open Profile. The local demo offers ten fictional profiles for each sport. Expand a player to see their rating and statistics. Select Verified to see actual competitive records. The active identity determines the sport. Each format has a rolling 90-day board and separate season boards. Individual competition records qualify after five verified matches in the chosen format and period. A short season can therefore have final standings without ranked players. Singles have no team board.

After a competition game ends, a different authorized official can open the match through Matches or Assignments and choose Verify for rankings. The scorer cannot verify the same score. The ranking review queue lists eligible fixtures. Profile XP and the season table still follow the existing published score workflow. Casual games, team friendlies, pending results and unchecked players do not earn competition credit.

Check the counted fixture list and open an earned achievement to see its evidence. All new identities start at Beginner. Tap the avatar and open How to progress to see the three promotion targets. Each identity progresses from verified results in that sport. XP still accrues independently and does not promote players. Lifetime awards remain specific to the active sport. Switch identities to see an independent record.

## Performance and reports

Open the avatar and scroll to Performance. Select a season, the last seven days, the last 30 days or all time. Form is shown oldest to newest across the five latest results. The graph covers the latest ten. Select a game or badge to view its source report. Stars indicate Player of the Match awards.

Under Rankings, choose Verified for actual sport records or Demo for fictional profiles. Scroll to Compare for a radar chart, player statistics and head-to-head results. Only games on opposing sides count. Individual stat axes use the larger of the two totals. Win rate and rating use a 100-point scale. Missing statistics are shown as dashes. Demo profiles have aggregate totals only, so they have no time windows, improvement trends, head-to-head history or reports.

Use Leaders to select statistics. Most improved compares the last three match ratings with the prior three in the same period. Only positive changes are listed. The operating system share sheet or PNG download is available inside a verified report.

## Team management and rankings

Choose your sport in Profile, open Teams and expand Manage team or View roster. Set your availability for this team. Captains can open Squad details to assign a number (1–99), set a position or appoint one vice-captain. The vice-captain can edit numbers and positions. Clearing a position returns to the sport profile position. Availability helps with nominations and does not change any booking or confirmed lineup.

Open Teams and select Team rankings. Select 30 days, 90 days, all time or a season. Compare two entries using the selectors above their form, win rates, points and scores. A team needs five verified games in the selected period for a public rank. All team sizes within the sport count together. A season selection only includes games from that season. Your own qualifying record is visible earlier.

## Teams tab and UAE rankings

Use Teams in the player navigation to view memberships, recruit or join a team in your active sport. Team rankings starts with the profile city. Select Whole country to see the UAE table. RAK and Ras Al Khaimah match. For racket sports a pair qualifies locally in either partner's city. Local and national ranks use the same verified results and minimum games. Change your city in Edit profile. Captains can change a team's home city under Team settings & recruitment.

The hamburger menu includes Bookings & receipts for upcoming, waiting and past bookings. Existing My matches links and receipt links still work.

## Individual rankings

Rankings opens with My city using the profile city. Whole country covers the UAE. The area applies to the points leaderboard, leaders, comparisons and individual competition records. Team and pair rankings are available only in Teams. The demo includes six fictional players in Ras Al Khaimah and four elsewhere in the UAE per sport. Verified rankings never include sample players.

## Tournament area

Tournaments shows seasons hosted in your profile city by default. Choose Whole country to include events across the UAE. Search and status filters apply within the selected area. The host city is set by the administrator when opening registration.

## Preferred times

In Play, select your active sport and expand Request a time. Choose a venue and start in Dubai time within the 14-day calendar. You can withdraw a request until its start. When the venue publishes a game for that exact sport and time, use View game to book separately.

In Schedule, expand Preferred times. Counts group by venue, sport and exact start. Plan game opens a draft using an available 60-minute slot when possible. Review format, duration, capacity, price, officials and publication status before saving. Staff with publishing permission can see their venue's counts in Assignments.

## Team fixtures

In Teams → My teams, choose a team if you have several. Upcoming games from direct challenges and team competitions share one schedule. Select your availability for each fixture before nomination. Captains can review replies and nominate members. Players confirm their own places through checkout. Use Challenges for invitations and Tournaments for the full season.

If a side is short, its captain can select Ask venue for replacements. Venue staff see requests for assigned matches in Assignments. Managers see them in Schedule and Matches. Coordinate a replacement manually, invite them to the team, then nominate them. Filling the remaining nomination slots clears the request. Reopen it if someone declines.

Fixture history includes completed and cancelled games. The win, draw and loss summary counts verified competitive results without an open dispute. It is separate from ranking eligibility. A friendly is participation only.

## Opponent discovery

In Challenges, expand Challenge a team. Invite a team sends a private invitation. Open challenge publishes to teams in your active sport. Select the venue, format and duration, choose a Dubai date and use Find free times. Suggestions start on the half hour. You may also enter an exact future start. Times remain subject to availability.

Under Find an opponent, filter listings and expand a team's profile to review general availability and up to five recent verified competitive results. A captain or authorized member can request a game for their team and withdraw before selection. Choosing a requester closes the listing and sends one proposal for venue approval. The venue still schedules the match. Confirm places through the normal fixture workflow.

## Team holds and checkout

Open Schedule → Team reservation settings as a manager. Leave holds at zero to disable them or enter a duration in minutes. Choose the existing per-player test checkout or free team games. Save changes before sending a new invitation or publishing a search.

A direct invitation can hold a court immediately. A public search only holds a court when the host picks an opponent. Check the expiry in Challenges or Schedule. An expired hold releases the court and leaves the proposal pending a fresh availability check. No player is charged to hold a court.

After venue approval, open Teams and expand Lineups. Nominees confirm a free place or complete the existing test checkout. Both squads must fill before staff can confirm the fixture. Competitive games require an eligible scoring official.

## Phase 7 — From score to verified record

For a competitive individual game or a team challenge, check players in on both sides as the assigned official. After the scheduled end, record the sport-specific statistics and publish the result. Open Profile to see the pending result in match history. A separate manager or admin can open Matches → Ranking reviews and verify the score. The scorer cannot approve their own submission.

Open the verified game for its match report. Check Rankings for player evidence and Teams → Team rankings for eligible club results. A standalone game never changes league standings. In an appeal, review the status in the game details. Corrected scores require independent verification again.

## Phase 8 walkthrough

Request a time in Play. As venue manager, open Needs attention, review preferred times and publish an individual game for the same venue, sport and start. Return to the requesting identity and open Notifications, then View match. The player still chooses whether to book or join a waitlist.

For a team fixture, accept a challenge and use Review fixture requests in the manager queue. Schedule the fixture and nominate a teammate. The teammate can open View match from the nomination, review their place and confirm. The prompt clears after confirmation. Check the official's assignments after play and use a different authorized reviewer for competitive credit.

## Populated local demo

Stop the local server and run `npm run demo:populate` once, then `npm start`. This optional import is for the local sample database only. Back it up first. The import adds a version marker to prevent duplicates. It moves the existing three court schedules and their reservations to Sevens Club. The original manager and referee remain at Kick Sports.

| Venue | Facilities | Manager | Referee |
| --- | --- | --- | --- |
| Kick Sports | Football field, cricket field | manager@playra.test | staff@playra.test |
| Sevens Club | Two football fields, basketball court, badminton court, tennis court | sevens@playra.test | sevens.ref@playra.test |

Use the local demo password above. Sign in as football1@playra.test to try a captain with a pending nomination and a competitive record. Replace football with cricket, basketball, badminton or tennis to explore a different community. Numbers 1 through 50 identify separate fictional accounts per sport. Player 41 has applied for a place and player 42 has an invitation.

The schedules roll forward daily. Historical scores, seasons, notifications and team scenarios are snapshots dated relative to the import. They use fictional data and existing ranking rules. Venue hours, rates and city-level locations are demo assumptions.

The populated demo rotates partial, last-place and full rosters on automatically generated friendlies. Confirmed demo bookings use test payments. Waiting players do not occupy a place. Daily refresh leaves existing rosters and cancellations intact.

## Friendly and competitive matches

In the populated demo, sign in as player@playra.test. In Play, filter by match type. Green Friendly entries are participation only. Gold Competitive entries show an assigned referee, individual statistics and a camera when recording is scheduled. Open the match to read the labels. The recording flag does not capture video.

Open Alex's profile to compare bookings and waitlists across both match types. Football history includes two verified scores and one pending review. The sample replay is illustrative and is visible to confirmed participants. Scheduled examples expire naturally. The demo does not reinstate bookings a player cancels.

On an available day the expanded demo adds nine competitive games to 21 friendlies, subject to facility and referee availability. The import runs once, skips conflicting slots and keeps existing bookings.

## Shared desktop demo

With data/neon.dpapi configured, npm start uses the same Neon playra_shared schema as the hosted demo. The connection is protected by Windows for the current user and stays outside Git. The desktop server listens on loopback. Each browser signs in separately. The hosted and desktop clients use simulated checkout on this shared demo.

For offline testing use npm run start:offline with DATABASE_URL unset. Changes to the separate offline copy are not synchronized. The previous hosted data remains in the public schema. Published sample account passwords remain disabled in the shared database.
