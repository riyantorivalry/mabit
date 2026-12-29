# UI automation verification - 29 December 2026

## 29 December: three independent teams

JOURNEY-001 now assigns Sahabat UI to Salman Al-Farisi, Sahabat UI 2 to Abu Bakar Ash-Shiddiq, and Sahabat UI 3 to Umar bin Khattab. Each participant is their team's sole member and operator. Each team completes all five missions independently. Assertions require 190 Lentera per team, 570 shared points, 15 ledger entries, a 399-point target and three separately issued finale fragments. The projector's individual team scores and completed-mission indicators are checked after every completion. Quiz and perkenalan rankings remain personal and separate from mission points.

**Final headless run passed: 1 passed in 14.4 minutes (13.9 minutes inside the test).** It completed registration, ticket downloads, check-in, three-team roster/operator setup, all five missions for all teams, personal quiz scores of 30/20/10, both ranking announcements, three fragment claims, UI board reordering and completion, three keepsake downloads and actual scheduled event closure. The persisted event is finished with registration closed, the admin status is Selesai, participant activity routes close and the display retains the published message. Evidence: `.local/ui-verification/three-team-journey-final/journey.xml` and `report/`. Command: `npm.cmd run test:ui:journey -- --headless --slow-mo 0 --step-delay 0 --hold 0`. This is a zero-delay headless result; a paced visible run of the three-team variant has not been executed. The intermittent HTTP 546 recurrence below remains an open investigation despite this successful run.

The roster-placement loop now waits until the refreshed row shows the saved team before opening the next participant. This prevents a stale roster-version conflict. Operator settings are reopened after each save because the controls can remount with the details panel closed. These are automation synchronization changes.

An interrupted headless run passed registration, check-in, all 15 assignments, quiz and ranking publication, then exceeded the 20-minute test budget during the finale after the system clock advanced by roughly an hour. Its report records a 1.2-hour run. Evidence: `.local/ui-verification/three-team-clock-interruption/journey.xml`. This run is not counted as a complete pass.

The next fresh-event run returned HTTP 546 during registration. Local Edge logs confirm CPU hard-limit worker cancellation, so UI-INV-002 is reopened despite its earlier successful validation. Evidence: `.local/ui-verification/three-team-registration-546/journey.xml`, `report/` and `runtime.log`. The journey still fails on unsuccessful registration rather than silently retrying it.

A subsequent run completed all 15 assignments and introductions, then received HTTP 400 `QUIZ_TIME_UP` from `answer_quiz`. The real ten-second quiz deadline remains enforced. Evidence: `.local/ui-verification/three-team-quiz-timeout/journey.xml` and `report/`. This is not counted as a complete journey pass or evidence of a team-assignment defect.

The next run completed the missions, both rankings and all three fragment claims, then exposed UI-BUG-014: the completion button accepted the saved shuffled board, and the server rejected it with `PUZZLE_NOT_SOLVED`. Evidence: `.local/ui-verification/three-team-finale-before/journey.xml` and `report/`. FinaleControls now requires the saved board to follow fragment sequence numbers; unsaved drafts still cannot complete. The journey arranges all three fragments through the UI, saves them and checks the completed-puzzle heading before publication. The focused finale tests passed (26 tests across three files), as did lint, repository test types, UI types and all eight local-script checks. The application fix and its dedicated regression are isolated in commit `51d5e27`.

## 27 December: registration startup and current missions

The reported registration HTTP 503 contained `{"message":"name resolution failed"}`. The local Edge runtime was stopped while Auth/REST/database services remained available. Both function readiness probes now pass. Journey/local runners check registration and check-in before browser launch and explain how to keep `npm run local:start` running. Five new readiness tests pass; all eight local script tests pass.

The current working-tree mission changes affect automation: knowledge is now Mission 2, care is Mission 4, and Mission 5 is the GPS trail. FLOW-003 and JOURNEY-001 select by activity, save main checkpoints through Pengaturan ? Pos Misi 5, collect four messages and return to majlis using browser geolocation, reorder the cards and check automatic 50-point completion. Four staff-reviewed activities plus the trail produce exactly five ledger entries and 190 Lentera. Legacy controlled-response mission cases remain to cover already-started events.

Execution evidence:

