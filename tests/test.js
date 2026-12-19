// ShieldFlow Agent — structural tests. Run: node tests/test.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const nodeCrypto = require('crypto');

const root = path.join(__dirname, '..');
let failed = 0;
function check(label, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + label);
  if (!ok) failed++;
}

const files = {
  guard: 'workflows/01-messenger-telegram-scam-link-guard.json',
  appointment: 'workflows/02-smart-appointment-reminder-agent.json',
  digest: 'workflows/03-daily-digest-health-check-agent.json',
  intake: 'workflows/04-form-to-sheet-intake-guard.json',
};

const requiredNodes = {
  guard: [
    'Messenger Webhook', 'Verify Meta Signature', 'Telegram Trigger', 'Normalize Message',
    'Rate Limit + Dedupe', 'LinkShield Risk Check',
    'Warn User + Human Handoff', 'Error Handler',
  ],
  appointment: [
    'Booking Webhook', 'Verify Webhook Token', 'Validate Request', 'Conflict Check',
    'Create Booking', 'Cancel Booking', 'Reschedule Booking',
    'Schedule Reminder', 'Error Handler',
  ],
  digest: [
    'Daily Schedule', 'Collect Stats', 'Health Check', 'Healthy?',
    'Build Digest', 'Build Alert', 'Send Digest', 'Error Handler',
  ],
  intake: [
    'Form Webhook', 'Verify Webhook Token', 'Validate Submission', 'Spam + Duplicate Check',
    'Accepted?', 'Prepare Sheet Row', 'Quarantine for Review',
    'Send Acknowledgement', 'Error Handler',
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


// --- Strengthened checks (audit round 2) ---
// Code-node syntax, orphan nodes, branch counts, payload fields, repo-wide secret scan.
for (const rel of Object.values(files)) {
  const wf = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const names = wf.nodes.map(n => n.name);
  let syntaxOk = true;
  for (const n of wf.nodes) {
    const code = n.parameters && n.parameters.jsCode;
    if (code) {
      try { new vm.Script('(async () => {\n' + code + '\n})'); }
      catch (e) { syntaxOk = false; console.log('  syntax error in ' + n.name + ': ' + e.message); }
    }
  }
  check(rel + ' every Code node parses as JavaScript', syntaxOk);

  const connected = new Set();
  for (const [src, outs] of Object.entries(wf.connections)) {
    connected.add(src);
    for (const arr of outs.main) for (const c of arr) connected.add(c.node);
  }
  check(rel + ' no orphan nodes', names.every(n => connected.has(n)));

  let branchesOk = true;
  for (const n of wf.nodes) {
    const outs = wf.connections[n.name] ? wf.connections[n.name].main.length : 0;
    if (n.type === 'n8n-nodes-base.if' && outs !== 2) branchesOk = false;
    if (n.type === 'n8n-nodes-base.switch' && outs < 3) branchesOk = false;
  }
  check(rel + ' IF nodes have 2 branches, Switch has 3+', branchesOk);
  check(rel + ' has settings + meta for clean n8n import',
    !!(wf.settings && wf.meta && Array.isArray(wf.nodes) && wf.connections));
}

const appt = examples.appointmentAgent;
check('book payload has name/phone/service/start/durationMin',
  ['name','phone','service','start','durationMin'].every(k => appt.book[k] !== undefined));
check('cancel + reschedule payloads carry bookingId',
  !!appt.cancel.bookingId && !!appt.reschedule.bookingId && !!appt.reschedule.newStart);
check('guard payloads cover telegram/messenger/no-link',
  !!(examples.scamLinkGuard.telegramMessage && examples.scamLinkGuard.messengerMessage && examples.scamLinkGuard.noLinkMessage));
check('example phone is a placeholder, not a real number',
  /X{4,}/.test(appt.book.phone));

const secretPattern = /(bot\d{6,}:[A-Za-z0-9_-]{20,}|Bearer\s+[A-Za-z0-9._-]{20,}|sk-[A-Za-z0-9]{20,}|EAAB[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/;
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const repoFiles = walk(root).filter(f => !f.includes(path.sep + '.git' + path.sep));
const dirty = repoFiles.filter(f => secretPattern.test(fs.readFileSync(f, 'utf8')));
check('no credential-looking secrets anywhere in the repo (' + repoFiles.length + ' files)', dirty.length === 0);
check('architecture, security, contributing, CI and curl examples exist',
  ['docs/architecture.md','SECURITY.md','CONTRIBUTING.md','.github/workflows/test.yml','examples/curl-examples.sh']
    .every(f => fs.existsSync(path.join(root, f))));

// --- Cycle 2 checks: workflow 03, docs, templates, README ---
check('troubleshooting, faq, changelog and gitignore exist',
  ['docs/troubleshooting.md','docs/faq.md','CHANGELOG.md','.gitignore']
    .every(f => fs.existsSync(path.join(root, f))));
check('issue and PR templates exist',
  ['.github/ISSUE_TEMPLATE/bug_report.md','.github/ISSUE_TEMPLATE/feature_request.md','.github/pull_request_template.md']
    .every(f => fs.existsSync(path.join(root, f))));
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
check('README has diagram, checklist and workflow 03',
  readme.includes('```mermaid') && readme.includes('Feature checklist') &&
  readme.includes('03-daily-digest-health-check-agent.json'));
check('README no longer says pair/two workflows',
  !/pair of importable|The two workflows/.test(readme));
check('gitignore blocks env and key files',
  ['.env','*.key','*.pem'].every(p =>
    fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes(p)));
const digestRaw = fs.readFileSync(path.join(root, files.digest), 'utf8');
check('digest supports English and Bangla, placeholder recipient',
  digestRaw.includes("lang: 'en'") && digestRaw.includes('bn') &&
  digestRaw.includes('REPLACE_WITH_YOUR_CHAT_ID'));
check('templates warn against pasting secrets',
  fs.readFileSync(path.join(root, '.github/ISSUE_TEMPLATE/bug_report.md'), 'utf8').includes('never a real token'));

// --- Cycle 3 checks: workflow 04, validator, support note, examples ---
check('README has support note asking workflow name/steps, no real tokens/personal data',
  readme.includes('## 💬 Support') && readme.includes('workflow name') &&
  readme.includes('steps to reproduce') && readme.includes('never paste real tokens') &&
  readme.includes('personal data'));
check('README says four workflows and lists workflow 04',
  readme.includes('four importable') && readme.includes('The four workflows') &&
  readme.includes('04-form-to-sheet-intake-guard.json') &&
  !readme.includes('three importable'));
const intakeRaw = fs.readFileSync(path.join(root, files.intake), 'utf8');
check('intake guard has honeypot, quarantine and placeholder sheet id',
  intakeRaw.includes('honeypot') && intakeRaw.includes('quarantined') &&
  intakeRaw.includes('REPLACE_WITH_YOUR_SHEET_ID'));
check('form payloads cover clean/spam/honeypot/invalid',
  !!(examples.formIntakeGuard.cleanSubmission && examples.formIntakeGuard.spamSubmission &&
     examples.formIntakeGuard.honeypotSubmission && examples.formIntakeGuard.invalidSubmission));
check('clean form payload is consented with empty honeypot, spam payload has links',
  examples.formIntakeGuard.cleanSubmission.consent === true &&
  examples.formIntakeGuard.cleanSubmission.website === '' &&
  (examples.formIntakeGuard.spamSubmission.message.match(/https?:\/\//g) || []).length > 2 &&
  examples.formIntakeGuard.honeypotSubmission.website.length > 0);
check('validator script exists and checks inactive import + secrets',
  fs.existsSync(path.join(root, 'scripts/validate-workflows.js')) &&
  fs.readFileSync(path.join(root, 'scripts/validate-workflows.js'), 'utf8').includes('active !== false'));
check('setup guide covers workflows 03 and 04',
  ['Workflow 3', 'Workflow 4', 'validate-workflows'].every(s =>
    fs.readFileSync(path.join(root, 'docs/setup.md'), 'utf8').includes(s)));
check('architecture, faq and troubleshooting cover the intake guard',
  fs.readFileSync(path.join(root, 'docs/architecture.md'), 'utf8').includes('Form-to-Sheet Intake Guard') &&
  fs.readFileSync(path.join(root, 'docs/faq.md'), 'utf8').includes('form intake guard') &&
  fs.readFileSync(path.join(root, 'docs/troubleshooting.md'), 'utf8').includes('quarantined'));
check('curl examples cover the form webhook',
  fs.readFileSync(path.join(root, 'examples/curl-examples.sh'), 'utf8').includes('shieldflow-form-intake'));
check('changelog records cycle 3',
  fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes('Cycle 3'));

// --- Cycle 3 audit round 2: execute Code nodes, cross-file consistency ---
function runCode(rel, nodeName, input, store, env) {
  const wf = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const node = wf.nodes.find(n => n.name === nodeName);
  const $input = { first: () => ({ json: input }), all: () => [{ json: input }] };
  const fn = new Function('$input', '$getWorkflowStaticData', '$env', 'require', node.parameters.jsCode);
  return fn($input, () => store || {}, env || {}, require)[0].json;
}
const intakeStore = {};
const cleanV = runCode(files.intake, 'Validate Submission', examples.formIntakeGuard.cleanSubmission, intakeStore);
const cleanS = runCode(files.intake, 'Spam + Duplicate Check', cleanV, intakeStore);
check('logic: clean form submission is accepted with score 0', cleanV.valid && cleanS.accepted && cleanS.spamScore === 0);
const dupS = runCode(files.intake, 'Spam + Duplicate Check', cleanV, intakeStore);
check('logic: duplicate form submission within 10 minutes is quarantined', !dupS.accepted);
check('logic: duplicate guard stores only a hashed fingerprint',
  Object.keys(intakeStore.intakeSeen).every(k => k.startsWith('fp-') && !k.includes('@')));
for (const key of ['spamSubmission', 'honeypotSubmission', 'invalidSubmission']) {
  const v = runCode(files.intake, 'Validate Submission', examples.formIntakeGuard[key], {});
  const s = runCode(files.intake, 'Spam + Duplicate Check', v, {});
  check('logic: ' + key + ' is quarantined', !s.accepted && s.spamScore >= 50);
}
const riskStore = {};
const risky = runCode(files.guard, 'LinkShield Risk Check',
  { links: ['https://bkash-bonus-free.example/verify?pin=1234'] }, riskStore);
const safe = runCode(files.guard, 'LinkShield Risk Check', { links: ['https://www.google.com'] }, riskStore);
check('logic: fake-brand link scores high, google.com scores okay',
  risky.worst.verdict === 'high' && safe.worst.verdict === 'okay');
const today = new Date().toISOString().slice(0, 10);
check('logic: risk check increments the daily linksChecked counter',
  riskStore.dailyStats[today].linksChecked === 2);
const digestAlert = runCode(files.digest, 'Health Check',
  { digestTo: 'REPLACE_WITH_YOUR_CHAT_ID', errors: 0 }, {});
check('logic: unreplaced digest placeholder triggers alert path', digestAlert.healthy === false);
check('curl booking path matches workflow 02 webhook path',
  fs.readFileSync(path.join(root, 'examples/curl-examples.sh'), 'utf8').includes('webhook/shieldflow-appointment') &&
  fs.readFileSync(path.join(root, files.appointment), 'utf8').includes('"shieldflow-appointment"'));
check('SECURITY no longer says pair, CI runs the validator',
  !fs.readFileSync(path.join(root, 'SECURITY.md'), 'utf8').includes('is a pair') &&
  fs.readFileSync(path.join(root, '.github/workflows/test.yml'), 'utf8').includes('validate-workflows'));
check('docs are honest that static data is per-workflow',
  fs.readFileSync(path.join(root, 'docs/setup.md'), 'utf8').includes('per-workflow'));

// --- Cycle 3 audit round 3: appointment edge cases ---
const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
const goodBook = runCode(files.appointment, 'Validate Request',
  { action: 'book', name: 'Example Patient', phone: '+8801XXXXXXXXX', service: 'General consultation', start: future, durationMin: 30 }, {});
check('logic: valid future booking passes validation', goodBook.valid === true);
for (const [label, payload] of [
  ['invalid date', { action: 'book', name: 'A', phone: 'P', service: 'S', start: 'not-a-date' }],
  ['past start', { action: 'book', name: 'A', phone: 'P', service: 'S', start: '2020-01-01T10:00:00+06:00' }],
  ['zero duration', { action: 'book', name: 'A', phone: 'P', service: 'S', start: future, durationMin: 0 }],
  ['huge duration', { action: 'book', name: 'A', phone: 'P', service: 'S', start: future, durationMin: 10000 }],
  ['numeric action', { action: 42 }],
  ['reschedule into the past', { action: 'reschedule', bookingId: 'SF-EXAMPLE', newStart: '2020-01-01T10:00:00+06:00' }],
]) {
  const r = runCode(files.appointment, 'Validate Request', payload, {});
  check('logic: booking validation rejects ' + label, r.valid === false && r.errors.length > 0);
}
// Next-slot suggestions must skip slots that are also taken.
const slotBase = Date.now() + 24 * 3600 * 1000;
const busyStore = { bookings: [
  { id: 'SF-A', status: 'confirmed', start: slotBase, end: slotBase + 30 * 60000 },
  { id: 'SF-B', status: 'confirmed', start: slotBase + 30 * 60000, end: slotBase + 60 * 60000 },
] };
const suggestion = runCode(files.appointment, 'Suggest Next Slots',
  { endMs: slotBase, durationMin: 30 }, busyStore);
check('logic: suggested slots skip taken slots',
  suggestion.suggestedSlots.length === 3 &&
  suggestion.suggestedSlots[0] === new Date(slotBase + 60 * 60000).toLocaleString());
check('validator labels outside-repo files without ../ chains',
  fs.readFileSync(path.join(root, 'scripts/validate-workflows.js'), 'utf8').includes("rel.startsWith('..')"));

// --- Cycle 3 audit round 4: templates, example dates, doc links ---
check('bug template lists workflow 04, PR template runs validator',
  fs.readFileSync(path.join(root, '.github/ISSUE_TEMPLATE/bug_report.md'), 'utf8').includes('04 form intake') &&
  fs.readFileSync(path.join(root, '.github/pull_request_template.md'), 'utf8').includes('validate-workflows'));
check('example booking dates parse and curl warns they must be future',
  !Number.isNaN(new Date(appt.book.start).getTime()) &&
  !Number.isNaN(new Date(appt.reschedule.newStart).getTime()) &&
  fs.readFileSync(path.join(root, 'examples/curl-examples.sh'), 'utf8').includes('must be in the'));
let linksOk = true;
for (const f of repoFiles.filter(f => f.endsWith('.md'))) {
  const text = fs.readFileSync(f, 'utf8');
  for (const m of text.matchAll(/\]\(([^)]+)\)/g)) {
    const link = m[1];
    if (/^(https?:|#|mailto:)/.test(link)) continue;
    if (!fs.existsSync(path.join(path.dirname(f), link.split('#')[0]))) {
      linksOk = false; console.log('  broken link in ' + f + ': ' + link);
    }
  }
}
check('all relative markdown links point at real files', linksOk);

// --- Security hardening: privacy setting, webhook auth, random IDs,
// --- phone-matched cancel/reschedule, formula injection, input caps ---
for (const rel of Object.values(files)) {
  const wf = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  check(rel + ' saveDataErrorExecution is "none" (no personal data in error executions)',
    wf.settings.saveDataErrorExecution === 'none');
}
check('validator enforces saveDataErrorExecution "none"',
  fs.readFileSync(path.join(root, 'scripts/validate-workflows.js'), 'utf8')
    .includes("saveDataErrorExecution !== 'none'"));

// Workflow 01: Meta X-Hub-Signature-256 verification (test fixture secret,
// not a real credential; the workflow itself only names the env variable).
const metaSecret = 'unit-test-secret-not-real';
const metaPayload = { entry: [{ messaging: [{ sender: { id: 'PSID_PLACEHOLDER' }, message: { text: 'hi https://www.google.com' } }] }] };
const metaRaw = JSON.stringify(metaPayload);
const metaSig = 'sha256=' + nodeCrypto.createHmac('sha256', metaSecret).update(metaRaw, 'utf8').digest('hex');
const metaOk = runCode(files.guard, 'Verify Meta Signature',
  { headers: { 'x-hub-signature-256': metaSig }, rawBody: metaRaw, body: metaPayload },
  {}, { META_APP_SECRET: metaSecret });
check('logic: valid Meta signature is accepted and payload passes through',
  metaOk.signatureValid === true && metaOk.entry[0].messaging[0].sender.id === 'PSID_PLACEHOLDER');
check('logic: Meta verification never passes the secret or headers downstream',
  !JSON.stringify(metaOk).includes(metaSecret) && metaOk.headers === undefined);
const metaTampered = runCode(files.guard, 'Verify Meta Signature',
  { headers: { 'x-hub-signature-256': metaSig }, rawBody: metaRaw.replace('google.com', 'evil.example'), body: metaPayload },
  {}, { META_APP_SECRET: metaSecret });
check('logic: tampered Meta payload fails signature verification', metaTampered.signatureValid === false);
const metaNoSecret = runCode(files.guard, 'Verify Meta Signature',
  { headers: { 'x-hub-signature-256': metaSig }, rawBody: metaRaw, body: metaPayload }, {}, {});
check('logic: Meta verification fails closed when META_APP_SECRET is unset',
  metaNoSecret.signatureValid === false && metaNoSecret.authConfigured === false);
const metaNoHeader = runCode(files.guard, 'Verify Meta Signature',
  { headers: {}, rawBody: metaRaw, body: metaPayload }, {}, { META_APP_SECRET: metaSecret });
check('logic: missing X-Hub-Signature-256 header is rejected', metaNoHeader.signatureValid === false);
check('workflow 01 names the env var and header, with no hardcoded secret',
  fs.readFileSync(path.join(root, files.guard), 'utf8').includes('META_APP_SECRET') &&
  fs.readFileSync(path.join(root, files.guard), 'utf8').includes('x-hub-signature-256'));

// Workflows 02/04: header token check (test fixture token, not a real one).
const tokenEnv = { SHIELDFLOW_WEBHOOK_TOKEN: 'unit-test-token-not-real' };
const tokenOk = runCode(files.appointment, 'Verify Webhook Token',
  { headers: { 'x-shieldflow-token': 'unit-test-token-not-real' }, body: { action: 'book' } }, {}, tokenEnv);
check('logic: matching X-Shieldflow-Token passes workflow 02 check',
  tokenOk.tokenValid === true && tokenOk.authConfigured === true && tokenOk.body.action === 'book');
check('logic: token check never passes the token value downstream',
  !JSON.stringify(tokenOk).includes('unit-test-token-not-real'));
const tokenBad = runCode(files.appointment, 'Verify Webhook Token',
  { headers: { 'x-shieldflow-token': 'wrong-token' }, body: { action: 'book' } }, {}, tokenEnv);
const tokenMissing = runCode(files.appointment, 'Verify Webhook Token',
  { headers: {}, body: { action: 'book' } }, {}, tokenEnv);
check('logic: mismatched or missing token is rejected in workflow 02',
  tokenBad.tokenValid === false && tokenMissing.tokenValid === false);
const tokenUnset = runCode(files.appointment, 'Verify Webhook Token',
  { headers: {}, body: { action: 'book' } }, {}, {});
check('logic: unconfigured token passes for local testing, flagged authConfigured false',
  tokenUnset.tokenValid === true && tokenUnset.authConfigured === false);
const formTokenBad = runCode(files.intake, 'Verify Webhook Token',
  { headers: { 'x-shieldflow-token': 'wrong-token' }, body: { name: 'Example Visitor' } }, {}, tokenEnv);
const formTokenOk = runCode(files.intake, 'Verify Webhook Token',
  { headers: { 'X-Shieldflow-Token': 'unit-test-token-not-real' }, body: { name: 'Example Visitor' } }, {}, tokenEnv);
check('logic: workflow 04 token check rejects mismatch and accepts match',
  formTokenBad.tokenValid === false && formTokenOk.tokenValid === true);

// Booking IDs: random UUIDs, not timestamp-derived.
const bookingStore = { bookings: [] };
const mkBooking = () => runCode(files.appointment, 'Create Booking',
  { name: 'Example Patient', phone: '+8801XXXXXXXXX', service: 'General consultation',
    startMs: Date.now() + 24 * 3600 * 1000, endMs: Date.now() + 24 * 3600 * 1000 + 30 * 60000 },
  bookingStore);
const booking1 = mkBooking();
const booking2 = mkBooking();
const uuidRe = /^SF-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
check('logic: booking IDs are random UUIDs and unique',
  uuidRe.test(booking1.booking.id) && uuidRe.test(booking2.booking.id) &&
  booking1.booking.id !== booking2.booking.id);
const appointmentRaw = fs.readFileSync(path.join(root, files.appointment), 'utf8');
check('booking ID uses crypto.randomUUID with a random fallback, not the timestamp',
  appointmentRaw.includes('crypto.randomUUID') && appointmentRaw.includes('getRandomValues') &&
  !appointmentRaw.includes('Date.now().toString(36)'));

// Cancel/reschedule must match the phone number, not the ID alone.
const cancelStore = { bookings: [{ id: 'SF-TEST', name: 'Example Patient', phone: '+8801XXXXXXXXX',
  service: 'General consultation', start: Date.now() + 86400000, end: Date.now() + 88200000, status: 'confirmed' }] };
const cancelWrong = runCode(files.appointment, 'Cancel Booking',
  { bookingId: 'SF-TEST', phone: '+8801999999999' }, cancelStore);
check('logic: cancel with wrong phone does not cancel and reveals nothing',
  cancelStore.bookings[0].status === 'confirmed' && cancelWrong.reply.includes('not found'));
const cancelRight = runCode(files.appointment, 'Cancel Booking',
  { bookingId: 'SF-TEST', phone: '+880 1XX XXX XXXX' }, cancelStore);
check('logic: cancel with matching phone (reformatted) cancels',
  cancelStore.bookings[0].status === 'cancelled' && cancelRight.reply.includes('Cancelled'));
const reschedStart = Date.now() + 2 * 86400000;
const reschedStore = { bookings: [{ id: 'SF-TEST2', name: 'Example Patient', phone: '+8801XXXXXXXXX',
  service: 'General consultation', start: reschedStart, end: reschedStart + 1800000, status: 'confirmed' }] };
const reschedWrong = runCode(files.appointment, 'Reschedule Booking',
  { bookingId: 'SF-TEST2', phone: '+8801999999999', newStart: new Date(reschedStart + 3600000).toISOString() }, reschedStore);
check('logic: reschedule with wrong phone changes nothing',
  reschedStore.bookings[0].start === reschedStart && reschedWrong.reply.includes('not found'));
const reschedRight = runCode(files.appointment, 'Reschedule Booking',
  { bookingId: 'SF-TEST2', phone: '+8801XXXXXXXXX', newStart: new Date(reschedStart + 3600000).toISOString() }, reschedStore);
check('logic: reschedule with matching phone moves the booking',
  reschedStore.bookings[0].start === reschedStart + 3600000 && reschedRight.reply.includes('Rescheduled'));
check('logic: cancel without phone fails validation',
  runCode(files.appointment, 'Validate Request', { action: 'cancel', bookingId: 'SF-TEST' }, {}).valid === false);
check('sample cancel/reschedule payloads carry the placeholder phone',
  appt.cancel.phone === appt.book.phone && appt.reschedule.phone === appt.book.phone);

// Workflow 04: spreadsheet formula injection guard.
for (const evil of ['=2+5', '+2+5', '-2+5', '@SUM(A1:A2)', '\t=2+5', '\r=2+5', '  =2+5']) {
  const row = runCode(files.intake, 'Prepare Sheet Row',
    { name: evil, email: 'visitor@example.com', category: 'general',
      message: 'A perfectly normal message.', spamScore: 0 }, {});
  check('logic: sheet cell ' + JSON.stringify(evil) + ' is apostrophe-prefixed',
    row.row.name === "'" + evil);
}
const normalRow = runCode(files.intake, 'Prepare Sheet Row',
  { name: 'Example Visitor', email: 'visitor@example.com', category: 'support',
    message: '=HYPERLINK("https://evil.example","click")', spamScore: 0 }, {});
check('logic: normal sheet values unchanged, formula message prefixed',
  normalRow.row.name === 'Example Visitor' && normalRow.row.message.startsWith("'="));

// Input-size caps and error truncation.
const bigMsg = runCode(files.guard, 'Normalize Message',
  { message: { chat: { id: 123 }, text: 'https://example.com/' + 'a'.repeat(3000) + ' ' + 'y'.repeat(5000) } }, {});
check('logic: normalize caps message text at 4000 and links at 2048 chars',
  bigMsg.text.length === 4000 && bigMsg.links[0].length <= 2048);
const manyLinks = runCode(files.guard, 'Normalize Message',
  { message: { chat: { id: 123 }, text: Array.from({ length: 15 }, (_, i) => 'https://example.com/' + i).join(' ') } }, {});
check('logic: normalize caps the link list at 10', manyLinks.links.length === 10);
check('logic: booking validation rejects oversized fields',
  runCode(files.appointment, 'Validate Request',
    { action: 'book', name: 'n'.repeat(81), phone: '+8801XXXXXXXXX', service: 'S', start: future }, {}).valid === false &&
  runCode(files.appointment, 'Validate Request',
    { action: 'cancel', bookingId: 'b'.repeat(101), phone: '+8801XXXXXXXXX' }, {}).valid === false);
check('logic: form validation rejects oversized email',
  runCode(files.intake, 'Validate Submission',
    { name: 'Example Visitor', email: 'a'.repeat(250) + '@example.com',
      message: 'A perfectly normal message.', consent: true, website: '' }, {}).valid === false);
for (const [label, rel] of [['workflow 01', files.guard], ['workflow 02', files.appointment]]) {
  const logged = runCode(rel, 'Log Error Safely',
    { workflow: { name: 'shieldflow' }, execution: { error: { message: 'e'.repeat(1000) } } }, {});
  check('logic: ' + label + ' error log truncates messages to 200 chars', logged.error.length === 200);
}

// Docs and templates carry the new setup and warnings.
const setupText = fs.readFileSync(path.join(root, 'docs/setup.md'), 'utf8');
const securityText = fs.readFileSync(path.join(root, 'SECURITY.md'), 'utf8');
check('setup + SECURITY document webhook auth env vars and headers',
  ['META_APP_SECRET', 'SHIELDFLOW_WEBHOOK_TOKEN', 'X-Hub-Signature-256', 'X-Shieldflow-Token']
    .every(s => setupText.includes(s) && securityText.includes(s)));
check('feature request template warns against pasting secrets',
  fs.readFileSync(path.join(root, '.github/ISSUE_TEMPLATE/feature_request.md'), 'utf8')
    .includes('Never paste real secrets'));
check('curl examples send the token header and phone for cancel/reschedule',
  fs.readFileSync(path.join(root, 'examples/curl-examples.sh'), 'utf8').includes('X-Shieldflow-Token') &&
  fs.readFileSync(path.join(root, 'examples/curl-examples.sh'), 'utf8').includes('"action":"cancel","bookingId":"SF-EXAMPLE","phone"'));
check('README and changelog record the security hardening',
  readme.includes('X-Hub-Signature-256') && readme.includes('formula injection') &&
  fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes('Security hardening'));


console.log(failed === 0 ? '\nAll ShieldFlow tests passed.' : '\n' + failed + ' test(s) failed.');
process.exit(failed === 0 ? 0 : 1);
