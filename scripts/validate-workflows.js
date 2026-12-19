// ShieldFlow Agent — standalone workflow validator.
// Usage:
//   node scripts/validate-workflows.js            # checks workflows/*.json
//   node scripts/validate-workflows.js file.json  # checks the files you name
// Use it after editing a workflow, before importing or sharing it.
// It never prints file contents, so a stray secret is reported, not echoed.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const files = args.length
  ? args.map(f => path.resolve(f))
  : fs.readdirSync(path.join(root, 'workflows'))
      .filter(f => f.endsWith('.json')).sort()
      .map(f => path.join(root, 'workflows', f));

const secretPattern = /(bot\d{6,}:[A-Za-z0-9_-]{20,}|Bearer\s+[A-Za-z0-9._-]{20,}|sk-[A-Za-z0-9]{20,}|EAAB[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/;
let problems = 0;

for (const file of files) {
  const rel = path.relative(root, file);
  const label = rel.startsWith('..') ? file : rel;
  const fail = msg => { console.log('FAIL  ' + label + ': ' + msg); problems++; };
  let raw, wf;
  try { raw = fs.readFileSync(file, 'utf8'); wf = JSON.parse(raw); }
  catch (e) { fail('not readable valid JSON (' + e.message + ')'); continue; }

  if (!wf.name) fail('missing workflow name');
  if (wf.active !== false) fail('must import inactive (active: false)');
  // Privacy: failed executions must not save the payload (message text,
  // phone numbers, form submissions) into n8n execution data.
  if (!wf.settings || wf.settings.saveDataErrorExecution !== 'none') {
    fail('settings.saveDataErrorExecution must be "none" so error executions do not store personal data');
  }
  if (!Array.isArray(wf.nodes) || wf.nodes.length === 0) { fail('no nodes'); continue; }
  if (!wf.connections) fail('missing connections');
  if (!wf.settings || !wf.meta) fail('missing settings/meta for clean n8n import');
  if (secretPattern.test(raw)) fail('contains a credential-looking secret — replace it with a placeholder');

  const names = wf.nodes.map(n => n.name);
  const ids = wf.nodes.map(n => n.id);
  if (new Set(names).size !== names.length) fail('duplicate node names');
  if (new Set(ids).size !== ids.length) fail('duplicate node ids');
  for (const n of wf.nodes) {
    if (!n.type || !Array.isArray(n.position) || n.position.length !== 2) {
      fail('node "' + n.name + '" needs a type and a [x, y] position');
    }
    const code = n.parameters && n.parameters.jsCode;
    if (code) {
      try { new vm.Script('(async () => {\n' + code + '\n})'); }
      catch (e) { fail('Code node "' + n.name + '" does not parse: ' + e.message); }
    }
  }

  const connected = new Set();
  for (const [src, outs] of Object.entries(wf.connections || {})) {
    if (!names.includes(src)) fail('connection starts at unknown node "' + src + '"');
    connected.add(src);
    for (const arr of outs.main || []) {
      for (const c of arr) {
        if (!names.includes(c.node)) fail('connection points at unknown node "' + c.node + '"');
        connected.add(c.node);
      }
    }
  }
  for (const n of wf.nodes) {
    if (!connected.has(n.name)) fail('orphan node "' + n.name + '"');
    const branches = wf.connections[n.name] ? wf.connections[n.name].main.length : 0;
    if (n.type === 'n8n-nodes-base.if' && branches !== 2) fail('IF node "' + n.name + '" needs exactly 2 branches');
    if (n.type === 'n8n-nodes-base.switch' && branches < 3) fail('Switch node "' + n.name + '" needs 3+ branches');
  }
  console.log('checked  ' + label + ' (' + wf.nodes.length + ' nodes)');
}

console.log(problems === 0
  ? '\nAll ' + files.length + ' workflow file(s) look good.'
  : '\n' + problems + ' problem(s) found. Fix them before importing or sharing.');
process.exit(problems === 0 ? 0 : 1);
