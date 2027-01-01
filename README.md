<div align="center">

# DeadlinePilot

**Make room for what comes next.**

A privacy-first personal workspace for events, deadlines and the hours in between.

[Live workspace](https://dp.grvua.me/) · [Design notes](DESIGN.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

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
| **History** | Complete, delete, and restore entries; elapsed events stay visible until acted on |
| **Time plan** | Deterministic allocation of existing preparation estimates |
| **Local workspace** | Import and export private backups without overwriting existing records |

The UI includes original drafting-inspired grid lines, pointer ink reveals, cylindrical date/time wheels, and subtle navigation transitions. Overlapping events are allowed.

## Getting started

Requires Python 3.10+ and Node.js/npm. The local development server uses the Firebase Google authentication provider; no Calendar or Gmail authorization is requested.

```sh
git clone https://github.com/gauravkangale/DeadlinePilot.git
cd DeadlinePilot
npm ci
npm run build:auth
HOST=127.0.0.1 PORT=8087 python3 server.py
```

Open [http://localhost:8087/](http://localhost:8087/). Use the planner without signing in. Guest events stay in that browser; sign in with Google to move them into your private cloud workspace. The local preview and hosted site use the same Firebase account storage. An existing authenticated local SQLite workspace migrates once; its original private copy remains on the Mac as a backup.

### Architecture

```text
Browser workspace
├── Schedule / Timeline / History / Time plan
├── Guest browser storage → verified Google identity → UID-scoped Firestore
├── Explicit validated JSON backup import/export
└── Deterministic planner
    ├── Python (local server and CLI)
    └── JavaScript (Firebase static build)
```

Firebase serves a static build. The local server and CLI retain the Python planner; the hosted workspace needs no external AI service. The original authorized Fly Sprites integration is separate and not used by the static application.

## Phase 2 — Ask Pilot
The existing workspace is unchanged. Open **Ask Pilot** to ask general questions, search your own upcoming events and links, spot overlapping events, or draft a new event from text. Use Voice to transcribe a request (supported browsers only; browser speech services may be used), and Read aloud for audible answers. Nothing is added until the user reviews and saves the proposal through Quick Capture.

- Schedule questions default to local lookup. General questions use Cohere with one session-scoped confirmation and only the recent general-chat turns, never saved agenda records. General AI has no live web browsing and cannot verify changing facts. Try the clearly marked sample agenda without saving any events. Local capture accepts explicit ISO dates or today/tomorrow plus a time.
- On the Fly Sprite, the Cohere connector, with one-time confirmation when local interpretation needs help, can match natural-language questions or extract event details from pasted announcements. Requests include the typed question, timezone, and at most 30 relevant upcoming event titles and times (no saved links, notes, account IDs or credentials). The model cannot write events or fetch other accounts; validated results reference the supplied event list or produce a draft. Links are displayed from the actual schedule. No chat history is stored by DeadlinePilot.
- The Sprite connector holds its credentials outside the app; the server validates the allowed gateway and enforces five AI requests per hour with a cooldown. If the connector is unavailable, local lookup and capture remain available.
- External Gmail, calendar and other account integrations are not enabled. This demo does not claim to retrieve unconnected records. The live Phase 1 Firebase deployment is unchanged.
- To run on an authorized Sprite: copy tracked app sources and generated auth bundle into a dedicated directory, then run `HOST=0.0.0.0 PORT=8088 DP_ASSISTANT_CONNECTOR=1 python3 server.py` as a private service. Keep billing caps and connector policies intact.

Run the assistant-specific checks with `node test_assistant.cjs` (local timezone set to Asia/Kolkata for the sample) and `python3 -m unittest test_assistant_api`.

## Development & verification

```sh
python3 -m unittest -v
node test_timeline.js
node test_backup.js
node test_account_ui.js
node test_cloud_sync.mjs
node test_elapsed.js
node test_event_action.js
node test_motion.js
node test_theme.js
node test_cursor.js
node test_picker_choices.js
python3 firebase/test_planner.py
python3 firebase/build.py
```

The build outputs static files in `firebase/public`; generated files and credentials remain excluded from Git.

## Privacy & security

The hosted workspace stores events in Cloud Firestore under the signed-in Google account's UID. Owner-only rules require verified Google identity for every access; other accounts and signed-out visitors cannot read or change the schedule. Guest mode uses browser-local storage and never writes to Firestore until sign-in. Sign-in merges missing guest events without overwriting existing cloud records, then removes the guest copy after success. Signing out clears the visible private cloud schedule and opens the local guest workspace. No Calendar or Gmail access is requested for Google sign-in.

Previous legacy browser-local events are not read automatically; only events created using the new guest workspace are synced on sign-in. On the same browser and original site, open [legacy backup](https://dp.grvua.me/legacy-backup.html) (or [Firebase-domain legacy backup](https://grv-dp.web.app/legacy-backup.html)), download your private JSON, then sign in and deliberately import it through Local Workspace. Existing authenticated preview events migrate once to the same Google account, retaining the local backup. The import preserves existing event IDs.

The hosted release runs on Firebase's no-cost Spark plan. Deploy the restrictive Firestore rules before Hosting, and only from the intended project. Real Google account consent is performed by the user.


### Newsletter

The local Python server includes a double-opt-in newsletter with an HTML confirmation template, owner-only broadcast CLI, and separate subscriber storage. Gmail app-password setup is performed locally by the owner; credentials and subscriber data stay outside Git. The Firebase static edition uses a free Google Apps Script web app for public signup, double opt-in and unsubscribe. A private owner spreadsheet displays subscriber counts by date and offers preview/confirmed broadcast controls. See [newsletter setup](newsletter-cloud/README.md).

See [SECURITY.md](SECURITY.md) for responsible vulnerability reporting.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, test requirements and contribution guidelines.

## License

Distributed under the **[MIT License](LICENSE)**. Copyright © 2026 Gaurav Kangale.

---

<div align="center">

Designed and built by [Gaurav Kangale](https://grvua.me/).

</div>