- FLOW-003 and TRAIL-LOCAL-001 passed on desktop Chromium (1.3 minutes), including saving the main route before mission preparation and creating/resetting a team override. Evidence: `.local/ui-verification/mission-update-local.xml` and `mission-update-local-report/`.
- The full updated journey passed headless in 6.2 minutes with five contexts in three Chromium processes. It reached actual scheduled closure, persisted finished status, both rankings and three keepsake downloads. Evidence: `mission-journey-fast-final.xml` and `mission-journey-fast-final/report/`.
- QUIZLOCAL-003 passed with 300 ms action delay (14.1 seconds). It checks three saved correct answers and verifies that the first actual server attempt still has a 10000 ms deadline. Evidence: `quiz-playback-300.xml` and `quiz-playback-300-report/`.
- The Pos Misi 5 staff destination passed in all five browser projects (1.2 minutes). Evidence: `mission-settings-five-project.xml` and `mission-settings-five-project-report/`.

The first visible run used 300 ms actions, 5000 ms stage pauses and a 15000 ms hold. It passed registration, check-in, all five missions with 190 points and perkenalan, then stopped after 12.6 minutes waiting for a quiz-answer response. Its waiter was created after radio selection and could reject while the click was still pending, interrupting failure cleanup and leaving an incomplete trace. Response waiting now begins before selection and is awaited together with the UI actions, so failures are handled together. The successful headless journey and isolated 300 ms quiz test verify the revised synchronization; **a complete paced visible rerun after that change has not been claimed**. Earlier evidence is retained in `mission-paced-quiz-before.xml` and `mission-paced-quiz-before/`.

The overall journey timeout now scales for the added checkpoint editing, action delay, stage pauses and final hold. Quiz deadlines and per-action assertion limits remain unchanged. An opt-in --use-dev-server option reuses the local frontend on port 5174, with API-origin checks guarding the journey. Controlled-response tests can use UI_TEST_PORT=5176 when the dev ports are occupied. The completed runs used the current uncommitted mission implementation and migration 202612270052; those product changes were preserved.

Repository lint, test types, source formatting, all eight local-script checks, UI types, UI formatting and whitespace checks passed after the update. Two existing quiz-test files needed formatting normalization; their Git content diff is empty after line-ending normalization. No application mission files or the pending mission migration were edited by this automation update.

The broader historical matrices below are earlier evidence. The entire default/browser/backend matrix and full Vitest suite have not been rerun against this in-progress mission implementation. Physical GPS accuracy, outdoor routes and hosted deployment remain release checks.

## Results

| Check                                            | Result                                                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Scenario discovery                               | 167 distinct scenarios: 149 browser integration scenarios, 17 local-backend scenarios and 1 multi-participant local journey    |
| Tickets/invitations/attendance/memory continuation | 55 passed across all five projects in a fresh serial run (11.6 minutes) |
| Final ticket and shared photo-panel regressions | 30 passed across all five projects (2.0 minutes), after both fixes and shared photo loading were complete |
| Ticket/mission live-backend continuation | Six successful case/project checks: four desktop/mobile Chromium passes and two isolated mobile WebKit passes; startup failures retained below |
| Ticket/memory component and API regressions | 22 passed across three files, including both photo entry points and the delayed attendance refresh |
| Earlier complete Vitest suite (before the mission update) | 244 passed across 44 files in 114.0 seconds, using the standard command with one worker |
| Memory/friends continuation                      | 95 passed across five projects in 3.9 minutes, including all 65 checks for 13 new controlled-response scenarios |
| Memory/privacy live backend                      | 3 passed: one two-participant scenario on desktop Chromium, mobile Chromium and mobile WebKit (1.1 minutes) |
| Memory/friends/quiz components                    | 27 passed across four files, including photo-permission and throttle-message regressions plus camera-close callback safety |
| Quiz continuation                                | All 45 new case/project checks passed across five projects; wider quiz matrix 84/85 initially, with the transport-only failure passing its targeted rerun |
| Quiz live-backend continuation                   | 6 passed: two new scenarios on desktop Chromium, mobile Chromium and mobile WebKit (1.7 minutes) |
| Quiz component regressions                       | 18 passed across required/personal quiz components, including the before/after failed-start retry regression |
| Registration HTTP 546 fix                        | 18 fresh-worker registrations; 23 targeted tests; desktop/mobile recovery both passed; full visible journey passed in 9.3 minutes |
| Expanded three-participant journey               | Passed headless (6.7 minutes); final paced visible run passed (9.8 minutes): 150 ms actions, 500 ms stages, 5000 ms hold |
| New browser scenarios across five projects       | 60 passed: 12 event/agenda/feedback/phone-login/puzzle cases across five projects                                               |
| Full default browser suite                       | 224 passed in one full run (5.7 minutes): 112 scenarios on desktop/mobile Chromium                                              |
| Previous one-participant journey                 | Passed headless at zero delay (3.6 minutes) and headed with 150 ms action delay, 500 ms stage pause, 5000 ms hold (4.7 minutes) |
| Final local-backend suite                        | Previous full run: 20 passed (3.9 minutes); latest event lifecycle verified by both real three-browser journey runs             |
| Real mobile WebKit backend checks                | 2 passed: FLOW-002 assignment/submission/approval and FLOW-006 operator replacement with delayed-submission rejection           |
| Earlier Vitest suite                            | 224 passed across 42 files in an earlier serial run (288.7 seconds); subsequent staff subset also passed all 16 checks               |
| UI type/format checks                            | Passed                                                                                                                          |
| Repository lint/types/format/local-script checks | Passed in the final verification pass                                                                                           |
| Real devices, hosted deployment and hosted CI    | Not executed or observed in this workspace                                                                                      |

