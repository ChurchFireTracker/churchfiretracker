# Contributing

Thank you for helping keep ChurchFireTracker accurate.

## Code

1. Fork the repository and create a branch.
2. Use Node.js 22 or later.
3. Run `npm install`, then `npm run lint`, `npm run typecheck`, and `npm run build`.
4. Open a pull request against `main`.

Keep the public site limited to published, sourced facts. Do not add placeholder incidents.

## Data corrections and new incidents

Open a GitHub issue with the **Correction** or **New incident** template.

Every data change needs source URLs. Prefer court records, then investigator findings, then official statements, then news reports. Include archive links when they exist.

Do not submit motive speculation. If a source does not support a field, leave that field unchanged or mark the uncertainty in data notes.

History notes and year-built notes are published only when a history source is attached.

## Classification reminders

- Confirmed arson needs an official finding or conviction.
- Suspected arson needs police, fire officials, or prosecutors to say so.
- Accidental needs an official determination.
- Everything else is undetermined.

See `docs/DATA_RULES.md` and the methodology page for the full rules.
