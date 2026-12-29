<div align="center">

# DeadlinePilot

**Make room for what comes next.**

A privacy-first personal workspace for events, deadlines and the hours in between.

[Live workspace](https://grv-dp.web.app/) · [Design notes](DESIGN.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

![License: MIT](https://img.shields.io/badge/License-MIT-242622?style=flat-square)
![Frontend: Vanilla JavaScript](https://img.shields.io/badge/Frontend-JavaScript-E74A25?style=flat-square)
![Planner: Python](https://img.shields.io/badge/Planner-Python-242622?style=flat-square)
![Hosting: Firebase](https://img.shields.io/badge/Hosting-Firebase-E74A25?style=flat-square)

</div>

---

## Overview

DeadlinePilot brings scheduling, deadlines, and actual time into a single architectural workspace. Capture an event in seconds, see its exact position on the daily timeline, and manage past events without losing their history.

| Workspace | What it does |
|---|---|
| **Schedule** | Quick capture, scrollable weeks, live countdowns, event search and filters |
| **Timeline** | 24-hour ruler, layered events, precise hover measurement and event details |
| **History** | Complete, delete, and restore entries |
| **Time plan** | Deterministic allocation of existing preparation estimates |
| **Local workspace** | Import and export private backups without overwriting existing records |

The UI includes original drafting-inspired grid lines, pointer ink reveals, cylindrical date/time wheels, and subtle navigation transitions. Overlapping events are allowed.

## Getting started

Requires Python 3.10+ and Node.js for frontend tests. No API key or account is required.

```sh
git clone https://github.com/gauravkangale/DeadlinePilot.git
cd DeadlinePilot
python3 server.py
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). Set `PORT` if you want another port.

### Architecture

```text
Browser workspace
├── Schedule / Timeline / History / Time plan
├── Local storage + validated JSON backups
└── Deterministic planner
    ├── Python (local server and CLI)
    └── JavaScript (Firebase static build)
```

Firebase serves a static build. The local server and CLI retain the Python planner; the hosted workspace needs no external AI service. The original authorized Fly Sprites integration is separate and not used by the static application.

## Development & verification

```sh
python3 -m unittest -v
node test_timeline.js
node test_backup.js
python3 firebase/test_planner.py
python3 firebase/build.py
```

The build outputs static files in `firebase/public`; generated files and credentials remain excluded from Git.

## Privacy & security

Events are stored in the current browser, not a cloud database. JSON backups can be saved and restored locally, and existing event IDs are never overwritten during import. The hosted release uses restrictive security headers and no external API credentials or third-party frontend scripts.

See [SECURITY.md](SECURITY.md) for responsible vulnerability reporting.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, test requirements and contribution guidelines.

## License

Distributed under the **[MIT License](LICENSE)**. Copyright © 2026 Gaurav Kangale.

---

<div align="center">

Designed and built by [Gaurav Kangale](https://grvua.me/).

</div>
