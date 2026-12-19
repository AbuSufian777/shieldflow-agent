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
- Review error logs before sharing them; they must never contain message text or tokens.
- Treat the link risk score as a first pass, not a guarantee. High-risk items need a human (`handoff: true`).
- Replace the static-data booking store with a calendar or database before real patient/customer use, and handle personal data under your local privacy rules.
- Form submissions quarantined by workflow 04 still contain personal data — review and delete them promptly, and never paste them into a public issue.
