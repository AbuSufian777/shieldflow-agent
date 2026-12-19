# ShieldFlow Agent — Architecture

Four small workflows, one idea: validate first, act second, and never leak a secret into a log.

## Workflow 1 — Messenger & Telegram Scam-Link Guard

```mermaid
flowchart TD
    MW[Messenger Webhook] --> N[Normalize Message]
    TT[Telegram Trigger] --> N
    N --> RL[Rate Limit + Dedupe]
    RL --> R{Rate Limited?}
    R -- yes --> SD[Slow Down Reply]
    R -- no --> H{Has Link?}
    H -- no --> NL[No Link Help Reply]
    H -- yes --> RC[LinkShield Risk Check]
    RC --> HR{High Risk?}
    HR -- yes --> W[Warn User + Human Handoff]
    HR -- no --> V[Reply With Verdict]
    SD --> S[Send Reply - channel router]
    NL --> S
    W --> S
    V --> S
    E[Error Handler] --> L[Log Error Safely]
```

Design notes:

- **One shape in:** Messenger and Telegram payloads are normalised to `{channel, senderId, text, urls}` so every later node stays simple.
- **Cheap checks first:** rate limiting (10/min per sender) and dedupe (same link once per 10 minutes) run before any scoring, so spam costs almost nothing.
- **First-pass scoring only:** the risk check is a lightweight heuristic. The full check lives at [LinkShield BD](https://abusufian777.github.io/linkshield-bd/), and high-risk items set `handoff: true` for a human.
- **One shape out:** the router returns `{channel, to, text, handoff}`. Wire it to your own sender with your own credentials.

## Workflow 2 — Smart Appointment & Reminder Agent

```mermaid
flowchart TD
    BW[Booking Webhook] --> VR[Validate Request]
    VR --> V{Valid?}
    V -- no --> IR[Invalid Request Reply]
    V -- yes --> RA[Route Action]
    RA -- book --> CC[Conflict Check]
    RA -- cancel --> CB[Cancel Booking]
    RA -- reschedule --> RB[Reschedule Booking]
    CC --> SF{Slot Free?}
    SF -- yes --> CR[Create Booking]
    SF -- no --> SN[Suggest Next Slots]
    CR --> SR[Schedule Reminder]
    SR --> SC[Send Confirmation]
    SN --> SC
    CB --> SC
    RB --> SC
    IR --> SC
    E[Error Handler] --> L[Log Error Safely]
```

Design notes:

- **Validation before state:** incomplete requests never touch the booking store.
- **Conflicts are checked twice where it matters:** on booking, and again on reschedule.
- **Zero-setup store, honest limits:** bookings live in n8n static data for trials. For production, swap the store nodes for Google Calendar or a database, keeping the same field names.
- **One shape out:** `{to, text, reminderAt}` — connect any sender, plus a Wait node for the 1-hour reminder.

## Workflow 3 — Daily Digest & Health-Check Agent

```mermaid
flowchart TD
    DS[Daily Schedule 08:00] --> CS[Collect Stats]
    CS --> HC[Health Check]
    HC --> H{Healthy?}
    H -- yes --> BD[Build Digest]
    H -- no --> BA[Build Alert]
    BD --> SD[Send Digest]
    BA --> SD
    E[Error Handler] --> L[Log Error Safely]
```

Design notes:

- **Counts, never contents:** the digest reads daily counters only — no message text, names, or phone numbers.
- **Fail loud, not silent:** an unreplaced `digestTo` placeholder or 10+ errors turns the digest into an alert.
- **Two languages:** English and Bangla digest text, chosen by one `lang` field.

## Workflow 4 — Form-to-Sheet Intake Guard

```mermaid
flowchart TD
    FW[Form Webhook] --> VS[Validate Submission]
    VS --> SC[Spam + Duplicate Check]
    SC --> A{Accepted?}
    A -- yes --> PS[Prepare Sheet Row]
    A -- no --> Q[Quarantine for Review]
    PS --> SA[Send Acknowledgement]
    Q --> SA
    E[Error Handler] --> L[Log Error Safely]
```

Design notes:

- **Nothing is stored before it is checked:** validation and the spam score run before any sheet row exists.
- **Quarantine, do not silently drop:** risky submissions are held for a human, and the reply never reveals which rule matched.
- **Fingerprints, not contents:** the duplicate guard keeps a short email-plus-message-start key for up to an hour, never the full submission in a log.
- **One shape out:** `{to, text, quarantined}`, plus a `row` payload only for accepted submissions.

## Shared safety rules

| Rule | How it is enforced |
| --- | --- |
| No credentials in the repo | Placeholders only; tests scan every file for token-shaped secrets |
| No message text in error logs | Error handler logs the failure, never the payload |
| Imports inactive | All workflows ship with `active: false` |
| Human stays in the loop | High-risk links set `handoff: true`; risky form submissions are quarantined |
| Counters, honestly | Workflows 01/02 increment daily counters in their own static data; point them and workflow 03 at one shared sheet/database for real cross-workflow totals |

