# UI automation bug report

Recorded 2026-12-25; updated 2026-12-29. These are repository-local findings, not externally filed issues. A failed assertion is classified as a product defect only when the application's behavior violates the expected user flow.

| ID         | Priority      | Finding                                                                                              | Status                             | Evidence                                                                                            |
| ---------- | ------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| UI-BUG-001 | P2            | Mission controls become enabled before the refreshed command snapshot is installed                   | Fixed locally                      | GAME-001 failed before the fix; GAME-001, GAME-002 and GAME-003 passed in all five browser projects |
| UI-BUG-002 | P2            | Finale controls become enabled before the refreshed command snapshot is installed                    | Fixed locally during earlier work  | FIN-002 held-response regression; previous five-project verification                                |
| UI-BUG-003 | P2            | Shared labels, muted text, notices and locked-capsule text have insufficient contrast                | Fixed locally during earlier work  | Axe checks on four participant screens; previous browser matrix                                     |
| UI-BUG-004 | P2            | Session fields accept new edits during a save refresh, then discard them when controls rebuild       | Fixed locally                      | FLOW-005 desktop failure retained in local-draft-before.xml; pending-field regression in GAME-001   |
| UI-BUG-005 | P2            | Mobile roster hidden heading escapes the table scroller, expanding the page and breaking Detail taps | Fixed locally                      | ROSTER-open passes in five browser projects; FLOW-002 passes with all actors on mobile Chromium     |
| UI-BUG-006 | P2            | Editing an event leaves the current staff dashboard title/header stale                               | Fixed locally; verified            | EVENT-003 failed before the fix; full real journey verified the refreshed title                     |
| UI-BUG-007 | P2            | A global narrow-screen rule hides participant and projector puzzle text                              | Fixed locally; verified            | Three-browser journey and FIN-003 reproduced hidden issued text                                     |
| UI-BUG-008 | P2            | The agenda example referenced by the download and existing unit test was missing from tracked source | Existing sample included unchanged | The sample is required for a fresh checkout; browser download regression checks its CSV header      |
| UI-BUG-009 | P2 | Failed first required-question start leaves the page preparing forever with no retry control | Fixed locally; verified | REQ-003 passes in five projects; component regression and before-fix trace |
| UI-BUG-010 | P2 | Revoked group-photo permission leaves a privileged file draft and enabled Save control | Fixed locally; verified | PHOTO-008 passes in five projects; before-fix trace and component regression |
| UI-BUG-011 | P3 | Acquaintance throttling is incorrectly reported as a quiz/network failure | Fixed locally; verified | FRI-006 passes in five projects; before-fix trace and component regression |
| UI-BUG-012 | P2 | A temporary memory refresh discards an unsaved photo and caption; errors offer no explicit retry | Fixed locally; verified | PHOTO-009/MEM-003/MEM-004 pass in five projects; before-fix trace and both component regressions |
| UI-BUG-013 | P2 | Attendance refresh can collapse newly reissued ticket credentials and hide the new code/download | Fixed locally; verified | REC-LOCAL-001 mobile failure, delayed-refresh component regression, five-project REC-004 and successful live rechecks |
| UI-BUG-014 | P2 | Finale completion treats the saved shuffled board as the solution | Fixed locally; verified | Three-fragment regression; 26 focused tests; full three-team journey passed after UI reordering and saved completion |
| UI-INV-002 | P2 (local) | Registration Edge startup exhausts its CPU budget, intermittently returning HTTP 546 | Reopened 29 December: local recurrence | Earlier fix passed its targeted checks; three-team journey reproduced hard-limit worker cancellation during registration |
| UI-INV-003 | Local setup | Registration returns HTTP 503 with gateway message "name resolution failed" | Cause confirmed; startup check added | Original journey trace, stopped Edge container, successful handler probes and five readiness-contract tests |
| UI-INV-001 | Investigation | Original mobile roster coordinate mismatch                                                           | Resolved; confirmed as UI-BUG-005  | Root cause and regression evidence below                                                            |

