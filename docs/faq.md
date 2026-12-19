# Frequently asked questions

## Is this free?
Yes. ShieldFlow Agent is MIT-licensed and free. You run it on your own n8n; any sender/API costs are your provider's, not this project's.

## Do I need to give it my tokens?
Only inside your own n8n, as credentials. The repo ships placeholders only, and the tests scan every file for token-shaped secrets.

## Which languages does it speak?
The daily digest replies in English or Bangla (`lang: 'en'` or `'bn'` in workflow 03). The scam-link guard's verdict text is easy to translate in its reply nodes; the full 8-language check lives at [LinkShield BD](https://abusufian777.github.io/linkshield-bd/).

## Is the link check a guarantee?
No. It is a fast first pass with reasons, plus human handoff on high risk. Always confirm in the official app before logging in or paying.

## Can I use only one workflow?
Yes. Each JSON imports on its own. Workflow 03 only reads counters and workflow 04 only prepares a sheet row, so both are safe to add later. Note that n8n static data is per-workflow, so real digest totals need one shared counter store (see `setup.md`).

## What does the form intake guard do with spam?
It quarantines it. Clean submissions become a sheet-row payload; risky ones (honeypot filled, link flooding, urgent money/OTP wording, duplicates within 10 minutes) are held for human review with no sheet row. The reply to the submitter never says which rule matched.

## I edited a workflow. How do I check it before sharing?
Run `node scripts/validate-workflows.js`. It checks inactive import, unique nodes, connection integrity, orphan nodes, branch counts, Code-node syntax, and token-shaped secrets — without printing file contents.

## How do I get support?
Open a GitHub issue with the workflow name, what you expected, and steps to reproduce using placeholder payloads. Never paste real tokens or personal data.

## How do I report a security problem?
Privately, following [`SECURITY.md`](../SECURITY.md). Please do not open a public issue with a live scam link that contains personal data.
