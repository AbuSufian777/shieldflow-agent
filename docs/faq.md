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
Yes. Each JSON imports on its own. Workflow 03 only reads counters, so it is safe to add later.

## How do I report a security problem?
Privately, following [`SECURITY.md`](../SECURITY.md). Please do not open a public issue with a live scam link that contains personal data.
