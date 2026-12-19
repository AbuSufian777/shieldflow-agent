# Contributing to ShieldFlow Agent

Thanks for helping make these workflows safer and calmer to run.

## Ground rules

- **No credentials, ever.** Placeholders only. The test suite scans every file for token-shaped secrets and will fail your change if one slips in.
- **Distinct work only.** Do not copy workflow JSON, text, or code from other projects. Ideas are welcome; copied files are not.
- **Keep imports inactive** (`active: false`) and keep node names clear and unique.
- **Privacy first:** error handling must never log message contents, phone numbers, or tokens.

## Making a change

1. Edit the workflow in n8n, export the JSON, and replace the file in `workflows/` — or edit the JSON carefully by hand.
2. Run the tests:

   ```bash
   node tests/test.js
   node scripts/validate-workflows.js
   ```

   They check JSON validity, unique node names/IDs, connection integrity, branch counts, Code-node syntax, sample payloads, and secrets across the whole repo.
3. If you add a node or branch, extend `tests/test.js` and update `docs/architecture.md` (including the Mermaid diagram).
4. Open a pull request explaining what changed and how you tested it in n8n (a screenshot of a test execution helps a lot).

## Ideas that would help

- A WhatsApp channel for the scam-link guard
- Google Calendar / database versions of the booking store nodes
- More languages for verdict and confirmation messages
- Extra risk signals with clear, honest wording
- A shared counter store (sheet/database) so workflow 03 can read real totals from workflows 01, 02, and 04