## Tickets, invitations, attendance and lost-response retries

Added **13 controlled-response scenarios and two live-backend scenarios**. Invitation tests cover issue, normalized share-link preview, renewal without duplicate history, revocation, accepted-invitation restrictions and explicit retries after failed issue/revoke. They inspect the WhatsApp URL and message without opening or sending an external chat. Ticket tests cover missing-credential reissue and legacy-code replacement. REC-LOCAL-001 checks real credential rotation, rejection of the obsolete code, transfer using the new code and unchanged persisted attendance.

Attendance tests cover inactive/reactivated access to personal quiz, required quiz and acquaintances, and the intentional exception allowing past attendees to retain memories. They also check that a person who never attended cannot read the book. Mission and capsule variants remain in the coverage backlog.

FLOW-007 commits a real submission and approval, loses each first reply and temporarily delivers the last received snapshot. The explicit retry sends an identical request, including its request ID and version, to the actual backend. Assertions require exactly one submission, one review, one ledger entry and 30 points. No reload substitutes for the retry.

Memory refresh regressions reproduce and cover UI-BUG-012 in both the book and the ticket/mission photo panel. The final privacy check includes access denial followed by a transport failure: cached content must stay hidden until a successful authorized response.

After both fixes were complete, the final ticket/memory matrix passed **30/30 checks** across all five projects in 2.0 minutes. This includes the deterministic REC-004 delayed-attendance regression, the PHOTO-009 ticket photo draft, both memory recovery cases and existing reissue/legacy replacement cases. Evidence is `participant-photo-ticket-final.xml` and `participant-photo-ticket-final-report/`. The 22 targeted ticket/memory component and API tests also passed; the mission-photo draft regression failed before the shared loading fix. The earlier ticket-only final matrix passed 25 checks before PHOTO-009 and the shared hook were added; its evidence remains `ticket-memory-final.xml` and `ticket-memory-final-report/`.

The complete standard Vitest run then passed **244 tests across 44 files**, serially in 114.0 seconds. Its retained log is `participant-photo-ticket-vitest.log`. No test assertions, setup timeouts or database fixtures were relaxed to obtain that result. The earlier interrupted overlapping attempt remains recorded below rather than counted as a completed run.

The first completed controlled-response matrix passed **55/55 checks** across desktop/mobile Chromium, Firefox, WebKit and mobile WebKit using one worker. This run preceded the live-backend discovery of UI-BUG-013 and the additional ticket/photo-panel regressions. Evidence is `.local/ui-verification/tickets-invitations-matrix.xml` and `tickets-invitations-matrix-report/`.

