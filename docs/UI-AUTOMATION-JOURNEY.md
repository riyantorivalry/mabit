# Watch an event from registration to its scheduled finish

This runner opens **three independent Chromium windows at the same time**: Participant, Admin and Display. Each has separate cookies, storage and credentials. It creates a fresh synthetic event and accounts in local Supabase; existing events and data are preserved.

Start Docker Desktop and the local services in one terminal:

```powershell
npm.cmd run local:start
```

In another terminal, run the visible journey:

```powershell
npm.cmd run test:ui:journey -- --slow-mo 300 --step-delay 1000 --hold 15000
```

All three windows stay open throughout the run. They are initially arranged side by side; resize or reposition them to suit your monitor. The window titles identify the roles. Terminal output names each stage, and the HTML report includes screenshots of all three screens after each stage.

## Speed controls

| Option              | Meaning                                                      | Default         |
| ------------------- | ------------------------------------------------------------ | --------------- |
| `--slow-mo 300`     | Delay browser actions by 300 milliseconds                    | 250 ms          |
| `--step-delay 1000` | Pause for one second after each major stage                  | 750 ms          |
| `--hold 15000`      | Keep the final screens visible for 15 seconds before cleanup | 10 seconds      |
| `--headless`        | Run the same three browsers without visible windows          | Visible windows |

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

The test uses one synthetic participant and one active team. Every business action in this journey is performed through the UI. Fixture event/account creation and read-only persistence assertions use the local backend directly.

The ending is scheduled through the event editor at minute precision. The test waits for the real deadline and normal event-closing logic, usually another one to three minutes, even at zero action delay. Keep `local:start` running, including its event-clock worker.

After the final hold, the browsers close and fixture cleanup removes only this run's event and generated accounts. Ticket/card downloads and screenshots remain under `test-results/journey/`. Failure reports include a separate trace for each actor.

Open the report:

```powershell
npx.cmd playwright show-report playwright-report/journey
```

Reports contain synthetic ticket/session information and are ignored by Git. Subsequent test runs may replace reports. See [verification results](UI-AUTOMATION-VERIFICATION.md) for retained evidence and [regular execution instructions](UI-AUTOMATION.md) for individual scenarios.
