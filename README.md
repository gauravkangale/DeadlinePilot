# DeadlinePilot

**Make room for what comes next.** A privacy-first personal event workspace built during Fly.io Hack-mas 2026.

[Open DeadlinePilot](https://grv-dp.web.app/) · [Design notes](DESIGN.md)

## Features

- Quick capture: event name, start and optional end time, link, and location.
- A scrollable weekly agenda and a layered 24-hour timeline with precise hover measurement.
- Completion, deletion, and restoration history; overlapping events are allowed.
- Inline date and time selection, scrollable 3D reels, live clock, and architectural micro-interactions.
- Browser-local event storage, private JSON backup export, and validated additive backup import with duplicate detection.
- Optional deterministic time planning for existing events with preparation estimates. No AI or external sync is needed to use the hosted workspace.

## Run locally

Python 3.10+, no extra Python dependencies. Node.js is used for JavaScript tests.

```sh
python3 server.py
```

Open http://127.0.0.1:8080 (or set `PORT` to choose another port).

## Verification

```sh
python3 -m unittest -v
node test_timeline.js
node test_backup.js
python3 firebase/test_planner.py
python3 firebase/build.py
```

The static build is generated in `firebase/public`, using the same interface and an offline JavaScript planner. The Python CLI remains available:

```sh
python3 agent.py sample.json --hours 3 --days 21 --now 2026-12-29T16:00:00+05:30
```

The original authenticated Fly Sprites backend supports optional Cohere advisory triage through its explicitly authorized connector, separate from the static hosted interface.

## Privacy

The hosted site stores event records in the current browser only. Exported backups are private JSON files; importing is local, validates the file, and never replaces existing IDs. No third-party frontend scripts, cloud database, automatic sync, or API credentials are included in the static build.

License: MIT.
