// ShieldFlow Agent — structural tests. Run: node tests/test.js
const fs = require('fs');
const vm = require('vm');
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
  digest: 'workflows/03-daily-digest-health-check-agent.json',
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
  digest: [
    'Daily Schedule', 'Collect Stats', 'Health Check', 'Healthy?',
    'Build Digest', 'Build Alert', 'Send Digest', 'Error Handler',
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

console.log(failed === 0 ? '\nAll ShieldFlow tests passed.' : '\n' + failed + ' test(s) failed.');
process.exit(failed === 0 ? 0 : 1);
