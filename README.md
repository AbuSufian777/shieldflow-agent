# 🛡️ ShieldFlow Agent

[![Tests](https://github.com/AbuSufian777/shieldflow-agent/actions/workflows/test.yml/badge.svg)](https://github.com/AbuSufian777/shieldflow-agent/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![n8n](https://img.shields.io/badge/n8n-importable%20workflows-FF6D5A)](https://n8n.io)
[![No credentials](https://img.shields.io/badge/credentials-placeholders%20only-brightgreen)](#-privacy--safety)

**Check the link before you click. Book the slot before it is gone.**

ShieldFlow Agent is a free, open-source set of four importable [n8n](https://n8n.io) workflows by **Abu Sufian**. It takes two ideas people build all the time — a Messenger automation bot and an appointment agent — and makes them safer, calmer, and easier to run.

No credentials are included. Every token, webhook, and sender is a clearly marked placeholder for your own accounts.

## ✨ The four workflows

### 1. Messenger & Telegram Scam-Link Guard
`workflows/01-messenger-telegram-scam-link-guard.json`

Someone sends a suspicious link. ShieldFlow checks it before anyone clicks.

- One normalised message shape for **Messenger and Telegram**, so the rest of the flow stays simple
- **Messenger webhook authentication** — Meta's `X-Hub-Signature-256` HMAC header is verified against the raw body using `META_APP_SECRET` from your n8n environment (never hardcoded); unsigned or mismatched requests are rejected
- **Rate limiting** (10 messages/minute per sender) and **deduplication** (the same link is checked once per 10 minutes) — less spam, less wasted work
- A lightweight first-pass risk score inspired by [LinkShield BD](https://abusufian777.github.io/linkshield-bd/): non-HTTPS, raw IP addresses, link shorteners, brand look-alike domains (fake bKash/Nagad/Facebook and friends), urgent prize/OTP wording, hyphen-heavy domains
- Clear verdicts with reasons, a link to the full LinkShield BD check, and **human handoff** on high-risk links
- A dedicated **error handler** that logs failures without logging the user's message or any token

### 2. Smart Appointment & Reminder Agent
`workflows/02-smart-appointment-reminder-agent.json`

Booking, cancelling, and rescheduling in one tidy flow.

- **Validation first** — incomplete requests, invalid or past start times, and unreasonable durations get a polite, specific reply instead of a broken booking
- **Conflict check** before confirming, with the next *actually free* slots suggested when a slot is taken (each suggestion is checked against confirmed bookings)
- **Confirmation** with a random booking ID (`crypto.randomUUID()`, not guessable from the time), a **1-hour reminder** payload, and working **cancel / reschedule** branches that require the booking phone number as well as the ID (reschedule re-checks conflicts too)
- **Webhook token check** — set `SHIELDFLOW_WEBHOOK_TOKEN` in your n8n environment and send it as `X-Shieldflow-Token`; mismatched requests are rejected
- The same safe error handling as workflow 1

The booking store uses n8n static data so it runs anywhere with zero setup. For production, swap that one node for Google Calendar or a database — the rest does not change.

### 3. Daily Digest & Health-Check Agent
`workflows/03-daily-digest-health-check-agent.json`

A calm 08:00 summary instead of silent failures.

- Counts only — links checked, high-risk blocked, bookings, cancellations, errors. **No message text, names, or phone numbers**. Workflows 01/02 increment these counters in their own static data; for real cross-workflow totals, point all three at one shared sheet/database (n8n static data is per-workflow)
- **Health check** first: an unreplaced placeholder or an error spike sends an alert instead of a digest
- Digest in **English or Bangla** (`lang: 'en'` / `'bn'`)
- Same safe error handling; the sender node returns a clean `{to, text, alert}` payload for your own credentials

### 4. Form-to-Sheet Intake Guard
`workflows/04-form-to-sheet-intake-guard.json`

A public form is an open door. This guard checks who is knocking before anything reaches your sheet.

- **Validation first** — name, email, message length, and consent are checked before any storage
- **Spam score** from a honeypot field, suspiciously fast submits, link flooding, urgent money/OTP wording, and repeated-character flooding
- **Duplicate guard** — the same email and message within 10 minutes is held, using only a short fingerprint
- Clean submissions become a ready sheet-row payload (`REPLACE_WITH_YOUR_SHEET_ID` placeholder) with **spreadsheet formula injection neutralised** (cells starting with `=`, `+`, `-`, or `@` are apostrophe-prefixed); risky ones are **quarantined for human review** with no sheet row and no hint about which rule matched
- The same **`X-Shieldflow-Token`** webhook check as workflow 2, before anything is validated or stored
- Same safe error handling; the acknowledgement node returns a clean `{to, text, quarantined}` payload for your own sender

## 🗺️ Diagram

```mermaid
flowchart LR
    M[Messenger / Telegram] --> G[01 Scam-Link Guard]
    B[Booking webhook] --> A[02 Appointment Agent]
    G --> C[(Daily counters)]
    A --> C
    C --> D[03 Daily Digest + Health Check]
    F[Public form] --> I[04 Form Intake Guard]
    I --> Q{Accepted?}
    Q -- yes --> SH[(Your sheet / database)]
    Q -- no --> H[Human review queue]
    D --> S[Your sender: Telegram / Messenger / email]
    I --> S
```

Text version for screen readers: messages flow into the scam-link guard, bookings into the appointment agent; both update daily counters; the digest agent reads the counters each morning and sends a summary or an alert through your own sender. Public form submissions pass through the intake guard, which sends clean entries to your sheet and holds risky ones for human review. Full diagrams: [`docs/architecture.md`](docs/architecture.md).

## ✅ Feature checklist

- [x] Messenger + Telegram scam-link guard with rate limit and dedupe
- [x] Risk verdicts with reasons and human handoff on high risk
- [x] Appointment booking, cancel, and reschedule with conflict checks
- [x] 1-hour reminder payload and next-slot suggestions
- [x] Daily digest and health-check alerts, English and Bangla
- [x] Form intake guard with honeypot, spam score, duplicate check, and quarantine
- [x] Standalone workflow validator (`scripts/validate-workflows.js`) for edited workflows
- [x] Placeholders only — tests scan the whole repo for secrets
- [x] Webhook authentication: Meta signature verification (01), header token check (02/04), secrets from the environment only
- [x] Random booking IDs; cancel/reschedule also require the booking phone number
- [x] Spreadsheet formula-injection guard on sheet rows; input-size caps in Code nodes
- [x] Imports inactive; safe error logs with no message contents; `saveDataErrorExecution: "none"` so failed executions store no personal data
- [ ] Your own sender credentials wired in (only you can do this step)

## 📊 At a glance

| | Scam-Link Guard | Appointment Agent | Daily Digest | Form Intake Guard |
| --- | --- | --- | --- | --- |
| Input | Messenger webhook + Telegram trigger | Booking webhook | Daily 08:00 schedule | Form webhook |
| First step | Normalise, rate-limit, dedupe | Validate the request | Collect counters | Validate the submission |
| Core check | Link risk score + reasons | Slot conflict check | Placeholder + error-spike check | Spam score + duplicate check |
| Human in the loop | `handoff: true` on high risk | Next-slot suggestions when taken | Alert instead of digest | Quarantine for review |
| Output | `{channel, to, text, handoff}` | `{to, text, reminderAt}` | `{to, text, alert}` | `{to, text, quarantined}` + sheet row |
| Error handling | Safe log, no message text | Safe log, no personal data | Safe log, no stats contents | Safe log, no submission text |

Typical one-off bots reply to everything, check nothing twice, and log whatever breaks. ShieldFlow adds the boring parts that matter: validation, rate limits, dedupe, conflict checks, human handoff, and logs that never contain secrets. Architecture and diagrams: [`docs/architecture.md`](docs/architecture.md).

## 🚀 Quick start

1. In n8n, choose **Workflows → Import from File** and import any JSON from `workflows/`.
2. Add your own credentials where the placeholder notes tell you to (Telegram bot, Meta app, your sender of choice).
3. Activate the workflow and send a test payload from `examples/sample-payloads.json`.

Full steps, including webhook setup and production swaps, are in [`docs/setup.md`](docs/setup.md). Ready-made calls are in [`examples/curl-examples.sh`](examples/curl-examples.sh).

## 🧪 Tests

```bash
node tests/test.js
node scripts/validate-workflows.js
```

The test validates all four workflow files (valid JSON, unique node names and IDs, connection integrity, branch counts, no orphan nodes, Code-node JavaScript syntax), the sample payloads, and scans the whole repo for credential-looking secrets. CI runs it on every push and pull request.

## 🔒 Privacy & safety

- Placeholders only — never commit real tokens to a workflow file; webhook secrets (`META_APP_SECRET`, `SHIELDFLOW_WEBHOOK_TOKEN`) live in your n8n environment, see [`docs/setup.md`](docs/setup.md) and [`SECURITY.md`](SECURITY.md)
- Error logs contain the failure (truncated), never message contents or secrets, and failed executions save no payload data (`saveDataErrorExecution: "none"`)
- The risk score is a first pass, not a guarantee; the full check lives at [LinkShield BD](https://abusufian777.github.io/linkshield-bd/)

## 💬 Support

Need help or found a problem? Please open an issue on GitHub and include:

- the **workflow name** (for example, `04-form-to-sheet-intake-guard`),
- what you expected to happen, and
- the **steps to reproduce** it, ideally with a sample payload based on `examples/sample-payloads.json`.

Please never paste real tokens, webhook secrets, passwords, OTPs, or personal data (real names, phone numbers, chat IDs, or private messages) into an issue. Replace them with placeholders first — that keeps you safe and still gives enough detail to help.

## 🤝 Contributing & security

See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md), [`docs/troubleshooting.md`](docs/troubleshooting.md), [`docs/faq.md`](docs/faq.md), and [`CHANGELOG.md`](CHANGELOG.md).

## 📄 Licence

MIT — see [`LICENSE`](LICENSE). Built by [Abu Sufian](https://github.com/AbuSufian777). If this helps you, a ⭐ on GitHub is kindly appreciated.
