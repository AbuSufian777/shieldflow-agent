# 🛡️ ShieldFlow Agent

**Check the link before you click. Book the slot before it is gone.**

ShieldFlow Agent is a free, open-source pair of importable [n8n](https://n8n.io) workflows by **Abu Sufian**. It takes two ideas people build all the time — a Messenger automation bot and an appointment agent — and makes them safer, calmer, and easier to run.

No credentials are included. Every token, webhook, and sender is a clearly marked placeholder for your own accounts.

## ✨ The two workflows

### 1. Messenger & Telegram Scam-Link Guard
`workflows/01-messenger-telegram-scam-link-guard.json`

Someone sends a suspicious link. ShieldFlow checks it before anyone clicks.

- One normalised message shape for **Messenger and Telegram**, so the rest of the flow stays simple
- **Rate limiting** (10 messages/minute per sender) and **deduplication** (the same link is checked once per 10 minutes) — less spam, less wasted work
- A lightweight first-pass risk score inspired by [LinkShield BD](https://abusufian777.github.io/linkshield-bd/): non-HTTPS, raw IP addresses, link shorteners, brand look-alike domains (fake bKash/Nagad/Facebook and friends), urgent prize/OTP wording, hyphen-heavy domains
- Clear verdicts with reasons, a link to the full LinkShield BD check, and **human handoff** on high-risk links
- A dedicated **error handler** that logs failures without logging the user's message or any token

### 2. Smart Appointment & Reminder Agent
`workflows/02-smart-appointment-reminder-agent.json`

Booking, cancelling, and rescheduling in one tidy flow.

- **Validation first** — incomplete requests get a polite, specific reply instead of a broken booking
- **Conflict check** before confirming, with the next free slots suggested when a slot is taken
- **Confirmation** with a booking ID, a **1-hour reminder** payload, and working **cancel / reschedule** branches (reschedule re-checks conflicts too)
- The same safe error handling as workflow 1

The booking store uses n8n static data so it runs anywhere with zero setup. For production, swap that one node for Google Calendar or a database — the rest does not change.

## 🚀 Quick start

1. In n8n, choose **Workflows → Import from File** and import either JSON from `workflows/`.
2. Add your own credentials where the placeholder notes tell you to (Telegram bot, Meta app, your sender of choice).
3. Activate the workflow and send a test payload from `examples/sample-payloads.json`.

Full steps, including webhook setup and production swaps, are in [`docs/setup.md`](docs/setup.md).

## 🧪 Tests

```bash
node tests/test.js
```

The test validates both workflow files: valid JSON, unique node names and IDs, every connection pointing at a real node, the required safety branches present, and no credential-looking secrets anywhere.

## 🔒 Privacy & safety

- Placeholders only — never commit real tokens to a workflow file
- Error logs contain the failure, never message contents or secrets
- The risk score is a first pass, not a guarantee; the full check lives at [LinkShield BD](https://abusufian777.github.io/linkshield-bd/)

## 📄 Licence

MIT — see [`LICENSE`](LICENSE). Built by [Abu Sufian](https://github.com/AbuSufian777). If this helps you, a ⭐ on GitHub is kindly appreciated.
