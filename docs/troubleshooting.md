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

## A booking is rejected as invalid
- The start time must be a real date in the future, and `durationMin` must be between 5 and 480. A past or unparseable time gets a polite reply instead of a broken booking.
- Rescheduling follows the same rule for `newStart`.

## Bookings disappear after a restart
- The trial store is n8n static data. For production, swap the store nodes for Google Calendar or a database, as [`setup.md`](setup.md) describes.

## The daily digest never arrives
- Workflow 03 runs at 08:00 server time; check your n8n timezone.
- Replace the `digestTo` placeholder and wire **Send Digest** to your own sender — that node only builds the `{to, text, alert}` payload.
- If the placeholder is still set, you get an **alert** instead of a digest. That is the health check doing its job.

## Every form submission is quarantined
- Check the honeypot: the hidden `website` field must arrive empty for real visitors. Some form builders autofill hidden fields — rename your visible fields if that happens.
- `consent` must be the boolean `true`, the message must be 10–2000 characters, and more than two links raises the spam score.
- Sending the same email and message twice within 10 minutes is treated as a duplicate on purpose. Wait, or change the message, to re-test.

## A clean form submission never reaches my sheet
- *Prepare Sheet Row* only builds the row payload. Wire *Send Acknowledgement*'s `row` output to your own sheet/database node, and only write it when `quarantined` is `false`.
- Replace `REPLACE_WITH_YOUR_SHEET_ID` in your own sheet node — never commit a real sheet id with personal data.

## Tests fail after my edit
- Run `node tests/test.js` and read the first FAIL line; it names the file and the rule. For a single edited workflow, `node scripts/validate-workflows.js path/to/file.json` gives the same structural checks.
- Common causes: a renamed node without updating connections, an orphan node, or a token-shaped string pasted into a file.
