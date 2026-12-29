# Mobile-first redesign

Proposed design direction for the existing React client. Preserve settings.brand, the text logo contract, current sign-in methods, currency and venue configuration. No permanent identity decision is required.

## The change in emphasis

Today main.jsx places a large illustrated hero above discovery, uses emoji for sports, repeats booking rows across histories and puts profile fields directly under statistics. App owns navigation, selection, every workspace and data fetching. style.css turns a shared sidebar into a horizontally scrolling bottom rail below 950px. Most content uses the same white surface and radius. Retain the working tasks and change how the player prioritizes them.

The first screen should answer either “Where am I playing next?” or “What can I join tonight?” Test the design with no games, one booking, a full game and a pending result before expanding the visual treatment.

## Proposed tokens and patterns

| Element | Direction |
| --- | --- |
| Surfaces | Player canvas #0E1218, raised surface #19212C, divider #344150. Use spacing, typography and dividers before adding another container |
| Text | Primary #F6F8FB, secondary #B5C0CE. Existing Inter Variable at 16px for body and controls, 14px for metadata, tabular numerals for scores and money |
| Display | Existing Barlow Condensed 700 at 36–52px for a short headline or score. Inter semibold at 20–26px for screen sections. Allow long names to wrap |
| Action | Existing lime #C6FF54 with dark ink for one primary action. Outline secondary controls. Use distinct focus rings on both surface themes |
| States | Text plus icon. Open shows remaining places, Full offers waitlist, Upcoming shows calendar time, Live uses a labeled dot, Pending shows a clock, Verified shows a check, Cancelled shows refund state. Never depend on color alone |
| Layout | 4px base, 16px mobile gutters, 24–32px between sections. Use 8–12px corners on grouped surfaces. Reserve pills for filters and short status labels |
| Media | Use permission-cleared local sports photography when available, with stable aspect ratios and readable scrims. When absent, lead with typography, time and pitch details. Remove the oversized illustrated ball from priority content |
| Motion | 140–200ms opacity and position transitions, no looping glow. Respect reduced motion. Use existing Lucide icons plus accessible vector sports marks |
| Operations | Keep a light, high-contrast work surface and dark navigation. Use the same spacing, control and status semantics. Clearly label workspace and active venue |

Validate token pairs under WCAG AA, including muted text, selected tabs and error states. Keep tap targets at least 44px. Use visible keyboard focus and headings in reading order.

## Navigation and layout

- **Player** uses Home, Play, Teams, Rankings and Profile. Home and Play both link directly to My matches. Profile contains history, payments and settings. The bell opens the inbox. Competitions live under Rankings with contextual links from Teams. Until a feature works, omit its tab and retain My matches. No inert placeholders.
- **Manager** keeps Overview, Schedule, Facilities, Matches, Staff and Finance. Add venue details and verification queue. **Referee** lands on Assignments with only permitted controls.
- **Admin** keeps existing operations plus Venues, Users and Settings. Group team moderation, competitions, rule versions and disputes under Competition operations. Separate audit search from editable settings.
- At 375px, five equal bottom targets fit within the viewport. Use safe-area padding and bottom scroll clearance. Show a single-column list, a sticky detail action above the navigation and a full-height review sheet on small devices. No sideways scrolling for essential controls. Collapse operations navigation into a labeled menu.
- At 768px, use two columns when comparisons benefit. At 1024px and above use a compact side rail, a bounded main column and an optional context panel for next match, booking terms or standings. Desktop operations get calendar grids and sortable reports. Mobile uses agenda rows and expandable record summaries.
- Give details, filters and profile subpages addressable navigation with browser history. Restore search, scroll and focus on return. Never include private invitation tokens or payment details in navigation history. Refresh sensitive views on return and clear role-specific caches on logout.

## Screen specifications

