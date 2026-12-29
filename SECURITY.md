# Security policy

## Supported versions

Security fixes target the latest release of DeadlinePilot. Other branches or experiments may not include the latest fixes.

## Reporting a vulnerability

Please report security concerns privately using [GitHub private vulnerability reporting](https://github.com/gauravkangale/DeadlinePilot/security/advisories/new), if enabled. If that option is unavailable, contact the maintainer via the contact link on [grvua.me](https://grvua.me/). Do not include API keys, real calendar data, or credentials in public issues.

Include:
- Affected version, browser and OS.
- Clear reproduction steps using synthetic records where possible.
- Expected and observed behavior, potential impact, and any suggested mitigation.

Allow reasonable time for investigation and a fix before disclosing details publicly.

## Security and privacy boundaries

- Event data lives in browser-local storage. Avoid sharing exported JSON backups; they may contain sensitive event information.
- Backup imports validate the format and merge only missing IDs.
- Hosted static files use restrictive Content Security Policy and no external frontend script providers.
- Keep API credentials server-side; never place secrets in JavaScript bundles or Git.
- No automatic cloud sync or account transfer is implemented in the hosted workspace.

Thank you for helping keep DeadlinePilot safe.