The first matrix finished 53/55 while other verification tasks ran concurrently. One mobile WebKit invitation lifecycle case exceeded the test timeout. The other failure was the strengthened denied-access/connection-error regression running against the earlier application build during implementation. The final rebuilt serial run passed both cases. Initial evidence is retained in `continuation-initial.xml` and `continuation-initial/`; it is not counted as a clean run. An overlapping full Vitest attempt was interrupted after database setup timeouts; its partial output does not establish a full-suite result.

The live-backend recheck passed both flows on desktop and mobile Chromium (four checks). Its two mobile WebKit cases stopped on the initial loading screen before recovery: recorded assets and public-event calls returned HTTP 200, with no recorded console error. Both passed unchanged in an isolated mobile WebKit run (47 seconds). This is consolidated evidence for six successful case/project checks, not a claim of a clean six-check single run. Evidence is `ticket-mission-local.xml` / `ticket-mission-local-report/` and `ticket-mission-webkit-final.xml` / `ticket-mission-webkit-final-report/`. The first live run also exposed the ticket visibility defect and an intercepted background poll firing after fixture deletion; the retry test now removes its intercepts before fixture teardown. Both earlier failures remain in `ticket-reissue-before.xml` / `ticket-reissue-before/`.

## Photos, Story and acquaintance privacy continuation

Added **13 controlled-response browser scenarios and one real-backend scenario**. Photo coverage now includes the four-activity quota, preserved failed drafts, cancel/confirm deletion, deletion failure/retry, portrait replacement, oversized/corrupt input recovery and refreshed group-upload permission. Story coverage checks lazy creation, headline regeneration, a real PNG signature and 1080×1920 dimensions, unreadable-photo recovery and file-share success/cancellation/fallback. Acquaintance cases check mismatch, validation and throttling errors without losing the entered name or consent.

The complete related matrix passed **95/95 checks** across Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit in 3.9 minutes. This includes all **65 checks for the 13 new scenarios**, plus 30 checks for existing photo/acquaintance cases. Story sharing uses explicit browser API substitutes; no native sheet was invoked and no file was sent to another service. Physical camera, native share/print dialogs and approved visual baselines remain release-checklist work.

**MEMLOCAL-001 passed on all three projects**: desktop Chromium, mobile Chromium and mobile WebKit, in 1.1 minutes. Two isolated participants use actual UI uploads and acquaintances against local Supabase. The scenario replaces a portrait, fills the personal-photo quota, verifies a rejected extra upload leaves stored counts unchanged, deletes a photo and retries the preserved draft. Actual participant RPC responses contain only that participant's private photos. Recording the other participant exposes the intended profile portrait but does not expose the author's private acquaintance note to its subject. Fixture cleanup removes the synthetic event/accounts and their photo rows.

Confirmed and fixed **UI-BUG-010**: loss of group-upload permission removed the option but retained an enabled stale group-photo draft. The upload now resets its participant kind and clears the file/caption/target, closes the camera and resets the input after permission refresh. Server authorization is unchanged. Both browser and component regressions failed before the fix. A further component regression verifies the existing camera guard ignores a delayed capture after unmount.

Confirmed and fixed **UI-BUG-011**: a throttled acquaintance save was misleadingly reported as a quiz/network failure. The shared error mapper now recognizes `RATE_LIMITED` and asks the user to try later, preserving the entered data. The component and browser regressions failed before the fix. All **27 relevant component tests** passed, together with repository lint/types/format/local-script checks, UI types, UI formatting and whitespace checks.

Evidence under `.local/ui-verification/`: `photo-permission-before/`, `photo-permission-before.xml`, `friend-rate-before/`, `friend-rate-before.xml`, `memory-friends-matrix-report/`, `memory-friends-matrix.xml`, `memory-privacy-local-report/` and `memory-privacy-local.xml`. The catalogue now has **148** distinct scenarios. [Coverage](UI-AUTOMATION-COVERAGE.md) retains the remaining permutations and release gates; this continuation does not mark the whole plan complete.

## Quiz administration and required-quiz continuation

Added nine controlled-response browser scenarios and two real local-backend scenarios. The bank scenarios cover draft creation, editing, publishing/hiding, source and review confirmations, duplicate-option rejection, frozen-question restrictions and fixed theme titles. Required-quiz administration covers teacher exact/random selection, availability bounds, recoverable setup failures, draft opening, cancel/confirm closure and final-announcement locking. Participant cases cover a failed first-question start and closure racing with an answer.

