# ShieldFlow Agent — Setup Guide

## What you need

- An n8n instance (self-hosted or n8n Cloud)
- For workflow 1: a Telegram bot token from [@BotFather](https://t.me/BotFather) and/or a Meta app with Messenger webhook access
- For workflow 2: any sender you like (Telegram, WhatsApp, SMS, or email)
- For workflow 3: a chat/channel to receive the digest (your own sender credentials)
- For workflow 4: a form that can POST JSON, plus your own sheet or database

No credentials ship with this project. Every place that needs one is marked **Placeholder** in the node notes.

## Import

1. Open n8n → **Workflows → Import from File**.
2. Import the workflows you want from `workflows/` (`01`–`04`). Each one imports on its own.
3. All of them import inactive. Nothing runs until you activate them.

## Workflow 1 — Scam-Link Guard

1. **Telegram:** create a bot with @BotFather, add the token as a credential on the *Telegram Trigger* node.
2. **Messenger:** set your Meta app webhook to the *Messenger Webhook* node's production URL and complete Meta's verify-token step in the Meta dashboard.
3. **Sending replies:** the final *Send Reply (channel router)* node returns `{channel, to, text, handoff}`. Wire it to a Telegram *Send Message* node and/or an HTTP request to the Messenger Send API, using your own credentials. Route `handoff: true` items to a human inbox as well.
4. **Error workflow:** in workflow settings, either select this workflow's error branch pattern or copy the *Error Handler → Log Error Safely* nodes into a dedicated error workflow.
5. Activate, then send your bot a test link such as `https://bkash-bonus-free.example/verify` and a real one such as `https://www.google.com`.

Tuning: the rate limit (10/minute), dedupe window (10 minutes), and risk weights live in two clearly commented Code nodes. Adjust them there.

## Workflow 2 — Appointment Agent

1. Activate the workflow; the *Booking Webhook* node gives you a production URL.
2. POST payloads from `examples/sample-payloads.json` (`book`, `cancel`, `reschedule`). Make sure the example start dates are still in the future when you test — past times are rejected on purpose.
3. **Sending confirmations:** the final *Send Confirmation* node returns `{to, text, reminderAt}`. Connect your sender, and for the reminder add a *Wait* node (until `reminderAt`) followed by the same sender.
4. **Production store:** bookings live in n8n static data for zero-setup trials. Before real use, replace the static-data reads/writes in *Conflict Check*, *Create Booking*, *Cancel Booking*, and *Reschedule Booking* with Google Calendar or database nodes. Keep the same field names and nothing else changes.

## Workflow 3 — Daily Digest & Health Check

1. In *Collect Stats*, replace `REPLACE_WITH_YOUR_CHAT_ID` with your own chat/channel id and set `lang` to `'en'` or `'bn'`.
2. Wire *Send Digest* to your own sender. That node only builds the `{to, text, alert}` payload.
3. Check your n8n timezone — the schedule fires at 08:00 server time.
4. Until the placeholder is replaced you will receive an alert instead of a digest. That is the health check working.
5. Counters: workflows 01/02 increment `dailyStats` in their own static data, and n8n static data is per-workflow — so out of the box this digest reads its own (empty) counters. For real totals, store the counters in one shared sheet/database and read them in *Collect Stats*.

## Workflow 4 — Form-to-Sheet Intake Guard

1. Activate the workflow; the *Form Webhook* node gives you a production URL. Point your form at it.
2. Add a hidden honeypot field named `website` to your form (real visitors never fill it) and, if your form supports it, send `submittedInSeconds`.
3. Wire *Send Acknowledgement* to your own email/sender, and write the `row` payload to your sheet or database only when `quarantined` is `false`. Replace `REPLACE_WITH_YOUR_SHEET_ID` with your own sheet id in your sheet node, never in a shared file.
4. Test with the clean, spam, and honeypot payloads in `examples/sample-payloads.json` (`formIntakeGuard`).

After editing any workflow, run `node scripts/validate-workflows.js` before importing or sharing it. It checks structure, inactive import, Code-node syntax, and token-shaped secrets without printing file contents.

## Safety checklist before going live

- [ ] Real tokens exist only in n8n credentials, never inside workflow JSON
- [ ] Webhook endpoints are HTTPS and, where supported, signature-verified
- [ ] Error logs reviewed — they must never contain message text or tokens
- [ ] A human actually receives `handoff: true` items
- [ ] Test payloads pass: high-risk link, safe link, duplicate link, taken slot, cancel, reschedule into a clash, clean form, spam form, honeypot form
- [ ] `node scripts/validate-workflows.js` passes on every edited workflow
