# Security Policy

ShieldFlow Agent is a set of four n8n workflow templates. It ships with **no credentials** — every token and webhook is a placeholder for your own accounts.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Contact the maintainer privately through GitHub ([@AbuSufian777](https://github.com/AbuSufian777)) with:

- what you found and where (workflow and node name),
- steps to reproduce it with a sample payload,
- what an attacker could do with it.

You should get a reply within a few days. Fixes land in the workflow JSON and the test suite together.

## Safe use checklist

- Keep real tokens only in n8n credentials, never inside workflow JSON or git history.
- Serve webhooks over HTTPS and verify signatures where the platform supports it (Meta, Telegram secret token).
- Workflow 01 verifies Meta's `X-Hub-Signature-256` HMAC header in the *Verify Meta Signature* node. You must set `META_APP_SECRET` in your n8n environment before activating the Messenger path (self-hosted n8n also needs `NODE_FUNCTION_ALLOW_BUILTIN=crypto`); without it, Messenger requests are rejected. Never paste the app secret into the workflow JSON.
- Workflows 02 and 04 check an `X-Shieldflow-Token` header against `SHIELDFLOW_WEBHOOK_TOKEN` from the n8n environment. Set a long random token before exposing either webhook publicly; a missing or mismatched header is then rejected. While no token is configured they pass with `authConfigured: false` for local testing only.
- All workflows ship with `saveDataErrorExecution: "none"` so failed executions do not retain message text, phone numbers, or form submissions. Do not change it back to `"all"`; `scripts/validate-workflows.js` enforces this.
- Booking IDs are random (`crypto.randomUUID()` with a random fallback), not timestamp-derived, and cancel/reschedule require the booking phone number as well as the ID. A mismatch gets the same generic "not found" reply as a missing booking.
- Workflow 04 neutralises spreadsheet formula injection: sheet-cell values starting with `=`, `+`, `-`, or `@` (including after spaces/tab/CR) are prefixed with an apostrophe.
- Code nodes cap input sizes (message text, links, booking/form fields) and error log lines are truncated to 200 characters.
- Review error logs before sharing them; they must never contain message text or tokens.
- Treat the link risk score as a first pass, not a guarantee. High-risk items need a human (`handoff: true`).
- Replace the static-data booking store with a calendar or database before real patient/customer use, and handle personal data under your local privacy rules.
- Form submissions quarantined by workflow 04 still contain personal data — review and delete them promptly, and never paste them into a public issue.