**All 45 new scenario/project checks passed** across Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit. The wider set of 17 quiz scenarios initially passed **84/85** checks in 3.8 minutes. Existing QUIZ-002 on mobile WebKit failed at the first `page.goto` with “Failure when receiving data from the peer”, before quiz state loaded; its targeted rerun passed in 8 seconds. This is retained as a transport/environment failure, not classified as an application bug or hidden with automatic retries. The matrix is not claimed as a single clean 85-check run.

The two new backend scenarios passed **all six checks** across desktop Chromium, mobile Chromium and mobile WebKit in 1.7 minutes. QUIZLOCAL-001 performs actual bank create/edit/publish/hide operations, checks participant draft/content visibility, restores the same randomized question/option order and original deadline after reload, and verifies the stored canonical selection and resulting points separately from Lentera. QUIZLOCAL-002 verifies the teacher's exact copied questions and a random selection, keeps drafts private, opens sessions, holds an answer until the teacher closes its session, checks rejection and preservation of exactly one scored answer, and verifies no personal-quiz or Lentera score is created. Only isolated synthetic events/accounts are used and removed by fixture cleanup.

Confirmed and fixed **UI-BUG-009**: a failed automatic start of the first required question left the participant at “Menyiapkan soal...” with no retry. The parent omitted the error prop needed by the shared card's explicit retry control. Passing the error and avoiding duplicate alerts restores recovery without changing timer or score rules. The new component regression failed before the fix; the required/personal quiz component suite now passes **18 tests**. See [the bug report](UI-AUTOMATION-BUGS.md#ui-bug-009-required-quiz-cannot-retry-a-failed-first-question-start).

Retained evidence under `.local/ui-verification/`: `required-quiz-start-before/` and `required-quiz-start-before.xml`; `quiz-admin-matrix-report/` and `quiz-admin-matrix.xml`; `quiz-admin-webkit-rerun-report/` and `quiz-admin-webkit-rerun.xml`; `quiz-admin-local-final-report/` and `quiz-admin-local-final.xml`. The catalogue now contains **134** distinct scenarios. Remaining cases and release gates stay explicit in [coverage](UI-AUTOMATION-COVERAGE.md); earlier whole-suite results below predate this continuation.

## Registration HTTP 546 follow-up

The earlier UI-INV-002 mitigation reduced registration Edge startup/client work and passed the checks below. The 29 December recurrence above reopens the investigation. The handler now uses the official same-version Auth and PostgREST clients rather than importing the full Supabase SDK and its unused Storage, Realtime, Functions and Iceberg dependencies. Its server client skips browser session initialization, refresh, persistence and URL detection. Caller verification still goes through Auth, while database requests retain service credentials. The dependency lock shrank from 11 packages to 5; rate limits, payload validation, hashes, idempotency, collision retry bounds and CPU limits are unchanged.

The baseline diagnostic reproduced a hard-limit shutdown before Auth verification completed, with a soft-limit warning already emitted before handler entry. Four new contract tests cover caller rejection, separate Auth/database credentials, collision error codes and missing recovery records. Those tests and existing registration SQL/schema/ticket tests passed **23/23**. Edge type checks and repository test type checks passed. Desktop/mobile **FLOW-001 passed 2/2**, exercising registration, recovery, token rotation and check-in.

With a fresh worker for every request, the fixed endpoint registered **18/18** synthetic participants. Six control requests also passed; the symptom was intermittent. Median aggregate container CPU per request was 546.5 ms for the baseline and 443.5 ms for the fix. These are host-specific diagnostics, not per-worker profiler measurements or a universal performance guarantee; the full sample ranges are retained in the evidence JSON files. The temporary `oneshot` setting used for this stress check was restored to the normal worker policy before the browser journey.

The complete visible **JOURNEY-001 passed in 9.3 minutes** at 150 ms action delay, 500 ms stage pauses and 5000 ms hold. Three isolated participant sessions registered and checked in, joined a team, completed all five missions through the operator/reviewer flow, took quizzes, recorded introductions, verified both ranking announcements, downloaded keepsakes and observed scheduled event closure. Every registration response was successful; the retained runtime logs contain no hard-limit or worker-cancellation lines during the journey.

