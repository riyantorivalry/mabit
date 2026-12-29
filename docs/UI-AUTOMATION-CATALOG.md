# UI automation scenario catalogue

Generated with npm run ui:catalog. Each row is a discovered scenario; the test source contains prerequisites, steps and expected assertions. Discovery is not evidence of a passing run. Execution results are in Playwright/JUnit reports.

| Scenario | Layer | Source |
|---|---|---|
| A11Y-friends scans the loaded participant screen | Browser integration | [accessibility/accessibility.smoke.spec.ts:4](../tests/ui/specs/accessibility/accessibility.smoke.spec.ts) |
| A11Y-required-quiz scans the loaded participant screen | Browser integration | [accessibility/accessibility.smoke.spec.ts:4](../tests/ui/specs/accessibility/accessibility.smoke.spec.ts) |
| A11Y-memories scans the loaded participant screen | Browser integration | [accessibility/accessibility.smoke.spec.ts:4](../tests/ui/specs/accessibility/accessibility.smoke.spec.ts) |
| A11Y-capsule scans the loaded participant screen | Browser integration | [accessibility/accessibility.smoke.spec.ts:4](../tests/ui/specs/accessibility/accessibility.smoke.spec.ts) |
| VIS-001 reduced-motion mobile layout keeps form within viewport | Browser integration | [accessibility/accessibility.smoke.spec.ts:21](../tests/ui/specs/accessibility/accessibility.smoke.spec.ts) |
| AGENDA-001 CSV import remains a draft until reviewed and saved | Browser integration | [administration/content.smoke.spec.ts:37](../tests/ui/specs/administration/content.smoke.spec.ts) |
| AGENDA-002 invalid and oversized CSV files preserve the existing draft | Browser integration | [administration/content.smoke.spec.ts:104](../tests/ui/specs/administration/content.smoke.spec.ts) |
| FEED-ADMIN-001 reviewing the last pending item on page two returns to a populated page | Browser integration | [administration/content.smoke.spec.ts:143](../tests/ui/specs/administration/content.smoke.spec.ts) |
| FEED-ADMIN-002 changed feedback is refreshed before a second review attempt | Browser integration | [administration/content.smoke.spec.ts:194](../tests/ui/specs/administration/content.smoke.spec.ts) |
| AUTH-002 staff phone login normalizes the number and rejected login preserves the identifier | Browser integration | [administration/content.smoke.spec.ts:243](../tests/ui/specs/administration/content.smoke.spec.ts) |
| EVENT-003 editing the current event refreshes the dashboard title and staff header | Browser integration | [administration/events.smoke.spec.ts:6](../tests/ui/specs/administration/events.smoke.spec.ts) |
| EVENT-004 a schedule conflict preserves edits and requires reviewing the new version | Browser integration | [administration/events.smoke.spec.ts:48](../tests/ui/specs/administration/events.smoke.spec.ts) |
| EVENT-005 deleting another event requires its exact slug and supports cancellation | Browser integration | [administration/events.smoke.spec.ts:94](../tests/ui/specs/administration/events.smoke.spec.ts) |
| EVENT-006 archived events display their state and have no schedule-edit action | Browser integration | [administration/events.smoke.spec.ts:133](../tests/ui/specs/administration/events.smoke.spec.ts) |
| EVENT-007 denied clipboard access offers the correct registration link for manual copying | Browser integration | [administration/events.smoke.spec.ts:155](../tests/ui/specs/administration/events.smoke.spec.ts) |
| GAME-001 keeps mission controls disabled until their reviewed snapshot refresh completes | Browser integration | [administration/game-controls.smoke.spec.ts:3](../tests/ui/specs/administration/game-controls.smoke.spec.ts) |
| GAME-002 allows a failed mission command to retry with the same request identity | Browser integration | [administration/game-controls.smoke.spec.ts:74](../tests/ui/specs/administration/game-controls.smoke.spec.ts) |
| GAME-003 changing the team filter during a save does not strand mission controls | Browser integration | [administration/game-navigation.smoke.spec.ts:3](../tests/ui/specs/administration/game-navigation.smoke.spec.ts) |
| INV-001 issue, renew and revoke an invitation updates its share link and history | Browser integration | [administration/invitations.smoke.spec.ts:13](../tests/ui/specs/administration/invitations.smoke.spec.ts) |
| INV-002 failed issue retains recoverable inputs and accepted invitations have no renewal action | Browser integration | [administration/invitations.smoke.spec.ts:91](../tests/ui/specs/administration/invitations.smoke.spec.ts) |
| INV-003 a failed revocation retains the active share until explicit retry succeeds | Browser integration | [administration/invitations.smoke.spec.ts:139](../tests/ui/specs/administration/invitations.smoke.spec.ts) |
| ROSTER-003 pagination and filters clear selection and return to the first page | Browser integration | [administration/roster-actions.smoke.spec.ts:4](../tests/ui/specs/administration/roster-actions.smoke.spec.ts) |
| ROSTER-004 deactivation requires confirmation and reactivation restores attendance | Browser integration | [administration/roster-actions.smoke.spec.ts:58](../tests/ui/specs/administration/roster-actions.smoke.spec.ts) |
| TEAM-001 full destinations are disabled and assignment can be removed explicitly | Browser integration | [administration/roster-actions.smoke.spec.ts:110](../tests/ui/specs/administration/roster-actions.smoke.spec.ts) |
| TEAM-002 a roster version conflict preserves the draft and requires a newly reviewed dialog | Browser integration | [administration/roster-actions.smoke.spec.ts:168](../tests/ui/specs/administration/roster-actions.smoke.spec.ts) |
| TEAM-003 automatic allocation is cancellable and preserves existing membership | Browser integration | [administration/roster-actions.smoke.spec.ts:219](../tests/ui/specs/administration/roster-actions.smoke.spec.ts) |
| TEAM-004 creation validates capacity and recovers from duplicate group names | Browser integration | [administration/roster-actions.smoke.spec.ts:266](../tests/ui/specs/administration/roster-actions.smoke.spec.ts) |
| ROSTER-open-restored session activates participant Detail without forced input | Browser integration | [administration/roster.smoke.spec.ts:7](../tests/ui/specs/administration/roster.smoke.spec.ts) |
| ROSTER-open-password login activates participant Detail without forced input | Browser integration | [administration/roster.smoke.spec.ts:7](../tests/ui/specs/administration/roster.smoke.spec.ts) |
| STAFF-Daftar peserta opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Check-in opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Kelompok peserta opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Misi & Lentera opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Penilaian opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Kuis pribadi opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Kuis wajib opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Rekap kenalan opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Buku Kenangan opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Sesi Penutup opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Kritik dan saran opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Kelola Panitia opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Undangan Panitia opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Susunan acara opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| STAFF-Pos Misi 5 opens its administrative destination | Browser integration | [administration/staff.smoke.spec.ts:21](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| EVENT-002 creation converts WIB entry to UTC independently of browser timezone | Browser integration | [administration/staff.smoke.spec.ts:40](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| FIN-001 capsule publication requires explicit confirmation and override reason | Browser integration | [administration/staff.smoke.spec.ts:75](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| FIN-002 keeps controls disabled until the reviewed snapshot refresh completes | Browser integration | [administration/staff.smoke.spec.ts:121](../tests/ui/specs/administration/staff.smoke.spec.ts) |
| FEED-001 optional feedback supports suggestion-only entry and restores focus | Browser integration | [feedback/feedback.smoke.spec.ts:2](../tests/ui/specs/feedback/feedback.smoke.spec.ts) |
| FEED-002 cancellation sends no mutation and restores keyboard focus | Browser integration | [feedback/feedback.smoke.spec.ts:31](../tests/ui/specs/feedback/feedback.smoke.spec.ts) |
| PUSH-001 missing configuration is explained without requesting permission | Browser integration | [feedback/feedback.smoke.spec.ts:49](../tests/ui/specs/feedback/feedback.smoke.spec.ts) |
| CAP-001 @P0 capsule stays private until publication | Browser integration | [finale/keepsakes.smoke.spec.ts:3](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| CAP-002 published card downloads a 2000x1320 PNG before any survey | Browser integration | [finale/keepsakes.smoke.spec.ts:18](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| MEM-001 locked book allows preparing photos without exposing PDF | Browser integration | [finale/keepsakes.smoke.spec.ts:48](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| MEM-002 published book invokes print and supports print media | Browser integration | [finale/keepsakes.smoke.spec.ts:64](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| DIS-001 projector hides stale scores in quiet mode | Browser integration | [finale/keepsakes.smoke.spec.ts:97](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| DIS-002 projector supports explicit manual ranking selection | Browser integration | [finale/keepsakes.smoke.spec.ts:112](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| DIS-004 projector fits the top ten acquaintances on one screen | Browser integration | [finale/keepsakes.smoke.spec.ts:124](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| DIS-003 projector clears old data after authorization fails | Browser integration | [finale/keepsakes.smoke.spec.ts:164](../tests/ui/specs/finale/keepsakes.smoke.spec.ts) |
| FIN-003 issued participant puzzle text remains visible in a narrow window | Browser integration | [finale/puzzle-visibility.smoke.spec.ts:5](../tests/ui/specs/finale/puzzle-visibility.smoke.spec.ts) |
| FIN-004 completed projector puzzle text remains visible in a narrow window | Browser integration | [finale/puzzle-visibility.smoke.spec.ts:31](../tests/ui/specs/finale/puzzle-visibility.smoke.spec.ts) |
| FRI-001 consent is required and saving sends only the entered acquaintance | Browser integration | [friends/friends.smoke.spec.ts:2](../tests/ui/specs/friends/friends.smoke.spec.ts) |
| FRI-002 invalid/self acquaintance displays a recoverable error | Browser integration | [friends/friends.smoke.spec.ts:41](../tests/ui/specs/friends/friends.smoke.spec.ts) |
| FRI-003 hidden ranking does not expose stale leaderboard names | Browser integration | [friends/friends.smoke.spec.ts:60](../tests/ui/specs/friends/friends.smoke.spec.ts) |
| FRI-004 failed acquaintance save preserves the form and allows an explicit retry | Browser integration | [friends/recovery.smoke.spec.ts:8](../tests/ui/specs/friends/recovery.smoke.spec.ts) |
| FRI-005 failed acquaintance save preserves the form and allows an explicit retry | Browser integration | [friends/recovery.smoke.spec.ts:8](../tests/ui/specs/friends/recovery.smoke.spec.ts) |
| FRI-006 failed acquaintance save preserves the form and allows an explicit retry | Browser integration | [friends/recovery.smoke.spec.ts:8](../tests/ui/specs/friends/recovery.smoke.spec.ts) |
| PHOTO-004 full activity quota preserves the draft and supports deletion then retry | Browser integration | [memories/lifecycle.smoke.spec.ts:13](../tests/ui/specs/memories/lifecycle.smoke.spec.ts) |
| PHOTO-005 portrait replacement retains a single latest photo | Browser integration | [memories/lifecycle.smoke.spec.ts:67](../tests/ui/specs/memories/lifecycle.smoke.spec.ts) |
| PHOTO-006 a failed deletion retains its row and can be retried | Browser integration | [memories/lifecycle.smoke.spec.ts:91](../tests/ui/specs/memories/lifecycle.smoke.spec.ts) |
| PHOTO-007 oversized and corrupt images fail before mutation, then a valid selection recovers | Browser integration | [memories/lifecycle.smoke.spec.ts:116](../tests/ui/specs/memories/lifecycle.smoke.spec.ts) |
| PHOTO-008 group upload revocation clears the privileged draft before another save | Browser integration | [memories/lifecycle.smoke.spec.ts:144](../tests/ui/specs/memories/lifecycle.smoke.spec.ts) |
| PHOTO-009 ticket photo uploads preserve their draft through a temporary memory refresh failure | Browser integration | [memories/refresh.smoke.spec.ts:8](../tests/ui/specs/memories/refresh.smoke.spec.ts) |
| MEM-003 transient background failure retains the photo draft and allows explicit recovery | Browser integration | [memories/refresh.smoke.spec.ts:54](../tests/ui/specs/memories/refresh.smoke.spec.ts) |
| MEM-004 access denial hides cached private memories and can recover after authorization returns | Browser integration | [memories/refresh.smoke.spec.ts:95](../tests/ui/specs/memories/refresh.smoke.spec.ts) |
| STORY-001 generated Story downloads a real 1080 by 1920 PNG and regenerates after headline changes | Browser integration | [memories/story.smoke.spec.ts:10](../tests/ui/specs/memories/story.smoke.spec.ts) |
| STORY-share-success validates the file-share path without invoking a native share sheet | Browser integration | [memories/story.smoke.spec.ts:43](../tests/ui/specs/memories/story.smoke.spec.ts) |
| STORY-share-cancel validates the file-share path without invoking a native share sheet | Browser integration | [memories/story.smoke.spec.ts:43](../tests/ui/specs/memories/story.smoke.spec.ts) |
| STORY-share-failure validates the file-share path without invoking a native share sheet | Browser integration | [memories/story.smoke.spec.ts:43](../tests/ui/specs/memories/story.smoke.spec.ts) |
| STORY-002 an unreadable main photo can be replaced with a usable photo for export | Browser integration | [memories/story.smoke.spec.ts:85](../tests/ui/specs/memories/story.smoke.spec.ts) |
| PHOTO-001 invalid format is rejected before any upload mutation | Browser integration | [memories/uploads.smoke.spec.ts:2](../tests/ui/specs/memories/uploads.smoke.spec.ts) |
| PHOTO-002 valid PNG previews and sends compressed image after explicit save | Browser integration | [memories/uploads.smoke.spec.ts:18](../tests/ui/specs/memories/uploads.smoke.spec.ts) |
| PHOTO-003 camera permission denial offers gallery fallback | Browser integration | [memories/uploads.smoke.spec.ts:49](../tests/ui/specs/memories/uploads.smoke.spec.ts) |
| MIS-1 @P0 submits the corresponding mission form without optimistic points | Browser integration | [missions/participant.smoke.spec.ts:33](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-2 @P0 submits the corresponding mission form without optimistic points | Browser integration | [missions/participant.smoke.spec.ts:33](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-3 @P0 submits the corresponding mission form without optimistic points | Browser integration | [missions/participant.smoke.spec.ts:33](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-4 @P0 submits the corresponding mission form without optimistic points | Browser integration | [missions/participant.smoke.spec.ts:33](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-5 @P0 submits the corresponding mission form without optimistic points | Browser integration | [missions/participant.smoke.spec.ts:33](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-006 @P0 retries keep the request ID and preserve the answer draft | Browser integration | [missions/participant.smoke.spec.ts:100](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-007 quiet mode disables a restored draft and hides score | Browser integration | [missions/participant.smoke.spec.ts:129](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| MIS-008 ordinary members see the mission but cannot submit | Browser integration | [missions/participant.smoke.spec.ts:151](../tests/ui/specs/missions/participant.smoke.spec.ts) |
| REV-001 @P0 fixed approval requires observation and sends the selected submission | Browser integration | [missions/review.smoke.spec.ts:4](../tests/ui/specs/missions/review.smoke.spec.ts) |
| REV-002 @P0 rubric bounds block submission and valid fields produce a 32-point approval | Browser integration | [missions/review.smoke.spec.ts:49](../tests/ui/specs/missions/review.smoke.spec.ts) |
| REV-003 @P0 rubric approval can explicitly record zero | Browser integration | [missions/review.smoke.spec.ts:90](../tests/ui/specs/missions/review.smoke.spec.ts) |
| GATE-inactive-quiz blocks an inactive attendee and restores access after reactivation | Browser integration | [navigation/attendance.smoke.spec.ts:8](../tests/ui/specs/navigation/attendance.smoke.spec.ts) |
| GATE-inactive-required-quiz blocks an inactive attendee and restores access after reactivation | Browser integration | [navigation/attendance.smoke.spec.ts:8](../tests/ui/specs/navigation/attendance.smoke.spec.ts) |
| GATE-inactive-friends blocks an inactive attendee and restores access after reactivation | Browser integration | [navigation/attendance.smoke.spec.ts:8](../tests/ui/specs/navigation/attendance.smoke.spec.ts) |
| GATE-inactive-memories retains past-attendance keepsakes but denies a participant who never attended | Browser integration | [navigation/attendance.smoke.spec.ts:32](../tests/ui/specs/navigation/attendance.smoke.spec.ts) |
| GATE-finished-invitation @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-finished-game @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-finished-quiz @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-finished-required-quiz @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-finished-friends @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-archived-invitation @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-archived-game @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-archived-quiz @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-archived-required-quiz @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-archived-friends @P0 closes active participant route | Browser integration | [navigation/routes.smoke.spec.ts:4](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-attendance-quiz @P0 prevents activity before check-in | Browser integration | [navigation/routes.smoke.spec.ts:24](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-attendance-required-quiz @P0 prevents activity before check-in | Browser integration | [navigation/routes.smoke.spec.ts:24](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-attendance-friends @P0 prevents activity before check-in | Browser integration | [navigation/routes.smoke.spec.ts:24](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| GATE-attendance-memories @P0 prevents activity before check-in | Browser integration | [navigation/routes.smoke.spec.ts:24](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| NAV-001 home preserves query and fragment, and unknown route recovers | Browser integration | [navigation/routes.smoke.spec.ts:47](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| REC-001 invalid recovery keeps ownership and displays retryable error | Browser integration | [navigation/routes.smoke.spec.ts:61](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| INV-0 unavailable invitation fails safely | Browser integration | [navigation/routes.smoke.spec.ts:78](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| INV-8 unavailable invitation fails safely | Browser integration | [navigation/routes.smoke.spec.ts:78](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| INV-65 unavailable invitation fails safely | Browser integration | [navigation/routes.smoke.spec.ts:78](../tests/ui/specs/navigation/routes.smoke.spec.ts) |
| QUIZADMIN-001 creates, publishes, edits and hides a bank question | Browser integration | [quizzes/admin.smoke.spec.ts:9](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| QUIZADMIN-002 rejects duplicate options and requires publication source and review | Browser integration | [quizzes/admin.smoke.spec.ts:72](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| QUIZADMIN-003 opened questions freeze their content while hiding remains available | Browser integration | [quizzes/admin.smoke.spec.ts:107](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| QUIZADMIN-004 fixed theme titles remain read-only while description and visibility can change | Browser integration | [quizzes/admin.smoke.spec.ts:140](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| REQADMIN-001 teacher selects exact questions, opens a draft and confirms closure | Browser integration | [quizzes/admin.smoke.spec.ts:171](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| REQADMIN-002 random selection enforces availability and preserves a failed draft for retry | Browser integration | [quizzes/admin.smoke.spec.ts:224](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| REQADMIN-003 final announcement disables new assessments and draft opening | Browser integration | [quizzes/admin.smoke.spec.ts:262](../tests/ui/specs/quizzes/admin.smoke.spec.ts) |
| QUIZ-001 @P0 saves first option, hides feedback and waits for explicit next | Browser integration | [quizzes/quiz.smoke.spec.ts:2](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| QUIZ-002 @P0 expired server deadline survives reload | Browser integration | [quizzes/quiz.smoke.spec.ts:33](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| QUIZ-block-quiet @P0 blocks starting questions | Browser integration | [quizzes/quiz.smoke.spec.ts:62](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| QUIZ-block-missions @P0 blocks starting questions | Browser integration | [quizzes/quiz.smoke.spec.ts:62](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| QUIZ-block-closed @P0 blocks starting questions | Browser integration | [quizzes/quiz.smoke.spec.ts:62](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| QUIZ-003 @P0 read-only review reveals explanation without permitting answers | Browser integration | [quizzes/quiz.smoke.spec.ts:88](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| REQ-001 empty required quiz shows an informative state | Browser integration | [quizzes/quiz.smoke.spec.ts:103](../tests/ui/specs/quizzes/quiz.smoke.spec.ts) |
| REQ-003 @P0 failed first-question start can retry without reloading the page | Browser integration | [quizzes/required-recovery.smoke.spec.ts:4](../tests/ui/specs/quizzes/required-recovery.smoke.spec.ts) |
| REQ-004 @P0 concurrent teacher closure rejects an in-flight answer without adding points | Browser integration | [quizzes/required-recovery.smoke.spec.ts:24](../tests/ui/specs/quizzes/required-recovery.smoke.spec.ts) |
| REQ-002 @P0 persisted required quiz waits for explicit next and retains its score | Browser integration | [quizzes/required.smoke.spec.ts:2](../tests/ui/specs/quizzes/required.smoke.spec.ts) |
| REG-status-false-false @P0 stores only enabled conditional values | Browser integration | [registration/conditional.smoke.spec.ts:5](../tests/ui/specs/registration/conditional.smoke.spec.ts) |
| REG-status-false-true @P0 stores only enabled conditional values | Browser integration | [registration/conditional.smoke.spec.ts:5](../tests/ui/specs/registration/conditional.smoke.spec.ts) |
| REG-status-true-false @P0 stores only enabled conditional values | Browser integration | [registration/conditional.smoke.spec.ts:5](../tests/ui/specs/registration/conditional.smoke.spec.ts) |
| REG-status-true-true @P0 stores only enabled conditional values | Browser integration | [registration/conditional.smoke.spec.ts:5](../tests/ui/specs/registration/conditional.smoke.spec.ts) |
| REG-closed @P0 closed registration offers recovery and no form | Browser integration | [registration/conditional.smoke.spec.ts:50](../tests/ui/specs/registration/conditional.smoke.spec.ts) |
| NAV-retry failed home lookup can be retried | Browser integration | [registration/conditional.smoke.spec.ts:65](../tests/ui/specs/registration/conditional.smoke.spec.ts) |
| REG-001 @P0 invitation, review and correction do not submit prematurely | Browser integration | [registration/registration.smoke.spec.ts:4](../tests/ui/specs/registration/registration.smoke.spec.ts) |
| REG-002 @P0 invalid phone prevents review | Browser integration | [registration/registration.smoke.spec.ts:28](../tests/ui/specs/registration/registration.smoke.spec.ts) |
| EVT-001 @P0 finished event blocks activities and offers keepsakes | Browser integration | [registration/registration.smoke.spec.ts:40](../tests/ui/specs/registration/registration.smoke.spec.ts) |
| AUTH-001 @P0 staff dashboard requires login | Browser integration | [registration/registration.smoke.spec.ts:57](../tests/ui/specs/registration/registration.smoke.spec.ts) |
| REG-003 @P0 registration retry retains its request ID and only claims success after save | Browser integration | [registration/resilience.smoke.spec.ts:3](../tests/ui/specs/registration/resilience.smoke.spec.ts) |
| EVT-003 @P0 an open activity is replaced when the event deadline is reached | Browser integration | [registration/resilience.smoke.spec.ts:40](../tests/ui/specs/registration/resilience.smoke.spec.ts) |
| INV-accept new staff invitation validates password confirmation and removes secret fragment | Browser integration | [registration/resilience.smoke.spec.ts:57](../tests/ui/specs/registration/resilience.smoke.spec.ts) |
| REC-004 reissued credentials stay visible after a delayed checked-in refresh | Browser integration | [registration/ticket.smoke.spec.ts:3](../tests/ui/specs/registration/ticket.smoke.spec.ts) |
| REC-002 an existing participant reissues a missing ticket and retries a failed rotation | Browser integration | [registration/ticket.smoke.spec.ts:53](../tests/ui/specs/registration/ticket.smoke.spec.ts) |
| REC-003 a legacy recovery code can be replaced with a short participant code | Browser integration | [registration/ticket.smoke.spec.ts:89](../tests/ui/specs/registration/ticket.smoke.spec.ts) |
| AUTH-local-facilitator @P0 prevents unauthorized roster access | Local backend | [administration/permissions.local.spec.ts:4](../tests/ui/specs/administration/permissions.local.spec.ts) |
| AUTH-local-unassigned @P0 prevents unauthorized roster access | Local backend | [administration/permissions.local.spec.ts:4](../tests/ui/specs/administration/permissions.local.spec.ts) |
| MEMLOCAL-001 @P0 photo replacement, quota/delete recovery and acquaintance privacy persist across participant sessions | Local backend | [memories/privacy.local.spec.ts:11](../tests/ui/specs/memories/privacy.local.spec.ts) |
| FLOW-003 @P0 five current activities reach 190 with one ledger entry per completion | Local backend | [missions/expedition.local.spec.ts:16](../tests/ui/specs/missions/expedition.local.spec.ts) |
| CON-001 @P0 simultaneous browser approvals produce one score | Local backend | [missions/expedition.local.spec.ts:205](../tests/ui/specs/missions/expedition.local.spec.ts) |
| FLOW-002 @P0 assign team, select operator, submit mission and approve as assigned reviewer | Local backend | [missions/mission.local.spec.ts:9](../tests/ui/specs/missions/mission.local.spec.ts) |
| FLOW-006 @P0 operator replacement rejects a former operator delayed submission and scores the new operator once | Local backend | [missions/operator.local.spec.ts:10](../tests/ui/specs/missions/operator.local.spec.ts) |
| FLOW-005 @P0 reopening a session preserves drafts and lost save responses do not duplicate scores | Local backend | [missions/reopen.local.spec.ts:9](../tests/ui/specs/missions/reopen.local.spec.ts) |
| FLOW-007 @P0 explicit retries after lost committed replies reuse the request and score exactly once | Local backend | [missions/retry.local.spec.ts:57](../tests/ui/specs/missions/retry.local.spec.ts) |
| FLOW-004 @P0 revision preserves answers and correction appends a ledger delta | Local backend | [missions/revision.local.spec.ts:9](../tests/ui/specs/missions/revision.local.spec.ts) |
| TRAIL-LOCAL-001 main routes can be saved before preparation and team overrides reset to the main route | Local backend | [missions/trail.local.spec.ts:6](../tests/ui/specs/missions/trail.local.spec.ts) |
| QUIZLOCAL-001 @P0 bank publication and hiding persist; participant random order and deadline survive reload | Local backend | [quizzes/administration.local.spec.ts:12](../tests/ui/specs/quizzes/administration.local.spec.ts) |
| QUIZLOCAL-002 @P0 teacher exact/random assessment setup and concurrent closure preserve saved scores | Local backend | [quizzes/administration.local.spec.ts:203](../tests/ui/specs/quizzes/administration.local.spec.ts) |
| QUIZLOCAL-003 paced answers save within the real ten-second deadline at 300 ms action delay | Local backend | [quizzes/playback.local.spec.ts:11](../tests/ui/specs/quizzes/playback.local.spec.ts) |
| CON-002 @P0 two browser registrations compete for the final place | Local backend | [registration/capacity.local.spec.ts:4](../tests/ui/specs/registration/capacity.local.spec.ts) |
| FLOW-001 @P0 register, recover in another browser, and confirm attendance | Local backend | [registration/critical.local.spec.ts:4](../tests/ui/specs/registration/critical.local.spec.ts) |
| REC-LOCAL-001 reissue rotates real credentials and old codes cannot transfer ticket ownership | Local backend | [registration/reissue.local.spec.ts:7](../tests/ui/specs/registration/reissue.local.spec.ts) |
| JOURNEY-001 three participants in separate teams complete registration, missions, quiz, perkenalan rankings and the event finale with admin and display browsers | Full event local journey | [journey/full-event.journey.spec.ts:20](../tests/ui/specs/journey/full-event.journey.spec.ts) |

Total distinct scenarios: 167.