| Screen | First priority and interaction | Edge case or guardrail |
| --- | --- | --- |
| Sign-in and setup | Keep login, register and reset. Ask for display name, then optional sport, role and level. Offer photo separately | Isolate demo accounts and label test mode persistently. Explain hosted reset availability before submission |
| Home | Compact identity header and bell. Lead with next confirmed game, directions text and booking status. Otherwise show Find a game. Follow with up to three suitable games and one relevant result or team update | Waitlisted is separate from confirmed. Avoid claims of popularity or distance without supporting data |
| Play | Open games first, then invited games and team fixtures as enabled. Sport selector and date shortcuts above list. Filter sheet for venue, locality, Dubai start window, format and skill. Apply with match count, clear all | Keep the filter state when returning. Show the excluded time window and a clear reset if empty |
| Game row | Day and start time, format and level, venue, remaining capacity, duration and AED per person. Display text state before decorative media | Show a lock on restricted games and no identifying roster to unauthorized viewers |
| Detail | Organizer, venue, facility, start/end, minimum, confirmed count, deadline, cost, cancellation terms and permitted lineup. One state-specific action | Distinguish registration closed, venue review, sold out and cancelled. Prevent joining in-progress or completed matches |
| Review and receipt | Show total, payer, refund rules and test label before confirmation. Success links to booking and schedule | Disable resubmit while pending. Reconcile an unknown outcome before retry. On changed price or capacity, explain and request a new decision |
| My matches and inbox | Upcoming, waiting, history and cancelled. Each booking opens its receipt, match and relevant notices | Show manual refund pending separately. A notification links to the current state even after a slot is filled |
| Profile | Photo, display name, public player code, preferred sport, position and self-assessed level. Then verified record by sport, outcomes, recent fixtures, teams, earned milestones and eligible rank | Label historical unverified results. No blank rank treated as zero. Keep email, phone, payment history and edits private |
| Teams | My teams, incoming invitations and create action. Choose name, sport and optional crest. Team page shows record, next fixture, roster, history and challenges | Nonmembers see only approved public fields. Role menu explains authority. Transfer ownership before the last owner leaves |
| Challenge | Select eligible opponent, date window, venue preference and proposed terms. Review both parties, then show accepted and awaiting venue confirmation separately | Display conflict, decline and expiry. Never imply a pitch was reserved by acceptance |
| Rankings | Individual or team, sport, season or rolling window, published rules and eligibility. Highlight own row and link to counted results | Explain missing games and ties. Use a compact list on mobile with expandable breakdowns |
| Competitions | Season overview, entry status, fixtures, result details and standings. League table or knockout rounds. Captain entry requests have explicit confirmation | Pending scores cannot advance a team. Empty rounds show scheduling status |
| Venue overview and schedule | Prioritize today's check-ins, short rosters, slot conflicts and unverified scores. Retain day/week, facility filters, blocks, manual hires and drafts | Always expose selected date and venue. Preserve the existing return to the saved date |
| Venue match day | Side-by-side rosters on desktop, team switch on mobile. Assign official, check in, submit result and separately review evidence | Show actor, time, conflicts and approval scope. Require correction reason. Never imply a payment is verified by attendance |
| Facilities, staff and finance | Retain hours, activity, staff permissions, revenue by facility/date, fees, test/manual method and CSV export | Separate refunds from receipts and gross from profit. Keep manual reference confirmation |
| Administration | Retain user search, suspension, roles, venue assignments, sports and brand. Add approval queues, fixtures, rules preview, disputes and read-only event history | Show scope and effect before sensitive actions. Require reason for overrides. Hide contact data outside authorized records |

## Implementation boundaries

1. Extract AppShell, PlayerShell and OperationsShell from main.jsx. Keep one application root and a single session owner. Move navigation state into a small route adapter. Preserve existing action names while migrating one view at a time.
2. Reuse Field, Toggle, Form, Empty, Metrics and Logo after adding consistent labels, validation and focus behavior. Split Card into GameSummary, AvailabilityLabel and Price. Share BookingReceipt, ResultStatus, TeamBadge, EvidenceLink and ConfirmAction across feature modules.
3. Move views under src/features for play, profile, teams, rankings, competitions, venue and admin. Keep shared controls in src/ui, transport in src/api, and Dubai formatting and display selectors in src/domain. Derive buttons from server permissions and state. Never decide authorization in a component.
4. Extract CSS variables into semantic theme files, use logical spacing and localized date, number and message helpers. Test long English names, 200% zoom, RTL mirroring and directional icons before adding Arabic content.
5. Add small skeletons with aria-busy, inline retry that preserves input, accessible status announcements and focus restoration for sheets. Put validation next to fields. Keep sensitive receipts visible until dismissed. Handle expired sessions with a safe return path.

## Design acceptance

Compare screenshots for sign-in, home, filtered Play, review, profile and venue agenda at 375, 390, 768 and 1440px. Add 320px and zoom checks for narrow content. Test keyboard-only completion, screen reader announcements, reduced motion, image failure, slow requests and lost connectivity during booking. Extend the existing home-only axe scan to each critical state. Check that the bottom bar never obscures the last field, error or action. Update Playwright locators by accessible role and retain behavior assertions when labels change.
