# Watch an event from registration to its scheduled finish

This runner opens **five isolated Chromium windows in three browser processes at the same time**: three participants, Admin and Display. The three participant contexts share one browser process; Admin and Display each use their own browser process. All five contexts have separate cookies, storage and credentials. It creates a fresh synthetic event and accounts in local Supabase; existing events and data are preserved.

Start Docker Desktop and the local services in one terminal:

```powershell
npm.cmd run local:start
```

In another terminal, run the visible journey:

```powershell
npm.cmd run test:ui:journey -- --slow-mo 300 --step-delay 1000 --hold 15000
```

Wait for **Aplikasi siap** and keep the services terminal running. The runner checks registration and check-in handlers before launching browsers. HTTP 503 with `name resolution failed` means the gateway cannot resolve the stopped Edge runtime; starting only the database/Auth gateway is insufficient.

If the local frontend is already using port 5174, reuse that verified local server:

```powershell
npm.cmd run test:ui:journey -- --use-dev-server --slow-mo 300 --step-delay 5000 --hold 15000
```

Without this option the runner starts its own production preview on port 5174. The journey rejects API requests outside its isolated local backend. Controlled-response browser suites can use a different preview port with `$env:UI_TEST_PORT='5176'`; live-backend tests need a frontend origin allowed by the local functions.

All five windows stay open throughout the run. Some windows may overlap; resize or reposition them to suit your monitor. The window titles identify the roles. Terminal output names each stage, and the HTML report includes screenshots of all five screens after each stage.

## Speed controls

| Option              | Meaning                                                      | Default         |
| ------------------- | ------------------------------------------------------------ | --------------- |
| `--slow-mo 300`     | Delay browser actions by 300 milliseconds                    | 250 ms          |
| `--step-delay 1000` | Pause for one second after each major stage                  | 750 ms          |
| `--hold 15000`      | Keep the final screens visible for 15 seconds before cleanup | 10 seconds      |
| `--headless`        | Run the same five browsers without visible windows           | Visible windows |

For a slower walkthrough:

```powershell
npm.cmd run test:ui:journey -- --slow-mo 700 --step-delay 2000 --hold 60000
```

For fast verification:

```powershell
npm.cmd run test:ui:journey -- --headless --slow-mo 0 --step-delay 0 --hold 0
```

Action delay accepts 0–5000 ms, stage delay 0–30000 ms, and final hold 0–300000 ms. These delays control playback; UI assertions still wait for actual application outcomes. The overall test budget includes action delay, stage pauses and the final hold. `--help` prints the options.

## Current mission order

| Mission | Activity | Scoring |
| --- | --- | --- |
| 1 | Kita Punya Kesamaan | Admin approval, 30 Lentera |
| 2 | Tujuh Poin Ilmu | Seven numbered lessons, admin approval, 40 Lentera |
| 3 | Jembatan Amanah | Admin approval, 40 Lentera |
| 4 | Kebaikan yang Menggerakkan | Claim an available care task, admin approval, 30 Lentera |
| 5 | Jejak Pesan Terpisah | Four GPS checkpoints, return to majlis, order the cards; automatic 50 Lentera |

Checkpoint configuration is under **Pengaturan ? Pos Misi 5**. The journey saves a synthetic main route through the UI before opening the trail. GPS positions are emulated in Chromium; the application and actual database validate the two fresh readings per checkpoint. The puzzle order is Sambut ? Dengar ? Sepakati ? Bergerak. Physical GPS accuracy and outdoor route suitability remain manual checks.

Automation chooses forms by the mission's activity rather than assuming that care is always Mission 5 or knowledge is always Mission 3. Existing events using the legacy mission order remain supported by the activity fallback.

## Journey and assertions