Evidence is retained in `.local/ui-verification/`: `registration-546-diagnostic.md`, `registration-546-baseline-cold.json`, `registration-546-fixed-cold.json`, `registration-546-recovery.xml`, `registration-546-recovery-report/`, `registration-546-fixed-journey.xml`, `registration-546-fixed-journey-report/` and `registration-546-fixed-runtime.log`. The fix is repository-local; it has not been deployed or verified on physical devices.

## Three-participant continuation: quiz and perkenalan

The extended JOURNEY-001 passed against local Supabase headless at zero action/stage delay (6.7 minutes). After reducing browser overhead, the final visible run passed with 150 ms action delay, 500 ms stage pauses and a 5000 ms final hold (9.8 minutes). The final harness uses three Chromium processes and five isolated contexts: three participants share the participant browser process, while Admin and Display each have their own process. Three unique participant accounts register through the UI, save separate tickets, check in, join one team, appear on the first mission's attendance checklist and download separate keepsake cards. All three see activities close when the actual scheduled deadline passes. The original five mission approvals still produce five ledger entries and 190 Lentera, explicitly checked again after quiz scoring.

Each participant answers three real timed questions from a published seeded theme. Staff-bank reads identify expected answer text; all answering uses the participant UI and respects server-randomized ordering. Deliberately different correct-answer totals produce quiz ranks of 30, 20 and 10 points. The journey verifies all nine stored answers and the live/final quiz ranking on the projector.

Perkenalan uses shared friend codes and consenting introductions, including origin, hobby, likes and dislikes. Persisted personal notes and counts of 2, 1 and 0 are checked after reload. A repeated introduction leaves the count unchanged; the zero-count participant is absent from ranking rows. Both participant and admin rankings are checked before and after final announcement. Hiding rankings removes the quiz rows from the display and introduction rows from participant views. Announcement freezes both rankings, closes new entries and quiz answers, and opens quiz feedback.

The first ranking test incorrectly expected the projector to stay on its quiz screen after hiding results; the application intentionally returns to automatic event view on ranking-state changes. The harness now checks that behavior and explicitly selects quiz view after announcement. Some local Edge registration calls exceeded the old 15-second ticket assertion; the harness now waits up to 60 seconds for the actual registration response and checks its HTTP status before checking the ticket. This wait does not retry registrations or bypass application limits.

