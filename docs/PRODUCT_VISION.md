# From a first game to a sporting record

Planning proposal for mk99r/sports-platform-mvp at 86f5009. The existing configurable name stays in place. This is a product direction for approval, not a release announcement.

## Positioning

A player in Ras Al Khaimah should be able to arrive alone, find a suitable game at Kick Sports, and leave with a record they can trust. As they return, they can form a team, challenge another side and enter a season. The same venue fixture should power the booking, attendance record, final score and eligible sporting records without anyone retyping them.

**Every match should contribute to something.** A cancelled booking belongs in payment history. A played game without a confirmed result belongs in participation history. Only verified results earn performance credit. A friendly can matter to its players without affecting a league table.

## People and responsibilities

| Person | What they need | Authority boundary |
| --- | --- | --- |
| Individual player | Find one affordable place at the right time and level, see who is responsible, track progress | Controls their profile, bookings and invitations. Can dispute a result |
| Captain or team manager | Maintain a roster, propose fixtures and enter a competition | Acts for a specific team. Cannot reserve a pitch by accepting a challenge or certify a score |
| Venue manager | Turn availability into playable fixtures and reconcile attendance with payments | Operates only their assigned venue and approves the slot |
| Referee or venue staff | Check the correct players into the right sides and submit results on match day | Assigned fixtures only. Verification needs a separate capability |
| Platform administrator | Set rules, manage competitions and resolve exceptions | Elevated decisions require a reason and traceable history |

Team authority is independent of platform role. A player may captain one team, play for another and join an open game without representing either. A single account switching between venue employment and player mode is a later decision because profiles currently have one platform role.

## Product pillars

1. **Access.** Make the next suitable game easy to find. Explain price, availability, organizer and cancellation before asking for a commitment.
2. **Identity.** Let players describe their style. Show verified evidence separately from preferences, attendance and self-assessed ability.
3. **Belonging.** Give teams continuity across matches and seasons. Preserve historical lineups even when the roster changes.
4. **Fair competition.** Publish eligibility, scoring rules, date range, ties and a path for correction. Leave positions unassigned until there is enough evidence.
5. **Reliable operations.** A single slot has one schedule, one responsible organizer and one payment policy. Each confirmed booking consumes capacity once.

## Journeys and successful outcomes

### First visit

Choose football, an evening window and a level. Compare the total AED cost and travel location. Open a game, review the Dubai cutoff and confirm one spot. A receipt and the upcoming game appear together. If the last place goes, offer the waitlist without charging. A vacancy notice invites a fresh availability check. Cancellation must show its financial outcome even if the refund is pending.

### Match day and return

Staff check the player into a side. After play, an official submits the score and applicable statistics. The player sees a pending result. Once verified, the player can trace a win, goal or achievement to this fixture. A correction replaces the affected credit everywhere, with notice to participants. A no-show gains no performance credit.

### Form a team and compete

Create a sport-specific team, add an identity and invite registered players by exact public ID. Invitees can accept, decline or ignore. A captain proposes a challenge and the other accepts. Venue staff confirm availability, terms and the match. Both captains nominate eligible players. Each player confirms their own spot. A verified result updates both team histories. It affects a season only when attached to an eligible fixture.

### Run a season

An administrator creates a competition and season with published rules. Teams request entry. The administrator approves teams and pairs them in manual fixtures. Venue managers allocate slots. Players follow fixtures, standings and results. A drawn knockout fixture awaits a recorded tie-break decision. No winner is inferred.

## Game ownership proposed for the pilot

| Mode | Organizer and payment | Attendance and cancellation | Sporting effect |
| --- | --- | --- | --- |
| Open | Platform or venue publishes. Individual reserves at listed price | Official checks in. Player can leave before cutoff. Venue or admin cancels the fixture | Verified individual record only |
| Existing private hire | Venue records a group customer and manual total | Venue manages the slot and manual refund | Financial history only |
| Invited game | Later, venue or platform publishes a restricted game. Invited players pay individually | Invite is not a reservation. Same check-in and cancellation rules as open play | Individual credit when verified |
| Team fixture | Captains agree, venue schedules. Proposed pilot uses individual contributions with no separate hire invoice | Captains nominate, players confirm, officials check in. Venue resolves late changes and cancellation | Individual plus team record and eligible competition standings |

No public self-publishing, pooled funds, assumed profit split or automatic charges for waitlisted players. Confirm the team payment model before phase 3.

## Scope and measures

Launch with football in Ras Al Khaimah, AED and Asia/Dubai. Keep cricket, basketball and inactive badminton configurable. Do not publish rankings in another sport until its result and tie rules are approved. The first release increment is a coherent player experience over the working operations system. The competition pilot follows verified results and durable teams. Camera automation, complex ratings, subscriptions and social feeds are outside this plan.

Measure discovery-to-confirmation conversion, confirmed-to-checked-in rate, time from end to verification, corrected results as a share of verified results, return participation and accepted challenges that become played fixtures. Separate simulated activity and cancellations, establish baselines first and avoid collecting contact details in analytics.

See [screen design](REDESIGN_PLAN.md), [implementation and integrity](TECHNICAL_ROADMAP.md) and [scope and estimates](FEATURE_PRIORITY.md).