| Stage            | Participant                                                          | Admin                                                                                                      | Display and persisted checks                                                                          |
| ---------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Fresh event      | Opens registration                                                   | Signs in                                                                                                   | Display account signs in; event has zero participants                                                 |
| Registration     | Completes the real form and downloads the ticket                     | Remains signed in                                                                                          | Registration is persisted                                                                             |
| Check-in         | Ticket reflects attendance                                           | Previews the code and confirms attendance                                                                  | Registered status changes to checked in                                                               |
| Teams            | Each participant becomes their own team's operator                                 | Creates groups, assigns participants, selects the operator, saves checkpoints and launches the game | Three active groups set a 399-point target                                                              |
| Five missions    | Completes four forms, claims the care task, visits four GPS checkpoints and solves the trail puzzle                    | Opens each session, approves the first four activities and ends all sessions; the trail scores automatically                     | Display updates after each completion; 15 score entries reach 570 points: 190 per team |
| Finale           | Each team claims its own puzzle fragment; all participants download a keepsake card         | Starts the puzzle, completes it and publishes keepsakes                                                    | Display progresses through puzzle and publication; card award is persisted                            |
| Scheduled finish | Activities close with “Acara sudah usai”; keepsakes remain available | Schedules the ending and observes the finished status                                                      | Event becomes `finished`, registration closes, and the published display remains available            |

The test uses three synthetic participants in three different active teams: Sahabat UI in Salman Al-Farisi, Sahabat UI 2 in Abu Bakar Ash-Shiddiq, and Sahabat UI 3 in Umar bin Khattab. Each participant is the sole member and operator of their own team. All three register, download tickets, check in, complete all five activities independently and download their own keepsake cards. Mission 1 checks only the member of the current team. The persisted roster and operators must match this mapping. Each team earns 190 Lentera; the shared total is 570, with 15 score entries. The finale requires three independently claimed fragments, arranges them through the UI using the staff solution, saves the board order and verifies completion before publication. Every business action in this journey is performed through the UI. Fixture event/account creation and read-only persistence assertions use the local backend directly.

Before the finale, the journey also covers:

- **Perkenalan:** each participant opens their own shared introduction code. Participants record a friend's nickname, origin, hobby, likes and dislikes with consent. Counts are 2, 1 and 0; recording the same friend again leaves the count unchanged. Notes persist after reload. Participant and admin rankings show the two participants with recorded introductions in the correct order; the zero-count participant has no ranking row.
- **Personal quiz:** each participant answers three questions from a seeded published theme. Correct and deliberately incorrect answers produce 30, 20 and 10 points. Answers match the visible text because the server randomizes question and option order. The existing curated question bank is used; this stage does not complete every question in the theme. Nine answers are checked in storage, separately from the 570-point mission ledger (190 per team).
- **Ranking announcement:** the display shows quiz ranks and scores. Admin hides rankings; both the projector quiz list and participant introduction lists disappear. Announcing results freezes both rankings, restores the lists, closes new introductions and quiz submissions, and opens quiz explanations and correct-answer feedback for all participants. The admin introduction ranking is checked again after announcement.

This journey verifies quiz rankings on the projector and perkenalan rankings on participant and admin screens.

Quiz questions keep their real **10-second deadline**. Keep action delay below 1000 ms; on busy hosts use 100?300 ms and put longer pauses in --step-delay. A large action delay can cause a genuine question timeout. Stage pauses occur outside timed questions and can be increased independently.

The ending is scheduled through the event editor at minute precision. The test waits for the real deadline and normal event-closing logic, usually another one to three minutes, even at zero action delay. Keep `local:start` running, including its event-clock worker.

After the final hold, the browsers close and fixture cleanup removes only this run's event and generated accounts. Ticket/card downloads and screenshots remain under `test-results/journey/`. Failure reports include a separate trace for each actor.

Open the report:

```powershell
npx.cmd playwright show-report playwright-report/journey
```

Reports contain synthetic ticket/session information and are ignored by Git. Subsequent test runs may replace reports. See [verification results](UI-AUTOMATION-VERIFICATION.md) for retained evidence and [regular execution instructions](UI-AUTOMATION.md) for individual scenarios.
