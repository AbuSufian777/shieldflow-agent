// ShieldFlow Agent — structural tests. Run: node tests/test.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let failed = 0;
function check(label, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + label);
  if (!ok) failed++;
}

const files = {
  guard: 'workflows/01-messenger-telegram-scam-link-guard.json',
  appointment: 'workflows/02-smart-appointment-reminder-agent.json',
};

const requiredNodes = {
  guard: [
    'Messenger Webhook', 'Telegram Trigger', 'Normalize Message',
    'Rate Limit + Dedupe', 'LinkShield Risk Check',
    'Warn User + Human Handoff', 'Error Handler',
  ],
  appointment: [
    'Booking Webhook', 'Validate Request', 'Conflict Check',
    'Create Booking', 'Cancel Booking', 'Reschedule Booking',
    'Schedule Reminder', 'Error Handler',
  ],
};

for (const [key, rel] of Object.entries(files)) {
  const raw = fs.readFileSync(path.join(root, rel), 'utf8');
  let wf;
  try { wf = JSON.parse(raw); } catch (e) { check(rel + ' is valid JSON', false); continue; }
  check(rel + ' is valid JSON', true);
  check(rel + ' has a name', typeof wf.name === 'string' && wf.name.length > 0);
  check(rel + ' imports inactive', wf.active === false);

  const names = wf.nodes.map(n => n.name);
  const ids = wf.nodes.map(n => n.id);
  check(rel + ' node names are unique', new Set(names).size === names.length);
  check(rel + ' node ids are unique', new Set(ids).size === ids.length);
  check(rel + ' every node has type + position',
    wf.nodes.every(n => n.type && Array.isArray(n.position) && n.position.length === 2));

  let connectionsOk = true;
  for (const [src, outs] of Object.entries(wf.connections)) {
    if (!names.includes(src)) connectionsOk = false;
    for (const arr of outs.main) {
      for (const c of arr) if (!names.includes(c.node)) connectionsOk = false;
    }
  }
  check(rel + ' every connection points at a real node', connectionsOk);

  for (const need of requiredNodes[key]) {
    check(rel + ' contains "' + need + '"', names.includes(need));
  }

  // No credential-looking secrets: long tokens, bot tokens, bearer values.
  const secretPattern = /(bot\d{6,}:[A-Za-z0-9_-]{20,}|Bearer\s+[A-Za-z0-9._-]{20,}|sk-[A-Za-z0-9]{20,}|EAAB[A-Za-z0-9]{20,})/;
  check(rel + ' contains no credential-looking secrets', !secretPattern.test(raw));
}

// Example payloads parse and cover all three actions.
const examples = JSON.parse(fs.readFileSync(path.join(root, 'examples/sample-payloads.json'), 'utf8'));
check('sample payloads cover book/cancel/reschedule',
  ['book', 'cancel', 'reschedule'].every(a => examples.appointmentAgent[a].action === a));
check('README, setup guide and LICENSE exist',
  ['README.md', 'docs/setup.md', 'LICENSE'].every(f => fs.existsSync(path.join(root, f))));

console.log(failed === 0 ? '\nAll ShieldFlow tests passed.' : '\n' + failed + ' test(s) failed.');
process.exit(failed === 0 ? 0 : 1);
