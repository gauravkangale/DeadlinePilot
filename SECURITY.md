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

- Hosted event data is stored in Firestore under the verified Google account UID; the preview and hosted site share Firestore, and guest data stays in browser storage until sign-in. A pre-migration private SQLite backup may remain on the Mac. Owner-only rules deny unauthenticated and cross-account reads and writes. Avoid sharing exported JSON backups; they may contain sensitive event information.
- Backup imports validate the format and merge only missing IDs.
- Hosted static files use restrictive Content Security Policy, with the Google sign-in and Firestore endpoints explicitly allowed.
- Keep API credentials server-side; never place secrets in JavaScript bundles or Git. The browser Firebase configuration is public client configuration, not a privileged credential.
- Hosted account data is available to the same signed-in Google account. Legacy browser-local records are never automatically read or transferred; new guest data merges into the verified selected account on sign-in. the separate legacy recovery page exports only on explicit request.

Thank you for helping keep DeadlinePilot safe.
