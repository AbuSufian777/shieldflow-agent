# ShieldFlow Agent — Setup Guide

## What you need

- An n8n instance (self-hosted or n8n Cloud)
- For workflow 1: a Telegram bot token from [@BotFather](https://t.me/BotFather) and/or a Meta app with Messenger webhook access
- For workflow 2: any sender you like (Telegram, WhatsApp, SMS, or email)

No credentials ship with this project. Every place that needs one is marked **Placeholder** in the node notes.

## Import

1. Open n8n → **Workflows → Import from File**.
2. Import `workflows/01-messenger-telegram-scam-link-guard.json`.
3. Import `workflows/02-smart-appointment-reminder-agent.json`.
4. Both import inactive. Nothing runs until you activate them.

## Workflow 1 — Scam-Link Guard

1. **Telegram:** create a bot with @BotFather, add the token as a credential on the *Telegram Trigger* node.
2. **Messenger:** set your Meta app webhook to the *Messenger Webhook* node's production URL and complete Meta's verify-token step in the Meta dashboard.
3. **Sending replies:** the final *Send Reply (channel router)* node returns `{channel, to, text, handoff}`. Wire it to a Telegram *Send Message* node and/or an HTTP request to the Messenger Send API, using your own credentials. Route `handoff: true` items to a human inbox as well.
4. **Error workflow:** in workflow settings, either select this workflow's error branch pattern or copy the *Error Handler → Log Error Safely* nodes into a dedicated error workflow.
5. Activate, then send your bot a test link such as `https://bkash-bonus-free.example/verify` and a real one such as `https://www.google.com`.

Tuning: the rate limit (10/minute), dedupe window (10 minutes), and risk weights live in two clearly commented Code nodes. Adjust them there.

## Workflow 2 — Appointment Agent

1. Activate the workflow; the *Booking Webhook* node gives you a production URL.
2. POST payloads from `examples/sample-payloads.json` (`book`, `cancel`, `reschedule`).
3. **Sending confirmations:** the final *Send Confirmation* node returns `{to, text, reminderAt}`. Connect your sender, and for the reminder add a *Wait* node (until `reminderAt`) followed by the same sender.
4. **Production store:** bookings live in n8n static data for zero-setup trials. Before real use, replace the static-data reads/writes in *Conflict Check*, *Create Booking*, *Cancel Booking*, and *Reschedule Booking* with Google Calendar or database nodes. Keep the same field names and nothing else changes.

## Safety checklist before going live

- [ ] Real tokens exist only in n8n credentials, never inside workflow JSON
- [ ] Webhook endpoints are HTTPS and, where supported, signature-verified
- [ ] Error logs reviewed — they must never contain message text or tokens
- [ ] A human actually receives `handoff: true` items
- [ ] Test payloads pass: high-risk link, safe link, duplicate link, taken slot, cancel, reschedule into a clash
