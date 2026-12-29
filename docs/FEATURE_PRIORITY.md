# Scope, sequencing and effort

This plan separates the existing working demonstration from a player-first pilot and a later competition release. Phase numbers indicate dependencies. A control required for safe use belongs with the feature it protects, even if the full operations workspace arrives later.

## Must keep throughout

Preserve registration, session permissions, role-specific access, player booking and cancellation, waitlists, simulated payment disclosure, manual receipts and refunds, scheduling, operating hours, staff assignment, check-in, result history, notifications, sample replay, finance exports and administrative controls. Existing records must survive upgrades. A change to scoring must preserve old results while distinguishing their provenance.

## Must have for the player pilot

- A mobile shell, clear Home and Play, return path to My matches, usable filters, explicit organizer and financial terms, accurate capacity and reliable receipt recovery.
- Sporting profile with preferences, public code, self-reported labels, verified football record, participation history and dispute access. No unsupported ranking claims.
- A complete staff path from publishing through check-in, submission and verification, plus a basic audited correction path. A venue can continue managing private hires without creating player records.
- Data-preserving upgrades, role and tenant tests, accessible critical flows and clear demo boundaries. Before onboarding real users, complete the relevant security and operational gates in the [technical roadmap](TECHNICAL_ROADMAP.md).

## Must have for the connected competition pilot

- Multiple team memberships, one accountable owner, targeted invitations, roster roles and transfers, team history, basic challenges and venue-confirmed fixtures.
- Verified player and team outcomes, transparent eligibility, a first evidence-backed milestone and rule versioning. Standings must survive corrections.
- Manual competition setup, registration decisions, a football league and a basic knockout draw with controlled advancement. Deliver a league first, then knockout support once the correction path is proven.
- Venue and admin queues, dispute review, rule preview, audit search and scoped reconciliation. No public standings until officials can correct an error safely.

## Can follow the pilot

Venue-organized invited games beyond existing group hires, richer team branding, deeper player comparisons, fixture reminders through external providers, richer location search, multiple staff venues per account, more detailed sport-specific achievements, season archives and localization. Add cricket, basketball and badminton scoring only after defining their own metrics, outcomes and tie handling.

## Future capabilities

Permissioned public game creation by players, shared payment collection, automatic fixture generation, complex rating models, video analysis, camera providers, subscriptions and sponsorship features. Each needs separate product evidence and a security or commercial review. The demo clip and subscriptions table do not imply live services.

## Effort and dependencies

Planning ranges are person-weeks of combined engineering, design and QA effort for an experienced small team familiar with the stack. They include feature-level tests and review. They exclude provider procurement, live payment integration, a full security assessment, translation and external approvals. They are not elapsed-time promises. Re-estimate after the first vertical slice and the first populated-database upgrade.

| Phase | Relative effort | Work and main driver | Depends on | Exit evidence |
| --- | --- | --- | --- | --- |
| 1. Foundation | Medium, 2–4 person-weeks | Preserve baseline, extract shells from the 1,593-line client, define visual tokens, controls and player navigation, split deployment imports | Current repo and approval of direction | One player path works on mobile and desktop, same API and data, all existing workspaces remain usable, build and test image include new modules |
| 2. Player and trust | High, 5–8 person-weeks | Scoped queries, Play, details, recovery, identity, migration runner, result revisions, verification and basic correction. Highest risk is historical data | Phase 1, venue verification policy, representative test copy | One open game booked, played, verified, disputed and corrected. History, receipt and profile agree before and after restart |
| 3. Teams | High, 4–7 person-weeks | Membership authority, invitations, challenges, scheduling, roster snapshots and team records | Stable identity, verified results, pilot payment and roster rules | Two teams play through one venue slot. Duplicate acceptance and ineligible lineups fail. Later transfers leave results intact |
| 4. Rankings and competitions | Very high, 6–10 person-weeks | Versioned calculations, eligibility and achievement evidence, season registration, manual fixtures, league tables, knockout outcomes and correction propagation | Phase 3, approved rules, independent test fixtures | Known season reproduces expected table, ties, awards and advancement. Corrected scores recompute without duplicate credit |
| 5. Operational integration | High, 3–6 person-weeks | Consolidate venue and admin tools, finance filters, scoped audit, moderation, performance and release rehearsals | Features from each prior phase and a staging PostgreSQL instance | Complete cross-role rehearsal on hosted staging, concurrency and restore checks, no unexplained financial or ranking differences |

The largest uncertainty is how much legacy data can be verified and whether a second official is available. If staffing is limited, use admin review for ranked fixtures and keep results pending until review. Avoid weakening the verification rule just to remove a queue.

## Decisions needed before dependent work

| Decision | Proposed starting point | Consequence |
| --- | --- | --- |
| First release boundary | Complete phases 1 and 2 for a supervised player pilot | Defer competition navigation until functional |
| Historical results | Show legacy history without ranking credit until reviewed | Initial rankings may be empty |
| Team authority | One owner, delegated captains and multiple ordinary memberships | Requires explicit transfer and lineup lock rules |
| Team financial model | Each participant confirms a priced place. Existing group hire remains separate | No double billing. Define short-roster cancellation before phase 3 |
| Ranking policy | Football points per game after five verified games, 90-day window, separate team and individual boards | Pilot proposal only. Publish rules and review small sample bias before activation |
| Visibility | Minimal public identity, consent-based roster visibility, no contact directory | Invite by exact player code and rate-limit lookups |

## Recommended first implementation slice

After approval, record the current player and venue journeys, then extract the shared session and navigation without changing the database. Introduce the dark player theme and mobile bottom bar. Move Home → Play → game detail → existing review → receipt → My matches into smaller components. Keep role-specific workspaces and the old transport working. Verify cancel, refund, logout, manager schedule, staff check-in and admin access at the same time.

Demonstrate at 375px and desktop with a real local booking and its receipt. Use a reversible feature flag until the new path passes the existing suite plus layout, focus and stale-capacity checks. This first slice needs no production credentials or new dependencies. Start schema work only after the interaction and regression baseline is stable.

See [product journeys](PRODUCT_VISION.md), [screen specifications](REDESIGN_PLAN.md) and [feature-to-code matrix](TECHNICAL_ROADMAP.md).
