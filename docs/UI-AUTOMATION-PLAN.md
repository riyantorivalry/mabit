# UI Automation Development Plan — Jejak Sahabat

## Purpose and current position

Add **Playwright with TypeScript** to automate the Jejak Sahabat UI while retaining the existing Vitest and database tests.

This plan is based on a review of application routes, feature components, existing tests, and the CI workflow. The project already has substantial component and backend coverage, but `local:e2e` exercises backend operations rather than browser interactions. The main gap is proving that users can complete workflows through the rendered application.

The scope covers participant journeys, staff administration, five missions, quizzes, friends, photos, memories, projector, and event closure.

**Coverage means every implemented feature, permission boundary, and meaningful state transition has an explicit test or documented manual check.** Testing every possible combination is impractical. Use exhaustive checks for critical business rules and selected combinations for presentation differences.

Repository references:

- [Application routes](../src/App.tsx)
- [Staff dashboard and menus](../src/features/staff/StaffDashboard.tsx)
- [Existing scripts and dependencies](../package.json)
- [Existing CI workflow](../.github/workflows/vps.yml)

## 1. Define the coverage inventory and priorities

Create a scenario register before implementing tests. Each scenario should contain:

| Field             | Purpose                                                     |
| ----------------- | ----------------------------------------------------------- |
| Scenario ID       | Stable reference, such as `REG-001`                         |
| Feature and route | Screen or workflow under test                               |
| Role              | Visitor, participant, operator, admin, reviewer, or display |
| Preconditions     | Event, participant, team, and session state                 |
| Steps             | Actions through the UI                                      |
| Expected result   | Visible outcome and any persisted effect                    |
| Priority          | P0, P1, or P2                                               |
| Test layer        | Component, browser integration, end-to-end, or manual       |
| Automation status | Planned, implemented, passing, blocked                      |
| Evidence          | CI result, trace, screenshot, or manual record              |

Assign priorities consistently:

- **P0:** Registration, recovery, check-in, access restrictions, mission submission, scoring, quiz deadlines, event closure, and publication.
- **P1:** Administrative workflows, revisions, concurrency, uploads, downloads, notifications, and failure recovery.
- **P2:** Extended visual coverage, unusual presentation combinations, and secondary convenience actions.

## 2. Build the automation foundation

Use three complementary layers:

| Layer                     | What it proves                                                             | Backend                           |
| ------------------------- | -------------------------------------------------------------------------- | --------------------------------- |
| Existing component tests  | Validation, rendering, keyboard behavior, local interactions               | Mocked dependencies               |
| Browser integration tests | Complete screens, navigation, loading/error states, responsive behavior    | Controlled API responses          |
| Browser end-to-end tests  | Real workflows, authorization, persistence, and interactions between users | Local Supabase and Edge Functions |

Keep real backend end-to-end tests focused on business workflows. Use controlled browser responses for hard-to-trigger conditions such as a failed request or expired permission.