P2 denotes a functional or accessibility defect requiring a fix; P3 denotes misleading recoverable feedback. Priorities are provisional engineering assessments, not release-owner decisions. Fixes have not been deployed or verified on physical devices.

## UI-BUG-014: shuffled multi-team finale can be submitted as complete

The three-team journey completed all 15 mission assignments, both rankings and three independent fragment claims. FinaleControls enabled completion because its draft matched the saved board, although that board was still shuffled. The server rejected completion with HTTP 400 `PUZZLE_NOT_SOLVED`, leaving publication disabled. Earlier single-fragment journeys could not expose the distinction between saved order and solution order. Evidence: `.local/ui-verification/three-team-finale-before/journey.xml` and `report/`.

Completion now additionally requires the saved fragments to follow their staff-only sequence numbers. Unsaved reordering, unissued fragments, pending refreshes and quiet mode continue to disable completion. The journey moves fragments through the UI using the staff solution, saves the board and waits for the completed-puzzle heading before publishing. A dedicated three-fragment component regression checks the shuffled, unsaved, saved and completed states.

Verification: 26 focused tests passed across three files; lint, repository test types, UI types and UI formatting passed. The complete three-team headless journey passed in 14.4 minutes, including publication, three keepsake downloads and actual scheduled closure. Evidence: `.local/ui-verification/three-team-journey-final/journey.xml` and `report/`. Application fix and regression commit: `51d5e27`. The user's pending mission/projector changes were preserved.

## UI-BUG-001: mission command refresh race

Affected source: [StaffGamePanel](../src/features/game/StaffGamePanel.tsx). Regression: [mission control tests](../tests/ui/specs/administration/game-controls.smoke.spec.ts).

Reproduction before the fix:

1. Sign in as an event administrator and open Kegiatan > Misi & Lentera.
2. Enter a reason and select Jeda permainan.
3. Allow the save and cache invalidation to complete, but delay the subsequent snapshot refresh used to rebuild the controls.
4. Observe that Jeda permainan is enabled while the controls still hold the previous game version.

Expected: controls stay disabled until the reviewed snapshot is replaced. The next command uses the new version.

Actual: the mutation stopped reporting pending before its asynchronous per-call success callback finished. The old controls became enabled and could send another command with an outdated version. This can cause an avoidable version-conflict error; duplicate scoring was not demonstrated by this defect.

Fix: keep an explicit refresh-pending state through the post-save snapshot refresh and control replacement. Apply it to administrative, session, review and correction actions, and prevent manual refresh while a command is pending. Await the mutation promise directly so changing a team filter or mission tab cannot detach the completion callback and leave the controls stuck. Release the state on failure so the user can retry.

Evidence retained locally:

- `.local/ui-verification/game-controls-before.xml`: Chromium regression fails because the pause button is enabled during the held refresh.
- `.local/ui-verification/game-controls-after.xml`: 10 passing checks, covering refresh timing and failed-save retry across Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit.
- GAME-001 checks that the next command uses version 2; GAME-002 checks that a failed command retains its reason and request identity on retry. GAME-003 changes the team filter while a command response is held, then checks that the refreshed controls become usable. Its initial failure is retained in `.local/ui-verification/game-navigation-before.xml`.

## Earlier fixed defects

UI-BUG-002 has the same asynchronous callback issue in [FinaleAdmin](../src/features/finale/FinaleAdmin.tsx). Its guard and FIN-002 regression were added in the previous implementation round.

UI-BUG-003 was detected by axe. Shared text colors in [style.css](../src/style.css) and the locked capsule color in [finale.css](../src/features/finale/finale.css) were darkened. Accessibility coverage scans four representative participant screens; it does not establish accessibility of every route.

## UI-BUG-004: editing during control replacement loses input

FLOW-005 exposed this against the real local backend after the mission save lifecycle was hardened. Close Session 1, return to its tab while the post-save control refresh is pending, and enter a reopening reason. Before the fix, the field accepted the text while the action button was disabled. The refreshed control component then remounted with an empty reason, leaving the reopening action disabled. Expected behavior is to preserve accepted input or prevent edits until the form is ready.

