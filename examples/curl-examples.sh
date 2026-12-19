#!/usr/bin/env bash
# ShieldFlow Agent — example calls. Replace the placeholder URLs with your
# own n8n production webhook URLs after importing and activating a workflow.
# No real tokens belong in this file. Booking dates must be in the
# future when you run these — update them if they have passed.
# If you set SHIELDFLOW_WEBHOOK_TOKEN on your n8n instance (recommended
# before going public, see docs/setup.md), export the same value in
# your shell first:  export SHIELDFLOW_WEBHOOK_TOKEN='your-token-here'
# The booking and form calls below send it as X-Shieldflow-Token.
# The Messenger call shows the payload shape only: real Messenger
# traffic must carry Meta's X-Hub-Signature-256 signature, so an
# unsigned curl to workflow 01 is rejected on purpose.

BOOKING_WEBHOOK="https://YOUR-N8N-HOST/webhook/shieldflow-appointment"
MESSENGER_WEBHOOK="https://YOUR-N8N-HOST/webhook/shieldflow-messenger"

echo "== Book an appointment =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -H "X-Shieldflow-Token: ${SHIELDFLOW_WEBHOOK_TOKEN:-REPLACE_WITH_YOUR_WEBHOOK_TOKEN}" \
  -d '{"action":"book","name":"Example Patient","phone":"+8801XXXXXXXXX","service":"General consultation","start":"2027-06-15T10:00:00+06:00","durationMin":30}'
echo

echo "== Cancel (bookingId from the confirmation + the phone used to book) =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -H "X-Shieldflow-Token: ${SHIELDFLOW_WEBHOOK_TOKEN:-REPLACE_WITH_YOUR_WEBHOOK_TOKEN}" \
  -d '{"action":"cancel","bookingId":"SF-EXAMPLE","phone":"+8801XXXXXXXXX"}'
echo

echo "== Reschedule =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -H "X-Shieldflow-Token: ${SHIELDFLOW_WEBHOOK_TOKEN:-REPLACE_WITH_YOUR_WEBHOOK_TOKEN}" \
  -d '{"action":"reschedule","bookingId":"SF-EXAMPLE","phone":"+8801XXXXXXXXX","newStart":"2027-06-15T11:00:00+06:00"}'
echo

echo "== Invalid request (validation should reply politely) =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -H "X-Shieldflow-Token: ${SHIELDFLOW_WEBHOOK_TOKEN:-REPLACE_WITH_YOUR_WEBHOOK_TOKEN}" \
  -d '{"action":"book","name":"Missing the rest on purpose"}'
echo

echo "== Messenger-style message with a suspicious link =="
curl -s -X POST "$MESSENGER_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"messaging":[{"sender":{"id":"PSID_PLACEHOLDER"},"message":{"text":"Is this real? https://bkash-bonus-free.example/verify?pin=1234"}}]}]}'
echo

FORM_WEBHOOK="https://YOUR-N8N-HOST/webhook/shieldflow-form-intake"

echo "== Clean form submission (should be accepted) =="
curl -s -X POST "$FORM_WEBHOOK" \
  -H "Content-Type: application/json" \
  -H "X-Shieldflow-Token: ${SHIELDFLOW_WEBHOOK_TOKEN:-REPLACE_WITH_YOUR_WEBHOOK_TOKEN}" \
  -d '{"name":"Example Visitor","email":"visitor@example.com","category":"support","message":"Hello, I would like to know your opening hours on Friday.","consent":true,"website":"","submittedInSeconds":45}'
echo

echo "== Spam form submission (should be quarantined, no sheet row) =="
curl -s -X POST "$FORM_WEBHOOK" \
  -H "Content-Type: application/json" \
  -H "X-Shieldflow-Token: ${SHIELDFLOW_WEBHOOK_TOKEN:-REPLACE_WITH_YOUR_WEBHOOK_TOKEN}" \
  -d '{"name":"Prize Bot","email":"bot@example.com","message":"FREE MONEY prize! Verify your account https://a.example/x https://b.example/y https://c.example/z","consent":true,"website":"","submittedInSeconds":2}'
echo
