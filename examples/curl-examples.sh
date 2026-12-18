#!/usr/bin/env bash
# ShieldFlow Agent — example calls. Replace the placeholder URLs with your
# own n8n production webhook URLs after importing and activating a workflow.
# No real tokens belong in this file.

BOOKING_WEBHOOK="https://YOUR-N8N-HOST/webhook/shieldflow-booking"
MESSENGER_WEBHOOK="https://YOUR-N8N-HOST/webhook/shieldflow-messenger"

echo "== Book an appointment =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d '{"action":"book","name":"Example Patient","phone":"+8801XXXXXXXXX","service":"General consultation","start":"2026-12-20T10:00:00+06:00","durationMin":30}'
echo

echo "== Cancel (use the bookingId from the confirmation) =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d '{"action":"cancel","bookingId":"SF-EXAMPLE"}'
echo

echo "== Reschedule =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d '{"action":"reschedule","bookingId":"SF-EXAMPLE","newStart":"2026-12-20T11:00:00+06:00"}'
echo

echo "== Invalid request (validation should reply politely) =="
curl -s -X POST "$BOOKING_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d '{"action":"book","name":"Missing the rest on purpose"}'
echo

echo "== Messenger-style message with a suspicious link =="
curl -s -X POST "$MESSENGER_WEBHOOK" \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"messaging":[{"sender":{"id":"PSID_PLACEHOLDER"},"message":{"text":"Is this real? https://bkash-bonus-free.example/verify?pin=1234"}}]}]}'
echo