The session duration, location and reopening reason, plus administrative pause reason and care-task description, now stay disabled while the command/refresh is pending. This prevents accepting edits that the impending control replacement would discard. The team filter remains usable; GAME-003 covers that navigation case separately.

Evidence: `.local/ui-verification/local-draft-before.xml` contains 17 passes and the desktop FLOW-005 failure. `.local/ui-verification/reopen-draft-before/` retains its trace and screenshots; [the administrator screenshot](../.local/ui-verification/reopen-draft-before/test-failed-3.png) shows the cleared reason. GAME-001 now asserts that the pause-reason input is disabled during a deliberately held post-save refresh. The complete backend rerun passed all 18 checks without adding arbitrary delays or bypassing the disabled reopening button. The final GAME regressions passed all 15 checks across five browser projects, including the held-refresh input assertion. Evidence: `local-current.xml` and `game-controls-final.xml`.

## UI-BUG-005: mobile roster tap investigation resolved

The original UI-INV-001 was reproduced with an isolated browser scene, both after restored-session entry and after password login. Normal touch taps failed; no forced input was used.

The visually hidden Actions heading uses absolute positioning. With the table scroller positioned statically, its containing block was outside the scroller. On a 412-pixel mobile Chromium viewport, the hidden span remained at x=551.65625 with its right edge at 552.65625. The document layout/scroll width expanded to 553 pixels while the visual viewport stayed at 412. Scrolling to Detail then produced mismatched hit coordinates and other controls intercepted the tap. The table container itself fit the screen, which obscured the root cause in earlier diagnostics.

Fix: establish the containing block with `position: relative` on `.table-scroll` in [staff.css](../src/features/staff/staff.css). The hidden heading now stays inside its scrolling region. Horizontal table scrolling and the screen-reader heading remain available; no root overflow masking, forced click or injected test CSS is used.

| Mobile Chromium measurement                     | Before fix                 | After fix      |
| ----------------------------------------------- | -------------------------- | -------------- |
| Layout viewport width                           | 553 px                     | 412 px         |
| Document client / visual viewport width         | 412 / 412 px               | 412 / 412 px   |
| Visual viewport vertical offset after scrolling | 288 px                     | 0 px           |
| Hidden heading containing block                 | Outside the table scroller | `table-scroll` |

The ROSTER-open regressions assert matching layout/client widths and activate Detail with real touch input in mobile projects. Both entry paths passed across Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit (10 checks). FLOW-002 now uses the selected device for every actor; its previous desktop-only team-management override has been removed. The live FLOW-002 and FLOW-006 checks passed on desktop Chromium, mobile Chromium and mobile WebKit. The full desktop/mobile Chromium backend run passed all 20 checks; the mobile WebKit run passed both targeted journeys. Physical-device verification remains a release gate, with a known CSS root cause and emulated regression coverage now established.

Before-fix evidence: `.local/ui-verification/roster-before.xml`, `roster-before/` (tap failure traces), and `roster-layout-before/` (viewport JSON including the escaping heading). Initial passing evidence: `roster-open-after.xml` and `roster-live-chromium.xml`. Final evidence: `roster-cross-final.xml` (40 passed), `roster-default-full.xml` (200 passed), `roster-local-full.xml` (20 passed), and `roster-mobile-webkit.xml` (2 passed).

## Test-only corrections

- Earlier desktop WebKit focus failures came from opening dialogs with mouse clicks while expecting keyboard-focus restoration; triggers now use keyboard activation.
- The first GAME-002 run expected a raw error code. The application displayed its friendly connection-error message correctly; the test now checks that message.

These assertion corrections are not product bugs. Execution scope and remaining gates are tracked in [verification results](UI-AUTOMATION-VERIFICATION.md) and [coverage](UI-AUTOMATION-COVERAGE.md).

