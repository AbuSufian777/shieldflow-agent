# Changelog

All notable changes to ShieldFlow Agent. Dates are Asia/Dhaka.

## Unreleased
- Cycle 3: workflow 04 form-to-sheet intake guard (validation, honeypot + spam score, duplicate guard, quarantine for human review, sheet-row payload with placeholder id).
- Cycle 3: standalone `scripts/validate-workflows.js` for checking edited workflows before import or sharing.
- Cycle 3: README support note (workflow name + steps to reproduce, never real tokens or personal data), four-workflow wording, diagram, and comparison table.
- Cycle 3 audit round 4: bug template lists workflow 04, PR template runs the validator, example booking dates moved forward with a future-date note, digest counter comment corrected, and tests check relative doc links.
- Cycle 3 audit round 3: appointment validation rejects invalid/past start times and out-of-range durations, next-slot suggestions are checked against confirmed bookings, validator labels outside-repo files cleanly, and logic tests cover these edge cases.
- Cycle 3 audit round 2: fixed stale 'pair' wording in SECURITY.md, booking webhook path in curl examples, CI + contributing now run the validator, workflow 04 duplicate guard stores only a hashed fingerprint, workflow 01 prunes its rate-limit store, workflows 01/02 increment daily counters with an honest shared-store note for the digest, and logic tests now execute Code nodes.
- Cycle 3: setup guide now covers workflows 03 and 04; architecture, FAQ, and troubleshooting cover the intake guard; form examples added to sample payloads and curl examples.
- Workflow 03: daily digest & health-check agent (English/Bangla digest, placeholder + error-spike alerts).
- Docs: troubleshooting guide and FAQ.
- Repo hygiene: `.gitignore`, issue templates, pull-request template.
- README: diagram section, feature checklist, three-workflow wording.
- Tests: coverage for workflow 03 and the new repo files.

## 2026-12-18 — first release
- Workflow 01: Messenger & Telegram scam-link guard (rate limit, dedupe, risk score, human handoff).
- Workflow 02: smart appointment & reminder agent (validation, conflict check, cancel/reschedule).
- Architecture, setup, security, and contributing docs; CI running the structural tests.
