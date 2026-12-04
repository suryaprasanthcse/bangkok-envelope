// Runs one part's gate: `node scripts/gate.mjs <n>`.
// Each gate is: tests/gate<n>/*.test.ts (Vitest), tests/gate<n>/*.py (pytest), e2e/gate<n>/ (Playwright).
import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const n = process.argv[2];
if (!n) {
  console.error('usage: node scripts/gate.mjs <n>');
  process.exit(2);
}
const run = (label, cmd, args) => {
  const t0 = Date.now();
  const r = spawnSync([cmd, ...args].join(' '), { stdio: 'inherit', shell: true });
  const ok = r.status === 0;
  return { label, ok, s: ((Date.now() - t0) / 1000).toFixed(1) };
};

const steps = [];
const unitDir = `tests/gate${n}`;
if (existsSync(unitDir)) {
  const files = readdirSync(unitDir);
  if (files.some((f) => f.endsWith('.test.ts'))) steps.push(['vitest', 'npx', ['vitest', 'run', unitDir]]);
  if (files.some((f) => f.endsWith('.py')))
    steps.push(['pytest', 'python', ['-I', '-m', 'pytest', '-q', unitDir]]);
}
if (existsSync(`e2e/gate${n}`)) steps.push(['playwright', 'npx', ['playwright', 'test', `e2e/gate${n}`]]);
if (steps.length === 0) {
  console.error(`G${n}: no tests found`);
  process.exit(1);
}

const results = [];
for (const [label, cmd, args] of steps) {
  const r = run(label, cmd, args);
  results.push(r);
  if (!r.ok) break;
}
const ok = results.length === steps.length && results.every((r) => r.ok);
const summary = results.map((r) => `${r.label} ${r.ok ? 'pass' : 'FAIL'} (${r.s}s)`).join(' · ');
console.log(`\nG${n} ${ok ? 'GREEN' : 'RED'}: ${summary}`);
process.exit(ok ? 0 : 1);