## Interrupted multi-browser run

The earlier 460-check matrix finished with 455 passes and five mobile WebKit failures: CAP-001, MEM-001, MEM-002, DIS-001 and DIS-002. The run spanned a roughly three-hour interruption; four failed cases remained open for approximately 2.8-2.9 hours. Error reports show a navigation peer error and test/context teardown timeouts. All five passed unchanged in a targeted rerun in 14.6 seconds.

This does not demonstrate a new application defect or establish a clean full run. Preserve the interruption evidence and investigate if these failures recur during an uninterrupted run. Original reports/traces are in `.local/ui-verification/cross-interrupted/` and `cross-current.xml`; the unchanged rerun is in `cross-current-recheck.xml`. These local artifacts are ignored by Git.

## UI-BUG-006: event edits leave the staff header stale

After editing the current event name, the managed-event list updated while the dashboard heading and staff header retained the old name. EVENT-003 reproduced the failure with a successful save. EventConsole invalidated public event queries but omitted the separate staff-event query. The save now invalidates staff-event data as well. The real three-browser journey also edits the event at its ending and checks the updated dashboard title. Before-fix evidence: `.local/ui-verification/event-title-before.xml` and `event-title-before/`.

## UI-BUG-007: puzzle text is hidden in narrow windows

The full journey reached five approvals and 190 points, then the participant received a puzzle fragment whose blockquote existed in the DOM but was hidden at 620 pixels wide. A legacy mobile rule in style.css hid all blockquotes, including participant fragments and completed projector puzzle solutions. It now hides only quotes inside the landing-page story. FIN-003 and FIN-004 check both views at narrow width; the full three-browser journey checks actual fragment issuance. Before-fix evidence: `.local/ui-verification/journey-fragment-before.xml`, `journey-fragment-before/` (screenshots and three actor traces), and `puzzle-hidden-before.xml`.

## UI-BUG-008: required agenda example was untracked

The existing application download link and AgendaEditor unit test both reference `public/templates/susunan-acara-mabit-depok.csv`, but Git did not track that file. Local tests passed because the existing sample was present in the workspace; a fresh checkout would miss the download asset and the unit-test input. The existing 21-activity sample is included unchanged with the fixes. AGENDA-001 now also downloads the actual example and checks its filename, successful transfer and CSV header. The sample uses a valid UTF-8 BOM, which the test accepts and the existing importer already handles. Other unrelated files remain outside these commits.

## Latest verification

The full three-browser local event passed headless (zero playback delay, 3.6 minutes) and in three visible windows (150 ms action delay, 500 ms stage pause, 5000 ms final hold, 4.7 minutes). The twelve new browser cases passed all 60 checks across five projects. The complete default browser run passed 224 checks, and the existing Vitest suite passed all 224 tests in 42 files. The later sample-download assertion is verified separately across all five projects; its first assertion incorrectly excluded a valid UTF-8 BOM and was corrected without modifying the sample. See the verification report for retained evidence.

## UI-INV-002: local registration returns HTTP 546 during the expanded journey

**29 December recurrence:** the headless three-team journey returned HTTP 546 during registration. Edge logs again show `CPU time soft limit reached`, `CPU time hard limit reached` and worker cancellation. This reopens the investigation; the earlier successful checks below do not establish that the intermittent issue is eliminated. Evidence: `.local/ui-verification/three-team-registration-546/journey.xml`, `report/` and `runtime.log`. The earlier run on the same working tree completed all registrations and all 15 mission assignments before a system-clock interruption during the finale. No automatic registration retry or increased runtime limit was added to conceal the failure.

The five-window paced journey intermittently stopped during real participant registration. The response was HTTP 546, accompanied by local Edge runtime `CPU time soft limit reached` and worker termination logs. An earlier assertion saw only a ticket that never appeared while registration remained pending. This is reproduced in local development; hosted production behavior has not been established.