Playwright supports isolated fixtures, browser automation, and asynchronous assertions, which fit this approach. See its [fixture documentation](https://playwright.dev/docs/test-fixtures) and [assertion documentation](https://playwright.dev/docs/test-assertions).

Proposed structure:

```text
tests/ui/
  fixtures/
    actors.ts
    events.ts
    participants.ts
    teams.ts
  pages/
    registration.page.ts
    ticket.page.ts
    staff.page.ts
    missions.page.ts
    quiz.page.ts
    projector.page.ts
  specs/
    registration/
    recovery/
    attendance/
    administration/
    missions/
    quizzes/
    friends/
    memories/
    finale/
    notifications/
    accessibility/
    visual/
  support/
    seed.ts
    cleanup.ts
    assertions.ts
  assets/
    photos/
    qr/
playwright.config.ts
```

Keep page objects small: navigation and reusable interactions belong there; business assertions should remain visible in tests.

## 3. Create deterministic environments and test data

Provision a disposable local Supabase environment with migrations, seed data, and the required Edge Functions. Run browser tests against a production frontend build as part of CI.

Build reusable fixtures for:

| Dimension    | Required states                                                          |
| ------------ | ------------------------------------------------------------------------ |
| Events       | Registration open/closed, full, live, finished, archived, expired        |
| Participants | Registered, checked in, inactive, reactivated, recovered, late arrival   |
| Teams        | Unassigned, partial, full, operator assigned, operator changed           |
| Missions     | Locked, open, started, submitted, revision requested, approved, ended    |
| Quizzes      | Available, blocked, active question, expired question, completed, closed |
| Finale       | Not started, puzzle active, ready, published                             |
| Invitations  | Pending, accepted, expired, revoked                                      |

Each test or worker should own its event and synthetic participants. Avoid shared mutable data.

Use backend helpers to prepare prerequisites quickly, but perform the action being tested through the UI. For example, a scoring test may seed a submitted mission; it must approve that mission through the reviewer screen.

Keep privileged setup credentials in the test runner. Cleanup should remove only records owned by that test run.

## 4. Implement the feature scenario catalogue

The following is the initial scope. Each row expands into individual positive, negative, boundary, and recovery cases.

| Area                                       | Scenarios to automate                                                                                                                                                                                                                                                                                                                                                                                                                                             | Priority |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| **Home and routing**                       | Selected home event; no qualifying event; lookup failure and retry; preserved query/hash during redirect; direct event links; unknown routes; browser refresh; back/forward navigation; lazy-load failure recovery                                                                                                                                                                                                                                                | P0–P1    |
| **Invitation and registration**            | Invitation shown before form; valid registration; required fields; minimum/maximum text lengths; whitespace; invalid phone; phone normalization; branch selection and “Lainnya”; studying/working combinations; removal of unused conditional values; required privacy consent; optional photo consent; review/edit/confirm; duplicate phone; full capacity; closed registration; double submit; timeout and retry; unconfigured preview mode                     | P0       |
| **Tickets and recovery**                   | Correct owner/event ticket; QR and participant code; ticket download; recovery in another browser; invalid code; legacy code; ticket reissue; invalidation of previous credentials; old browser losing access after transfer; post-event recovery; access lifetime boundaries                                                                                                                                                                                     | P0       |
| **Participant navigation and gates**       | Activities unavailable before check-in; recheck unlocks access; failed lookup stays blocked; correct active link; no team state; inactive participant restrictions; allowed keepsake access; current activity guidance                                                                                                                                                                                                                                            | P0       |
| **Staff login and invitations**            | Email and phone login; invalid credentials; pending state; expired session; logout; participant/staff/display session separation; invitation issue, renew, revoke, expire, accept, and reuse; new/existing accounts; password validation; correct destination for each role; WhatsApp link construction                                                                                                                                                           | P0–P1    |
| **Event administration and agenda**        | Event creation/editing; date validation; WIB entry and UTC persistence; different browser timezones; home event selection; registration links; switching events; registration status; event finish/archive; deletion confirmation using exact slug; deletion cancellation; agenda editing; CSV import, correction, and save; public versus staff-only schedule information                                                                                        | P0–P1    |
| **Roster and check-in**                    | Search; attendance/team filters; pagination with more than 20 records; participant details; selection/bulk actions; deactivate/reactivate confirmations; manual code lookup; QR lookup; explicit attendance confirmation; cancellation; repeated check-in; invalid/foreign-event code; confirmation failure; camera start/stop and permission fallback                                                                                                            | P0       |
| **Team management**                        | Initialize templates; add labelled team; manual placement; remove/move member; automatic allocation; full-team handling; late arrival assignment; stale roster conflict; operator assignment/change; updated team membership visible to participants                                                                                                                                                                                                              | P0–P1    |
| **Mission sessions and participant forms** | Preparation and launch; correct mission order; global session progression and team approval requirements; operator versus ordinary member; all five mission forms; required fields; start/submit/revise; exclusive care-task claim; claim conflict; attempt limits and assisted completion; session end without automatic points; deadline rejection; extend/reopen; self-guided content                                                                          | P0       |
| **Review, scoring, and Lentera**           | Assigned reviewer access; oldest pending submission first; earlier-session submissions; observation confirmation; fixed and rubric scores; valid zero score; rubric bounds; revision note; stale review; double approval; score correction with reason; ledger delta; participant and projector totals; quiz scores kept separate                                                                                                                                 | P0       |
| **Personal trivia**                        | Theme selection; initial question; required answer selection; first option handled correctly; timer; timeout; explicit “Lanjut”; refresh/recovery preserving order and deadline; pending answer lock; retry without duplicate points; mission-based availability; hidden feedback before announcement; final ranking; read-only explanations afterward; question administration and scored-content locks                                                          | P0       |
| **Required quizzes**                       | Teacher selects exact questions or random theme selection; configure/open/close quiz; participant notice; persisted question progress; timer; next-question action; completion and score; no early answer-key exposure; close confirmation/cancellation; participant attempts during closure                                                                                                                                                                      | P0–P1    |
| **Friends challenge**                      | Valid consenting acquaintance; invalid code/name; missing consent; self-entry rejection; duplicate acquaintance; private notes; count changes; leaderboard visibility; activity availability; profile photo access within allowed scope                                                                                                                                                                                                                           | P1       |
| **Photos and memory book**                 | File/gallery and camera paths; selfie/rear camera preference; preview/retake/cancel; supported formats; size limits; corrupt image; compression; photo replacement and deletion; photo-count limits; group/staff targeting; upload failure/retry; book publication prerequisites; missing photo/rank/team states; private content isolation; Story creation/download/share fallback; print layout                                                                 | P1       |
| **Projector, puzzle, and capsule**         | Display login and permitted data; progress and quiz views; automatic/manual switching; fullscreen; maximum expected groups; quiet mode; stale-data hiding after access/network failure; fragment eligibility; repeated claim; fallback reason; reorder/save/confirm; incorrect/duplicate/foreign fragments; target changes; explicit capsule opening; override reason; late card issuance; optional survey; PNG download; immutable published card; access expiry | P0–P1    |
| **Feedback and push**                      | Suggestion-only feedback; save/edit/failure; admin read state and version conflicts; permission states; unsupported browser; subscribe/unsubscribe; stale subscription; eligible notifications; suppressed rankings; delivery-time eligibility check; notification destination                                                                                                                                                                                    | P1       |

For external integrations, test the application boundary. For example, verify the WhatsApp destination and message without sending a message.

## 5. Apply a shared state checklist to every screen

Every applicable screen should cover:

- Initial loading, empty state, populated state, and server error.
- Slow response, disconnected network, reconnection, and retry.
- Mutation in progress, disabled controls, and duplicate clicks.
- Refresh, direct URL entry, and back navigation.
- Session expiry and permission removal while the screen is open.
- Long names, Unicode, multiline content, and boundary input values.
- Dialog opening, cancellation, focus handling, and submission.
- Correct state after returning from a background tab.

Draft behavior deserves explicit coverage. Current mission code uses scoped `sessionStorage` drafts, while older README text describes memory-only drafts. Tests should follow the current implementation and verify restoration, expiry, cleanup, and separation by event, identity, and assignment.

## 6. Add independent browser contexts for concurrent workflows

These cases need multiple users operating against the real backend:

| Scenario                                                  | Expected result                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Two participants compete for the final registration place | Capacity remains respected; the unsuccessful participant receives a clear result |
| Two staff members check in the same participant           | One attendance record; both screens converge correctly                           |
| Two operators claim the same care task                    | One winner; the other can choose another task                                    |
| Two reviewers approve the same submission                 | One completion and one scoring effect                                            |
| Admin changes a submission during review                  | Stale review is rejected; reviewer can reload                                    |
| Connection drops after the server saves                   | Retry produces one effect                                                        |
| Participant recovers access in another browser            | New binding works; previous binding loses access                                 |
| Admin ends an event during a quiz or mission              | Active UI stops accepting work according to event rules                          |
| Admin changes group/operator assignment                   | Old authority disappears and new authority becomes usable                        |
| Admin enables quiet mode                                  | Participant and projector views update without leaking hidden information        |

Use synchronization barriers so requests actually overlap. Sequential calls alone do not prove concurrency behavior.

For timers, distinguish browser time from server time. Seed short server deadlines for integrated tests; use a controlled browser clock for display behavior. Verify refresh and device clock changes cannot extend server-controlled limits.

## 7. Cover accessibility, layouts, and device-dependent behavior

Use this initial execution matrix:

| Configuration                         | Coverage                                                      |
| ------------------------------------- | ------------------------------------------------------------- |
| Desktop Chromium                      | Complete functional suite                                     |
| Mobile Chromium viewport              | Critical participant journeys and responsive layouts          |
| Desktop Firefox and WebKit            | Critical workflows, then expand based on failures             |
| Mobile WebKit viewport                | Participant navigation, forms, quizzes, memories              |
| Projector 1366×768 and 1920×1080      | Progress, rankings, quiet mode, puzzle                        |
| Real Android Chrome and iPhone Safari | Camera, permissions, sharing, downloads, push, print behavior |

Viewport emulation does not prove real mobile hardware behavior.

Add automated accessibility scans, plus keyboard tests for forms, menus, tabs, dialogs, focus restoration, error messages, and locked controls. Automated scans should be supplemented by manual assistive-technology checks; see [Playwright’s accessibility guidance](https://playwright.dev/docs/accessibility-testing).

Visual baselines should cover important states rather than every test. Freeze dynamic timestamps and animations when taking comparisons.

For exports, verify actual output where possible:

- PNG downloads have the expected format and dimensions.
- Ticket QR contains the intended ticket payload.
- Story images exclude phone numbers, ticket credentials, and private friend notes.
- Memory print styles include content/photos and omit controls.
- Native print dialogs, share sheets, camera quality, and push delivery receive real-device checks.

## 8. Make the suite reliable and diagnosable

Establish these implementation rules:

- Prefer accessible roles and labels for selectors.
- Add stable test IDs only where semantic selectors are insufficient.
- Wait for visible outcomes or specific responses; avoid fixed sleeps.
- Give polling tests bounded timeouts based on the feature’s refresh interval.
- Never make one test depend on another test’s execution.
- Assert persisted effects for high-risk mutations, alongside UI feedback.
- Record traces and screenshots on failure.
- Treat a retry-pass as a flaky result requiring investigation.

Failure reports should include the scenario ID, browser, fixture state, expected result, and evidence. Use synthetic data and protect artifacts that contain session credentials or invitation links.

## 9. Integrate execution into CI and release checks

Extend the existing [GitHub Actions workflow](../.github/workflows/vps.yml) with browser test jobs.

| Trigger                | Suite                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------ |
| Pull request           | Existing checks, frontend build, Chromium P0 smoke, selected mobile checks           |
| Merge/nightly          | Complete browser regression, real-backend workflows, concurrent cases, accessibility |
| Scheduled extended run | Firefox/WebKit coverage and visual comparisons                                       |
| Release candidate      | P0 suite across supported browsers and real-device checklist                         |
| Post-deployment        | Small non-destructive smoke suite against the deployed application                   |

Proposed initial runtime budgets are **under 10 minutes for PR smoke** and **under 30 minutes for nightly regression**, subject to measurement after the foundation is implemented.

Upload HTML/JUnit reports and failure artifacts. Playwright documents this workflow in its [CI guide](https://playwright.dev/docs/ci-intro).

## 10. Deliver incrementally over approximately 6–8 weeks

This is a planning estimate for one experienced automation engineer with application-developer support.

| Phase                            | Estimate | Deliverable and completion criterion                                                    |
| -------------------------------- | -------- | --------------------------------------------------------------------------------------- |
| Inventory and requirements       | 3–4 days | Routes, actions, roles, states, and known requirement conflicts recorded                |
| Framework and fixtures           | 4–5 days | Repeatable environment, isolated actors/data, reporting, first CI job                   |
| Critical participant/staff flows | 5–6 days | Registration, recovery, check-in, roster, teams, and permission smoke coverage          |
| Missions and quizzes             | 6–8 days | Five missions, review/scoring, deadlines, retries, and concurrent cases                 |
| Remaining features               | 5–7 days | Events, invitations, friends, photos, memories, finale, projector, feedback, push       |
| Cross-browser and stabilization  | 4–6 days | Accessibility, visual baselines, device checklist, stable CI, maintenance documentation |

The first milestone should be a small working suite covering **registration → check-in → team assignment → mission submission → approval**, using separate participant and staff browsers. That validates the framework before expanding the catalogue.

## 11. Completion criteria

- Every implemented route and actionable staff tab appears in the scenario register.
- Every P0 scenario is automated and passing.
- Every relevant permission boundary has an allowed and denied case.
- Every critical mutation covers success, failure, and duplicate/retry behavior.
- Deadline, quiet-mode, event-closure, and publication transitions are covered.
- Five consecutive CI runs complete without unexplained intermittent failures.
- Remaining manual/device checks have named owners and recorded results.
- Each future UI feature includes an update to the scenario register and appropriate tests.

## Plan status

Implementation is in progress. The framework, representative browser scenarios, and real-backend critical workflows are implemented. The catalogue now contains 148 scenarios, including a separately runnable, paced multi-participant journey with three participants, timed quizzes, perkenalan rankings and scheduled event closure. The mobile roster coordinate investigation has a confirmed CSS root cause and a regression-tested fix; team/operator coverage includes roster conflicts, allocation and delayed submissions after operator replacement. See [execution instructions](UI-AUTOMATION.md), the [scenario catalogue](UI-AUTOMATION-CATALOG.md), and the [coverage and remaining work](UI-AUTOMATION-COVERAGE.md). Full completion still requires the outstanding browser cases and release evidence listed there.
