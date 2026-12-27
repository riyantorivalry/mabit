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

Action delay accepts 0–5000 ms, stage delay 0–30000 ms, and final hold 0–300000 ms. These delays control playback; UI assertions still wait for actual application outcomes. `--help` prints the options.

## Journey and assertions

| Stage            | Participant                                                          | Admin                                                                                                      | Display and persisted checks                                                                          |
| ---------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Fresh event      | Opens registration                                                   | Signs in                                                                                                   | Display account signs in; event has zero participants                                                 |
| Registration     | Completes the real form and downloads the ticket                     | Remains signed in                                                                                          | Registration is persisted                                                                             |
| Check-in         | Ticket reflects attendance                                           | Previews the code and confirms attendance                                                                  | Registered status changes to checked in                                                               |
| Teams            | Becomes the selected team's operator                                 | Creates groups, assigns the participant, selects the operator, creates the care task and launches the game | One active group sets a 133-point target                                                              |
| Five missions    | Completes all five forms and claims the care task                    | Opens each session, checks answers, fills rubric scores, approves and ends the session                     | Display updates after every approval; exactly five submissions/reviews/score entries reach 190 points |
| Finale           | Receives the puzzle fragment and downloads the keepsake card         | Starts the puzzle, completes it and publishes keepsakes                                                    | Display progresses through puzzle and publication; card award is persisted                            |
| Scheduled finish | Activities close with “Acara sudah usai”; keepsakes remain available | Schedules the ending and observes the finished status                                                      | Event becomes `finished`, registration closes, and the published display remains available            |

The test uses three synthetic participants and one active team. All three register, download tickets, check in, join the team and download their own keepsake cards. One participant is the team's mission operator; all three are included in the first mission's attendance checklist. Every business action in this journey is performed through the UI. Fixture event/account creation and read-only persistence assertions use the local backend directly.

Before the finale, the journey also covers:

- **Perkenalan:** each participant opens their own shared introduction code. Participants record a friend's nickname, origin, hobby, likes and dislikes with consent. Counts are 2, 1 and 0; recording the same friend again leaves the count unchanged. Notes persist after reload. Participant and admin rankings show the two participants with recorded introductions in the correct order; the zero-count participant has no ranking row.
- **Personal quiz:** each participant answers three questions from a seeded published theme. Correct and deliberately incorrect answers produce 30, 20 and 10 points. Answers match the visible text because the server randomizes question and option order. The existing curated question bank is used; this stage does not complete every question in the theme. Nine answers are checked in storage, separately from the unchanged 190-point mission ledger.
- **Ranking announcement:** the display shows quiz ranks and scores. Admin hides rankings; both the projector quiz list and participant introduction lists disappear. Announcing results freezes both rankings, restores the lists, closes new introductions and quiz submissions, and opens quiz explanations and correct-answer feedback for all participants. The admin introduction ranking is checked again after announcement.

The projector currently provides quiz rankings. Perkenalan rankings are verified on participant and admin screens; this automation does not add a new projector screen.

Quiz questions keep their real **10-second deadline**. Use an action delay of 1000 ms or less for reliable quiz playback; a large delay can cause a genuine timeout. Stage pauses occur outside timed questions and can be increased independently.

The ending is scheduled through the event editor at minute precision. The test waits for the real deadline and normal event-closing logic, usually another one to three minutes, even at zero action delay. Keep `local:start` running, including its event-clock worker.

After the final hold, the browsers close and fixture cleanup removes only this run's event and generated accounts. Ticket/card downloads and screenshots remain under `test-results/journey/`. Failure reports include a separate trace for each actor.

Open the report:

```powershell
npx.cmd playwright show-report playwright-report/journey
```

Reports contain synthetic ticket/session information and are ignored by Git. Subsequent test runs may replace reports. See [verification results](UI-AUTOMATION-VERIFICATION.md) for retained evidence and [regular execution instructions](UI-AUTOMATION.md) for individual scenarios.