Docker inspection showed the installed CLI started Edge Runtime with `--policy=per_worker`. Testing the documented `oneshot` policy also returned HTTP 546, so worker reuse alone does not explain the issue. That experimental configuration change was reverted. Supabase documents both policies in its [local configuration reference](https://supabase.com/docs/guides/local-development/cli/config#edge_runtimepolicy). CPU limits remain unchanged.

Earlier evidence: `.local/ui-verification/journey-three-participants-headed-546.xml` and `journey-three-participants-headed-546-report/`. Reducing browser overhead to three processes and five isolated contexts allowed an earlier full run to pass in 9.8 minutes, but did not establish a registration-side fix.

The follow-up diagnostic reproduced worker hard-limit termination before Auth verification completed. A soft-limit warning appeared before the handler's entry marker; the handler reached client construction at 46 ms but never reached the marker after `auth.getUser`. This places the exhausted budget in startup/client work, before form validation, ticket hashing or registration SQL. Temporary logs contained stage names and elapsed times only and were removed. Captured output is `registration-546-diagnostic.md` in the evidence directory.

A soft-limit warning followed by retirement after a successful response is different from hard-limit cancellation returning HTTP 546. Supabase describes that worker-draining behavior in its [resource-limit explanation](https://supabase.com/kb/troubleshooting/edge-function-546-error-response). Validation checks the HTTP outcome and completed registration rather than treating every retirement warning as a failed request.

Registration imported the full Supabase SDK even though it only uses Auth verification and PostgREST. That import also loaded Realtime, Phoenix, Storage, Functions and Iceberg code, and constructed a browser-style session client for every server request. The fix uses the same-version official Auth and PostgREST clients through [createRegistrationAdmin](../supabase/functions/registration/admin.ts). It verifies the explicit caller token with Auth, keeps database calls on service credentials, and skips unused session initialization, persistence, URL detection and token refresh. The locked dependency graph falls from 11 packages to 5. CPU limits, normal worker policy, validation, rate limits, hashes, idempotency and bounded collision retries are retained.

Post-fix validation:

- Four transport-contract tests verify caller rejection, Auth/database credential separation, database error codes and recovery lookup behavior. Together with existing registration SQL, schema and ticket tests, **23 tests passed**.
- **18/18** registrations passed with `oneshot` temporarily forcing a fresh worker per request. Six baseline control requests also passed, consistent with the intermittent symptom. Median aggregate container CPU per request fell from **546.5 ms to 443.5 ms**; these are diagnostic measurements on this host, not per-worker profiler readings or a universal performance guarantee. The fixed run's maximum was 1196 ms, including a first-sample graph-reload outlier. JSON measurements are `registration-546-baseline-cold.json` and `registration-546-fixed-cold.json` in the evidence directory.
- Desktop/mobile **FLOW-001 both passed**, covering registration, recovery into another browser, rotated ticket access and check-in. Evidence: `registration-546-recovery.xml` and `registration-546-recovery-report/`.
- The normal `per_worker` runtime configuration was restored before the full visible journey. No policy or CPU-limit configuration change is included in the fix. **JOURNEY-001 passed in 9.3 minutes**, with 150 ms action delay, 500 ms stage pauses and a 5000 ms final hold. All three registrations returned successful responses; the journey completed check-in, team/operator setup, all five mission approvals with 190 Lentera, quizzes, both ranking announcements, three keepsake downloads and scheduled event closure. Evidence: `registration-546-fixed-journey.xml` and `registration-546-fixed-journey-report/`.
- The retained `registration-546-fixed-runtime.log` has no hard-limit or worker-cancellation lines during the complete journey. Edge type checks, repository test type checks, formatting and whitespace checks passed. No hosted deployment or physical-device verification is claimed.

## UI-BUG-009: required quiz cannot retry a failed first-question start

REQ-003 reproduced this with a transient failure from `play_required_quiz` on the initial `start` action. An alert appeared, but the question card stayed on “Menyiapkan soal...” and never offered Lanjut. Refetching the unchanged snapshot did not recover it: the card's guard correctly prevented repeated automatic starts, while its explicit retry control needed an error value the parent had omitted.

[RequiredQuizPage](../src/features/quiz/RequiredQuizPage.tsx) now passes the mutation error into the shared question card. The card exposes its existing explicit retry button and clears the error after a successful start. The parent only renders a separate error when no current card exists, avoiding duplicate alerts. Automatic retry loops, timer resets and scoring changes are not introduced.

The new component regression in [requiredQuiz.test.tsx](../src/features/quiz/requiredQuiz.test.tsx) failed before the fix and now passes, verifying exactly one automatic start and one explicit retry. The combined required/personal quiz component suite passes all 18 tests. Before-fix browser screenshots/video/trace are retained in `.local/ui-verification/required-quiz-start-before/`; `required-quiz-start-before.xml` includes the failing REQ-003 case. Other failures in that initial run were test locator mistakes corrected to use accessible textbox roles, not application defects.

REQ-003 passed across Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit. All 45 new scenario/project checks passed. The wider quiz matrix initially passed 84/85; an existing mobile WebKit deadline case failed during initial page navigation with “Failure when receiving data from the peer”, then passed a targeted rerun. That transport failure occurred before application state was loaded and is recorded separately from this product defect in [verification](UI-AUTOMATION-VERIFICATION.md).

## UI-BUG-010: group-photo permission refresh retains a stale privileged draft

PHOTO-008 selects a group photo, then receives a memory snapshot that revokes `canUploadGroup`, as can happen after operator replacement. The group option disappears, but the existing file/preview and enabled Save control remain. The native select can appear to show Foto pribadi while React still holds the old `group` kind. This is a client-state defect; it does not establish a bypass of the server's group-upload authorization.

[PhotoUpload](../src/features/memory/PhotoUpload.tsx) now resets the participant photo kind to portrait and clears its file, caption, target and notice when a refreshed snapshot removes group-upload permission. It closes an open camera and remounts the file input. It does not reset an in-flight mutation or weaken backend checks. A newly selected file is submitted as a portrait without a group target. Staff uploads are unaffected.

The component regression in [MemoryPage.test.tsx](../src/features/memory/MemoryPage.test.tsx) failed before the fix and now passes. A second regression verifies that the existing camera callback guard ignores captures completed after camera unmount, preventing a late capture from restoring the cleared draft. Before-fix browser evidence is `.local/ui-verification/photo-permission-before/` and `photo-permission-before.xml`. The browser case advances the controlled response fixture's normal 15-second polling interval rather than assuming a focus event must refetch an already-focused page.

## UI-BUG-011: throttling is mistaken for an unrelated quiz/network problem

FRI-006 and its component regression reproduced `RATE_LIMITED` during an acquaintance save. The shared error mapper did not recognize that server code, so the acquaintance dialog displayed “Kuis belum bisa dimuat. Cek internetmu, lalu coba lagi, ya.” The entered data remained recoverable, but the message identified the wrong feature and cause.

[The shared error mapper](../src/features/quiz/api.ts) now gives a feature-neutral message: “Batas percobaan sementara tercapai. Coba lagi nanti, ya.” Limits and server enforcement are unchanged; no automatic retries were added. The new [FriendsPage regression](../src/features/friends/FriendsPage.test.tsx) checks the explanation and preservation of the name and consent checkbox. Before-fix browser evidence is `.local/ui-verification/friend-rate-before/` and `friend-rate-before.xml`.

Both bug regressions passed in Chromium, mobile Chromium, Firefox, WebKit and mobile WebKit. The complete memory/friends matrix passed **95/95** checks in 3.9 minutes. The relevant memory/friends/personal-quiz/required-quiz component suite passed **27 tests**. See [verification](UI-AUTOMATION-VERIFICATION.md) for retained reports and the separate backend privacy checks.

## UI-BUG-012: background memory refresh discards an unsaved photo draft

MEM-003 selects a synthetic photo and enters a caption, then returns HTTP 503 from the normal 15-second memory refresh. The page replaces the entire book with an error paragraph, unmounting PhotoUpload and losing the file, preview and caption. Neither that error nor an initial load error offers an explicit retry button. Before-fix screenshots, video and traces are retained in `.local/ui-verification/memory-refresh-before/` and `memory-refresh-before.xml`.

[MemoryContent](../src/features/memory/MemoryPage.tsx) and [MissionPhotos](../src/features/memory/MissionPhotos.tsx) now share [participant memory loading](../src/features/memory/useParticipantMemory.tsx). Both retain the existing form on transport errors and temporary HTTP 408/429/5xx failures, explain that the refresh failed and offer an explicit retry. An initial failure still requires a successful snapshot before showing any book. Access denial, other client errors and invalid snapshots hide cached content and discard the draft. Once access has been denied, a later failed connection cannot redisplay the cached book; only a successful authorized snapshot restores it. Server authorization and upload limits are unchanged.

The [memory component regressions](../src/features/memory/MemoryPage.test.tsx) cover draft retention, explicit retry, access denial, a subsequent connection failure and successful recovery in both entry points. Both variants failed before their fixes. [API contract tests](../src/features/memory/api.test.ts) distinguish transient transport/server errors from client denials and malformed data. MEM-004 covers denied-access recovery in the browser, while PHOTO-009 covers the photo panel used on tickets and mission pages. Final verification results are recorded in [the verification report](UI-AUTOMATION-VERIFICATION.md).

## UI-BUG-013: newly reissued ticket credentials collapse after attendance refresh

REC-LOCAL-001 reproduced this against Supabase on mobile Chromium. Reissue succeeded and inserted the new code into the DOM, then the participant refresh restored checked-in status and closed the ticket details. The new code and download button became hidden without the user closing them. On mobile WebKit, this also let the test read an empty rendered code between visibility checks, so the later recovery attempt never submitted a new code. This is a visibility race, not evidence that the backend accepted an obsolete credential.

[ParticipantEntry](../src/features/registration/ParticipantEntry.tsx) previously derived the details' open state solely from attendance. Reissue clears and refetches that query, briefly switching the open prop from true to false as attendance arrives. The panel now also opens when the current operation has issued a ticket token. Visitors returning without newly issued credentials retain the existing attendance-based collapsed view, and the native disclosure remains usable.

The delayed-refresh regression in [Ticket.test.tsx](../src/Ticket.test.tsx) failed before the fix and passes afterward. REC-004 holds the same refresh in the browser and requires both the code and download action to remain visible after attendance arrives. The live flow additionally verifies old-code rejection, successful new-code recovery, ownership transfer, one participant row and preserved attendance. Before-fix reports and traces are `.local/ui-verification/ticket-reissue-before/` and `ticket-reissue-before.xml`.

## UI-INV-003: local Edge runtime is stopped while Auth and database remain available

The 27 December journey returned HTTP 503 from registration. Its participant trace contains the gateway response `{"message":"name resolution failed"}`. Docker inspection showed Auth, REST, Kong and the database running while `supabase_edge_runtime_jejak-sahabat` was stopped with exit 255. The request did not reach registration business logic. The build chunk-size warning is informational and does not explain this gateway response.

The local services were restarted and both registration and check-in returned their expected unauthenticated handler response (401 / UNAUTHORIZED). The journey runners now probe both handlers before browser launch, reject hosted API targets and explain that `npm run local:start` must remain running. The check allows up to 15 seconds for a cold handler and distinguishes a timeout from an unreachable gateway. Five node:test cases cover healthy handlers, DNS failure, an unrelated gateway 401, connection failure, hosted-target rejection and timeout reporting.

The original report and participant/admin/display traces are preserved under `.local/ui-verification/journey-503-before/`. Mission-order changes were a separate automation impact: the journey now chooses forms by activity, configures checkpoints in Pengaturan ? Pos Misi 5, drives simulated GPS visits and validates automatic trail scoring. See the journey and verification documents for execution results.
