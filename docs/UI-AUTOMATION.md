# Running UI automation

The suite uses real application routes and a production frontend build. Browser integration tests control Supabase responses; local end-to-end tests use actual Supabase transactions and assert persisted effects.

- [Multi-participant full journey](UI-AUTOMATION-JOURNEY.md): three participants, quiz and perkenalan rankings, admin and display, through scheduled finish with adjustable playback speed.
- [Verification results](UI-AUTOMATION-VERIFICATION.md): executed checks and their limits.
- [Bug report](UI-AUTOMATION-BUGS.md): confirmed defects, fixes and unresolved investigations.
- [Scenario catalogue](UI-AUTOMATION-CATALOG.md): generated test inventory with source links.
- [Coverage and remaining work](UI-AUTOMATION-COVERAGE.md): mapping to all 16 plan areas.
- [Release and device checklist](UI-AUTOMATION-RELEASE-CHECKLIST.md): named-owner and hardware checks.
- [Development plan](UI-AUTOMATION-PLAN.md): original scope and completion gates.

## Install and run

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run check:ui
npm.cmd run check:ui:format
npm.cmd run test:ui
```

The default suite runs desktop Chromium and an emulated Pixel 7. It covers registration, navigation, all staff tabs, five mission forms, reviews, quizzes, friends, photos, memories, projector, capsule, feedback, accessibility and layout behavior. See the catalogue for exact assertions; route coverage alone does not prove every action or permission.

The test server owns port 5174, builds with explicit test backend values, and refuses to reuse an existing server. It replaces generated dist output; run the normal production build before deploying.

## Real local backend

Start Docker Desktop and the existing services without resetting data:

```powershell
npm.cmd run local:start
# In another terminal:
npm.cmd run test:ui:local
```

The fixture reads local connection values from the Supabase CLI and rejects non-loopback hosts. Every test owns its event, participant accounts, admin and facilitator reviewer. Prerequisite setup uses application RPCs and Edge Functions; the action under test uses the UI.

| Scenario   | Real browser journey and assertions                                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FLOW-001   | Register, download ticket, gate activities, recover in another context, invalidate old binding, preview/confirm check-in, verify persisted attendance and repeated check-in                                                    |
| FLOW-002   | Initialize groups, manually assign attendee, select operator/reviewer, launch mission, submit answer, approve as assigned facilitator, assert one completion/review/30-point ledger entry and updated participant/admin totals |
| FLOW-003   | Complete all five mission forms with real approvals and rubrics, claim care task, verify one score entry per mission and total 190, finish sessions without extra points, publish puzzle/capsule and verify card issuance      |
| CON-001    | Hold two browser review requests at a barrier, release together, assert one successful approval and one ledger effect                                                                                                          |
| FLOW-006   | Replace an operator through the UI after a late arrival, reject a delayed submission from the former operator, and verify one submission/review/30-point ledger effect from the replacement                                    |
| FLOW-005   | Close/reopen a session, restore draft, lose real save responses after submission and approval, reload and verify exactly one submission, review and 30-point ledger entry                                                      |
| FLOW-004   | Request revision, restore and resubmit answers, approve, correct 30 to 20, verify both submission/review histories and ledger deltas +30 and -10                                                                               |
| AUTH-local | Deny roster access to a facilitator and an authenticated account not assigned to the event                                                                                                                                     |
| CON-002    | Hold two browser registrations for the last event place, release together, assert one successful registration and one persisted participant                                                                                    |
| QUIZLOCAL-001 | Create/edit/publish/hide a bank question, verify participant visibility, restore randomized question/option order and the original deadline after reload, and verify canonical stored answer/scoring without Lentera effects |
| QUIZLOCAL-002 | Prepare exact and random required quizzes as teacher, hide drafts from participants, open/close sessions, reject an answer held until after closure, and retain exactly one scored answer separately from personal quiz/Lentera |
| MEMLOCAL-001 | Replace a portrait, enforce the four-activity-photo quota, delete and retry a preserved upload, verify private-photo isolation between two participant sessions, and share only the recorded friend's profile while keeping notes one-way/private |

FLOW-002 now uses the selected device for participant, team-management and reviewer actors. The mobile roster tap investigation found that an absolutely positioned hidden heading escaped the table scroller. Positioning the scroller fixed the viewport expansion; ROSTER regressions check normal mobile taps after restored sessions and password login. Physical-device checks remain on the release checklist.

The registration/check-in Edge Functions must allow http://127.0.0.1:5174. Existing local setup supplies that origin when initially creating ALLOWED_ORIGINS; customized values must include it.

Teardown deletes only owned event records through the application deletion RPC, then owned auth users. Cleanup failures fail the test. Process termination can leave synthetic events whose slugs start with ui-. Local gateway rate limits apply, so avoid repeatedly hammering a shared local environment.

## Additional browser engines

```powershell
npx.cmd playwright install chromium firefox webkit
$env:UI_CROSS_BROWSER='1'
npm.cmd run test:ui
Remove-Item Env:UI_CROSS_BROWSER
```

Extended projects include desktop Firefox, desktop WebKit and emulated iPhone WebKit. Emulation does not establish physical camera, native share/print or push behavior.

## Targeted execution and reports

```powershell
npm.cmd run test:ui -- --project=chromium --grep REV-
npm.cmd run test:ui -- --headed
npm.cmd run test:ui:local -- --project=chromium --grep FLOW-003
npm.cmd run ui:catalog
npx.cmd playwright show-report
```

Catalogue discovery does not require Docker. Reports are written to playwright-report/ and test-results/ and overwritten by subsequent runs. Both are ignored by Git. Failure traces can contain synthetic session/recovery credentials; CI artifacts have a seven-day retention period.

To watch a journey step by step, start the local services in one terminal, then run this in another:

```powershell
npm.cmd run test:ui:local -- --project=chromium --workers=1 --debug --grep FLOW-005
```

The browser and Playwright Inspector open together. Use Step over for one action at a time or Resume to continue. For the mocked suite, use `npm.cmd run test:ui -- --project=chromium --workers=1 --ui` to select tests and inspect their actions. Use `--headed` without `--debug` to watch a normal uninterrupted run.

## CI and deployment

- ui.yml runs browser smoke/type/format checks on pull requests and pushes.
- ui-regression.yml runs nightly or manually across five browser projects and runs local Supabase workflows in a separate job.
- The existing VPS workflow requires browser smoke on manual deployment before building/uploading the production artifact.
- A read-only deployment smoke command is available through playwright.deployed.config.ts. Set UI_DEPLOYED_URL to an authorized HTTPS target and UI_DEPLOYED_SLUG to the event slug before running npm run test:ui:deployed. No deployment target is assumed or modified.

Workflow files are implemented locally; five successful hosted CI runs still need to be observed.

## Test maintenance

Use accessible roles and labels. For select controls, prefer their combobox role when option text contributes to the accessible label. Wait for visible outcomes or the specific mutation response, never fixed sleeps. Reload a roster before reviewing a mutation form when switching tabs would otherwise expose an older cached version.

Mock scenes fail on unexpected API calls. Their request assertions establish browser behavior; only real-backend tests establish persistence and transaction outcomes. Preserve that distinction when adding tests or reporting coverage.

Axe scans found low-contrast shared labels, muted text, notice text and the locked-capsule text. Those foreground colors were darkened and the accessibility checks remain enabled. The mobile backend journey also exposed a finale control timing race; controls now stay disabled until the refreshed reviewed snapshot is ready, with a held-response regression test.

The mission controls also stay disabled through their post-save snapshot refresh. GAME-001 checks the held-refresh interval and next command version; GAME-002 checks failed-save retry with the original request identity. FLOW-005 verifies real-backend session reopening and lost-response recovery. See the bug report for reproduction details.

The plan is not fully complete. Outstanding browser permutations, approved visual baselines, hosted interoperability, real-device checks and five clean CI runs are recorded in the coverage map and release checklist.
