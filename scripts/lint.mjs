// Runs Oxlint (.oxlintrc.json, with type information) and compares it with the violations the code already had
// (lint-baseline.json, a count for each file and rule). A count may fall but never rise, so old problems don't block
// work and new ones do. `npm run lint -- --update` rewrites the baseline: only the owner raises it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const BASELINE = 'lint-baseline.json';
const now = {}, where = {};
function add(file, rule, text) {
  now[file] ??= {};
  now[file][rule] = (now[file][rule] ?? 0) + 1;
  (where[file + ' ' + rule] ??= []).push(text);
}

function oxlint() {
  try {
    return execFileSync('node_modules/.bin/oxlint', ['src', 'test', '-f', 'json'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  } catch (e) {
    if (e.status === 1 && e.stdout) return e.stdout; // it found violations
    throw e; // it broke: fail, never pass
  }
}
const report = JSON.parse(oxlint());
if (!(report.number_of_files > 100)) throw Error('Oxlint checked too few files: ' + report.number_of_files);
for (const d of report.diagnostics)
  add(d.filename, d.code, `${d.filename}:${d.labels[0]?.span.line ?? 1} ${d.code} ${d.message} ${d.help ?? ''}`);

// switching a rule off in a comment is a violation too
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src', 'test'], { encoding: 'utf8' }).split('\n');
for (const file of files) {
  if (!/\.(ts|js)$/.test(file) || file.startsWith('src/vendor/') || !existsSync(file)) continue;
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (/(oxlint|eslint)-disable/.test(line)) add(file, 'disabled-rule', `${file}:${i + 1} switches a lint rule off. Fix the cause, or ask the owner.`);
  });
}

if (process.argv.includes('--update')) {
  const sorted = Object.entries(now).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([file, rules]) => [file, Object.fromEntries(Object.entries(rules).sort(([a], [b]) => (a < b ? -1 : 1)))]);
  writeFileSync(BASELINE, JSON.stringify(Object.fromEntries(sorted), null, 1) + '\n');
  console.log('Baseline written.');
} else {
  const before = JSON.parse(readFileSync(BASELINE, 'utf8'));
  let worse = 0, better = 0;
  for (const [file, rules] of Object.entries(now))
    for (const [rule, n] of Object.entries(rules)) {
      const had = before[file]?.[rule] ?? 0;
      if (n <= had) continue;
      worse++;
      console.error((had ? `${had} before, ${n} now (the new one is among these):\n  ` : '') + where[file + ' ' + rule].join('\n  '));
    }
  for (const [file, rules] of Object.entries(before))
    for (const [rule, n] of Object.entries(rules)) if ((now[file]?.[rule] ?? 0) < n) better++;
  if (better) console.log(`${better} baseline entries improved. Run "npm run lint -- --update" to lock that in.`);
  if (worse) {
    console.error(`\nNew lint problems in ${worse} place(s). The rules are explained in AGENTS.md.`);
    process.exitCode = 1;
  } else console.log('No new lint problems.');
}
