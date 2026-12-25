# UI automation release and device checks

This checklist records checks that cannot be established by browser emulation or local fixtures. Replace role placeholders with named owners before release. All entries start pending; a checked box requires evidence.

| Check                                                                                                                | Owner role               | Status  | Evidence to record                                                                           |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------- | -------------------------------------------------------------------------------------------- |
| Five consecutive PR/nightly runs are clean; retry-only passes reviewed                                               | Maintainer               | Pending | Five CI run links and commit IDs                                                             |
| Browser regression and local-backend workflow pass for release commit                                                | QA engineer              | Pending | Playwright/JUnit reports                                                                     |
| Android Chrome: QR camera startup, scan, stop/release, denial and manual fallback                                    | Event operator           | Pending | Device/browser versions and result                                                           |
| iPhone Safari: selfie/rear camera, gallery fallback, image preview and upload                                        | QA engineer              | Pending | Device/iOS versions and result                                                               |
| Card PNG and Story downloads open with correct dimensions and private fields absent                                  | QA engineer              | Pending | Synthetic exported files                                                                     |
| Native print/save-to-PDF includes photos, page breaks and no controls                                                | QA engineer              | Pending | Exported PDF on desktop and phone                                                            |
| Mobile staff roster: horizontally scroll to Detail and manually assign a group; verify taps on actual phone          | QA engineer              | Pending | Physical device result; emulated root cause fixed and covered by ROSTER/FLOW-002 regressions |
| Native share sheet succeeds, cancellation leaves page usable, fallback works                                         | QA engineer              | Pending | Device results                                                                               |
| HTTPS push permission/subscribe/unsubscribe, stale subscription, background delivery and eligible notification links | Maintainer + QA engineer | Pending | Synthetic test delivery results                                                              |
| iPhone installed-to-home-screen push setup is understood and verified                                                | QA engineer              | Pending | Installed-app test                                                                           |
| Screen-reader journey: navigation, form errors, dialogs, timers and locked tabs                                      | Accessibility reviewer   | Pending | NVDA/VoiceOver results                                                                       |
| Keyboard-only registration/review and dialog focus restoration                                                       | QA engineer              | Pending | Browser versions and result                                                                  |
| Approve screenshot baselines for important desktop/mobile/projector states                                           | Designer + QA engineer   | Pending | Reviewed baseline files and approval                                                         |
| Projector 1366Ã—768 and 1920Ã—1080: 20 groups, quiet mode, ranking, puzzle, fullscreen and reconnection              | Event operator           | Pending | Projector/browser results                                                                    |
| Staging SPA direct-link refresh, auth refresh, Edge Functions and gateway restrictions                               | Maintainer               | Pending | Authorized staging URL and report                                                            |
| Confirm no unresolved P0/P1 regression or unexplained flaky test                                                     | Maintainer               | Pending | Issue references or sign-off                                                                 |
| Complete remaining browser backlog or explicitly accept individual release exceptions                                | Product owner            | Pending | Reviewed scope decisions                                                                     |

## Commands

Run the deterministic suite:

```powershell
npm.cmd run check:ui
npm.cmd run check:ui:format
npm.cmd run test:ui
```

Run all configured engines after installing them:

```powershell
npx.cmd playwright install chromium firefox webkit
$env:UI_CROSS_BROWSER='1'
npm.cmd run test:ui
Remove-Item Env:UI_CROSS_BROWSER
```

Run the real local suite after starting the existing local services:

```powershell
npm.cmd run local:start
# Another terminal:
npm.cmd run test:ui:local
```

Read-only deployment smoke, only against an authorized target:

```powershell
$env:UI_DEPLOYED_URL='https://YOUR-AUTHORIZED-HOST'
$env:UI_DEPLOYED_SLUG='YOUR-EVENT-SLUG'
npm.cmd run test:ui:deployed
```

The deployed smoke does not register, sign in, check in, or modify an event. Native device tests should use synthetic staging data and approved test accounts.

## Defect handling

Record scenario ID, commit, browser/device, preconditions, expected versus actual behavior, and a trace or screenshot. Treat retry-pass tests as flaky until investigated. Temporary exclusions require an owner, an issue, and an expiry date; excluded critical tests are not passing coverage.
