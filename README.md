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

Requires Python 3.10+ and Node.js/npm. The local account preview uses the existing Firebase Google authentication provider; no Calendar or Gmail authorization is requested.

```sh
git clone https://github.com/gauravkangale/DeadlinePilot.git
cd DeadlinePilot
npm ci
npm run build:auth
HOST=127.0.0.1 PORT=8087 python3 server.py
```

Open [http://localhost:8087/](http://localhost:8087/). Click the profile tile and personally choose your Google account. Local preview only: the existing workspace on port 8086 is unchanged.

### Architecture

```text
Browser workspace
├── Schedule / Timeline / History / Time plan
├── Verified Google identity + UID-scoped private SQLite storage
├── Explicit validated JSON backup import/export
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
node test_account_ui.js
python3 firebase/test_planner.py
python3 firebase/build.py
```

The build outputs static files in `firebase/public`; generated files and credentials remain excluded from Git.

## Privacy & security

For this local-only account preview, the API requires a verified Firebase Google identity on every read/write and stores event records under that account UID in a restricted SQLite file on the Mac. Signing out clears the visible schedule and locks the UI; events from the old browser-local workspace are never imported automatically. Export a private JSON backup from the old workspace and explicitly import it after choosing the correct account. Existing records are never overwritten by import. The account preview does not sync event data online.

The static build includes a future Firestore account-storage adapter and local draft owner-only rules in `firestore.rules`. Hosting and database provisioning/rule deployment require a separate explicit release; do not deploy this branch until the database rules have been verified and deployed first. The current hosted release is unchanged. Real Google account consent is performed by the user. Automated tests use synthetic accounts and do not create real accounts.

See [SECURITY.md](SECURITY.md) for responsible vulnerability reporting.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, test requirements and contribution guidelines.

## License

Distributed under the **[MIT License](LICENSE)**. Copyright © 2026 Gaurav Kangale.

---

<div align="center">

Designed and built by [Gaurav Kangale](https://grvua.me/).

</div>
