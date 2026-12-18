# Troubleshooting

Plain-language fixes for the problems people hit first. Nothing here needs a real token — if a step ever asks you to paste a secret into a file, stop and re-read [`SECURITY.md`](../SECURITY.md).

## The workflow imports but does nothing
- It imports **inactive** on purpose. Activate it in n8n after adding your own credentials.
- Check the trigger: webhook workflows need the production webhook URL registered with Messenger/Telegram; the test URL only works while you are listening in the editor.

## Every message gets a "slow down" reply
- The rate limit is 10 messages/minute per sender. For testing, send from a second account, or raise the limit in the **Rate Limit + Dedupe** node.
- The same link is checked once per 10 minutes (dedupe). Change the link slightly to re-test.

## A safe link is flagged, or a scam link passes
- The risk score is a first pass, not a guarantee. Send the link through the full check at [LinkShield BD](https://abusufian777.github.io/linkshield-bd/).
- Report the pattern (domain shape, wording) in an issue — never paste a real OTP, password, or private message.

## Bookings disappear after a restart
- The trial store is n8n static data. For production, swap the store nodes for Google Calendar or a database, as [`setup.md`](setup.md) describes.

## The daily digest never arrives
- Workflow 03 runs at 08:00 server time; check your n8n timezone.
- Replace the `digestTo` placeholder and wire **Send Digest** to your own sender — that node only builds the `{to, text, alert}` payload.
- If the placeholder is still set, you get an **alert** instead of a digest. That is the health check doing its job.

## Tests fail after my edit
- Run `node tests/test.js` and read the first FAIL line; it names the file and the rule.
- Common causes: a renamed node without updating connections, an orphan node, or a token-shaped string pasted into a file.
