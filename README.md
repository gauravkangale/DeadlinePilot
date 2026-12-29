# DeadlinePilot

**Make time count.** A private personal planning agent built during Fly.io Hack-mas 2026. For students, makers, and open-source contributors who have more deadlines than available hours.

DeadlinePilot turns estimates, due dates, priority, and an evening time budget into a concrete schedule. It reports work that cannot fit before its deadline instead of pretending everything can be completed. Cohere, via the Fly Sprites connector, provides advisory triage based only on the computed plan.

## Quick start

Python 3.10+; no additional dependencies.

```sh
python3 -m unittest -v
python3 agent.py sample.json --hours 3 --days 21 --now 2026-12-29T16:00:00+05:30
python3 server.py
```

Open http://127.0.0.1:8080. Try the prefilled conflicting deadlines, adjust time budget, then regenerate. Enter unique task names and timezone-aware dates. Slots begin at 17:00 in the specified offset. The planner takes whole-hour work blocks and schedules earliest deadlines first, prioritizing higher priority when deadlines tie.

## Fly Sprites

Deploy all source files into a Sprite directory. Configure its authenticated HTTP service to run `python3 server.py` with `HOST=0.0.0.0` and `PORT=8080`. Keep the default Sprite authentication; never expose the connector endpoint to unauthenticated users.

Create and grant a Cohere connector only to this Sprite if you want optional AI recommendations. No API key is needed in files or environment variables. The program uses the Sprite gateway discovery command; the gateway owns the credential. The standard Cohere model `command-a-03-2025` is selected. It sends anonymized task numbers, allocation, conflict counts, and timing facts, not task titles. The UI displays local task-key mapping for readability. Model advice never changes the deterministic schedule. It is opt-in, uses a token cap and a server-side request throttle, and gracefully fails without disrupting planning.

```sh
python3 agent.py sample.json --hours 3 --days 21 --now 2026-12-29T16:00:00+05:30 --explain
```

## Demo

1. Start with three sample deadlines. The shortfall is explicitly shown.
2. Change available hours and generate a revised plan; the agenda and progress metrics update.
3. Select Ask Cohere to get practical next steps through the authorized Sprite connector.
4. See which work still needs a scope reduction or deadline extension. Nothing is silently rescheduled, and no messages or calendar edits are sent.

Security: same-origin JSON requests, bounded payloads, no file uploads or third-party frontend scripts, no credentials in code, no storage of user task details, readable reduced-motion mode, and no autonomous purchases or messaging. Keep the Sprite spend limit in place.

License: MIT.
