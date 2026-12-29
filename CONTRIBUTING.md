# Contributing to DeadlinePilot

Thank you for helping improve DeadlinePilot.

## Getting started

1. Fork the repository and clone your fork.
2. Create a branch for the change: `git switch -c feature/short-description`.
3. Run `python3 server.py` and try the affected workflow.
4. Keep the drafting UI consistent, responsive, keyboard-accessible, and usable with reduced motion.

## Before opening a pull request

Run the checks below from the repository root:

```sh
node --check app.js
node test_timeline.js
node test_backup.js
python3 -m unittest -v
python3 firebase/test_planner.py
python3 firebase/build.py
git diff --check
```

Use synthetic event data in screenshots and tests. Do not commit keys, personal calendars, backup files, generated builds, or private links. Explain the problem, the proposed change, and how it was verified. Keep unrelated formatting and redesigns out of a focused pull request.

## Reporting issues

Open a repository issue for ordinary bugs or feature ideas; include reproduction steps, browser and OS, and the expected behavior. Report potential vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

Contributions are licensed under the [MIT License](LICENSE).