The initial [UI-INV-002](UI-AUTOMATION-BUGS.md#ui-inv-002-local-registration-returns-http-546-during-the-expanded-journey) investigation recorded intermittent local Edge CPU-limit termination with HTTP 546 in paced runs. A tested `oneshot` worker policy alone did not resolve it and was reverted. That investigation was followed by the registration startup/client fix and validation described above.

HTML/JUnit evidence is retained under `.local/ui-verification/`: `journey-three-participants-headless-report/`, `journey-three-participants-headless.xml`, `journey-three-participants-headed-report/` and `journey-three-participants-headed.xml`. The headless evidence used the earlier five-process arrangement; the final paced evidence verifies the three-process/five-context arrangement. UI type/format checks and 123-scenario catalogue discovery passed. Earlier full component/browser-suite results below predate this extension; production application code is unchanged by this continuation.

## Previous continuation: full event journey and administration

[JOURNEY-001](UI-AUTOMATION-JOURNEY.md) opens three independent Chromium browsers, each with its own context and actor credentials. Both fast headless and paced visible runs passed from UI registration through actual scheduled event closure. The OS also showed three headed windows titled Participant, Admin and Display during the visible run. All five approvals produced exactly five score entries and 190 points; the display updated after every approval, the participant claimed the fragment, the admin published keepsakes, the participant downloaded a card, and the final persisted event status was finished with registration closed.

The runner accepts action speed, stage delay and final hold options. Negative/excessive speed arguments were rejected before browser launch. Each major stage attaches all three screenshots. Downloads remain in test-results/journey, with per-actor traces on failure. The journey does not reset existing local data. Startup tracing initially duplicated the runner's automatic tracing; the journey configuration now explicitly lets its three actor contexts own their traces. This was a harness correction, not a product defect.

Added EVENT-003 through EVENT-007 (current-event editing/header refresh, version conflict, slug-confirmed deletion/cancellation, archived read-only controls and clipboard fallback), AGENDA-001/002 (CSV draft review/save and invalid/oversized file preservation), FEED-ADMIN-001/002 (pending pagination/review and edited-feedback conflicts), AUTH-002 (phone normalization/retry), and FIN-003/004 (narrow participant/projector puzzle visibility). All 60 new case/project checks passed across Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit. The phone/admin content cases use controlled responses; the full journey uses actual local Supabase.

Two product defects were confirmed and fixed: UI-BUG-006 stale staff event metadata after an edit, and UI-BUG-007 hidden puzzle blockquotes on narrow screens. The latter was found by the full real journey at its 620-pixel window width. See [the bug report](UI-AUTOMATION-BUGS.md) for before-fix evidence. The final default browser suite passed all 224 checks in 5.7 minutes, and all 224 existing Vitest tests passed across 42 files in 288.7 seconds. Repository checks and UI type/format checks passed.

Latest evidence: `.local/ui-verification/event-title-before.xml`, `event-title-before/`, `puzzle-hidden-before.xml`, `journey-fragment-before.xml`, `journey-fragment-before/`, `journey-headless.xml`, `journey-headed.xml`, `journey-headless-report/`, `journey-headed-report/`, `content-chromium.xml` (12 passed), and `content-cross-final.xml` (60 passed). The complete browser evidence is `content-default-full.xml` (224 passed). After that full run, AGENDA-001 was extended to verify the actual example download; all five targeted project checks passed (`content-sample-final.xml`, 27.6 seconds). The first download assertion excluded a valid UTF-8 BOM; the corrected assertion accepts it without changing the existing sample. The required sample is now included in the fixes so a clean checkout has the asset used by the application and existing unit test. Reports are ignored by Git. Complete journey HTML reports are retained in the two named .local folders, so regular suite runs do not erase this evidence.

## Previous continuation: mobile roster and team scenarios

The mobile roster investigation is resolved as UI-BUG-005. The hidden Actions heading escaped the static table scroller and expanded the document layout viewport. Establishing a containing block with `position: relative` keeps it inside the horizontal scroller. Before the fix, Chromium reported layout width 553, visual width 412 and visual offsetTop 288. After the fix, layout/client/visual widths are all 412 and offsetTop is 0; the heading's containing block is `table-scroll`. ROSTER-open tests use normal touch taps in mobile projects and cover both session restoration and password login. No forced input, root overflow masking or injected test style is used.

Added eight browser cases: two roster entry/tap cases, paginated search/filter selection reset, deactivate/reactivate confirmation, full-team restriction with assignment/removal, roster conflict/review, cancellable automatic allocation, and group-creation validation/duplicate recovery. These passed all 40 checks across five projects. These controlled-response tests establish UI behavior; they do not prove backend transaction rules.

Added FLOW-006 against actual Supabase: register/check in a late arrival, assign that participant to an active team, replace the operator through the UI while the former operator's submission is held, verify the old submission is rejected and stores no answer/score, then submit and approve as the replacement, asserting one submission, one review and one 30-point ledger entry. FLOW-002 now uses the selected device for every actor. Both flows passed desktop/mobile Chromium, and the complete expanded local suite passed all 20 checks in 3.9 minutes. Both real FLOW-002 and FLOW-006 journeys also passed on mobile WebKit (2 passed in 1.3 minutes); see `roster-mobile-webkit.xml`.

Latest evidence: `.local/ui-verification/roster-before.xml`, `roster-before/`, `roster-layout-before/`, `roster-open-after.xml`, `roster-after/`, `roster-cross-final.xml` (40 passed), and `roster-live-chromium.xml` (4 passed). The complete default browser suite then passed all 200 checks in 4.8 minutes; evidence is `roster-default-full.xml` and the retained `.local/ui-verification/roster-default-report/` HTML report. The expanded backend evidence is `roster-local-full.xml` (20 passed) and the retained `.local/ui-verification/roster-local-report/` HTML report. The generated catalogue lists 110 scenarios. The 40-case new-scenario matrix overlaps the default suite; it is not a separate count of distinct scenarios. A full five-project run of all 100 browser scenarios was not performed in this continuation. The final viewport/tap regression recheck passed all 10 entry-path/project checks in 38.2 seconds (`roster-viewport-final.xml`), using document-width assertions that allow legitimate desktop scrollbar gutters. Physical-device verification remains pending.

## Earlier continuation: mission controls

Added GAME-001 (held control refresh and next-command version), GAME-002 (failed-save retry identity), GAME-003 (filter change during save), and FLOW-005 (session reopening, draft restoration and lost submission/approval response recovery). Mission controls now remain pending through the refreshed snapshot and await the command promise independently of observer resets. Reproduction and status are in [the bug report](UI-AUTOMATION-BUGS.md).

The broad 460-check browser run, before the final pending-field guard, spanned a roughly three-hour interruption and ended with 455 passes and five mobile WebKit errors. CAP-001, MEM-001, MEM-002, DIS-001 and DIS-002 then passed unchanged on a targeted rerun (5 passed in 14.6 seconds). The original errors were navigation/timeout/teardown errors; four cases remained open for approximately 2.8-2.9 hours. No application defect has been confirmed from those errors. The live backend run then exposed input loss during control replacement (UI-BUG-004). After disabling the pending editing fields, the complete backend suite passed all 18 checks. An uninterrupted full green five-project browser matrix is still required; do not erase or conceal the original failures.

Latest evidence under `.local/ui-verification/`: `cross-current.xml`, `cross-current-recheck.xml`, `cross-interrupted/` (failure traces/screenshots), `game-controls-before.xml`, `game-controls-after.xml`, `game-navigation-before.xml`, and `reopen-after.xml`, `local-draft-before.xml`, `reopen-draft-before/`, and `local-current.xml` (18 passed). The latest complete backend HTML report is retained at `.local/ui-verification/local-current-report/`. After the final pending-field guard, all three GAME regressions passed again in all five browser projects (15 passed in 56.2 seconds); see `game-controls-final.xml`. The broad matrix was not repeated after this final field-state change. Repository checks, UI type/format checks and the game Vitest subset passed after the final implementation.

## Earlier browser run provenance

The initial full matrix executed 440 checks for the first 88 browser scenarios: 438 passed and two desktop WebKit focus assertions failed. Those tests opened dialogs using mouse clicks while asserting keyboard-focus restoration. Their triggers were changed to explicit keyboard activation.

A targeted recheck of those scenarios and the WIB conversion scenario passed all 15 checks across five projects. A later regression test for finale refresh timing was added, and both finale scenarios passed all 10 checks across five projects.

The 445 passing latest results are a consolidation of those runs, **not a claim that one final full matrix run was entirely green**. The five-consecutive-clean-hosted-CI completion gate remains open.

Local raw evidence is retained under .local/ui-verification/:

- cross-initial.xml
- cross-recheck.xml
- finale-cross.xml
- cross-summary.json
- local-final.xml

Reports and local verification artifacts are ignored by Git.

## Product fixes and test corrections

- Darkened shared labels, muted text, notices and locked-capsule text after axe detected insufficient contrast. The four scanned participant screens passed in the browser matrix.
- Kept finale controls disabled until their refreshed reviewed snapshot is ready. A held-response test checks the disabled interval and the next command's version.
- Ignored browser report/result directories in the Vite watcher.
- Corrected cached-roster setup, select-control locators and keyboard-focus triggers in the tests.
- Formatted an existing session-scoring test without changing its assertions, allowing repository formatting checks to pass.

## Device scope and known gap

FLOW-002 now uses the selected device for every actor. The original emulated mobile roster failure is fixed and covered by touch/viewport regressions. Physical Android/iPhone roster behavior is still pending release-device verification.

The final successful local suite includes real registration/recovery/check-in, manual team and operator/reviewer assignment, all five mission submissions and approvals, 190-point scoring, puzzle/capsule publication, revision/resubmission, correction deltas, unauthorized roster denial, concurrent reviews, concurrent final-seat registration, reopening with draft restoration, and recovery from lost submission/approval responses without duplicate scoring.

Development processes started for verification were stopped after the backend checks. Restart the existing local services before rerunning backend browser tests.

## Remaining completion criteria

See [coverage and remaining work](UI-AUTOMATION-COVERAGE.md) and the [release/device checklist](UI-AUTOMATION-RELEASE-CHECKLIST.md). Additional browser permutations, physical-device and assistive-technology results, approved visual baselines, authorized staging/push interoperability, named release owners and five clean hosted CI runs are still outstanding.
