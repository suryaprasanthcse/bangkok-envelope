// Runs one part's gate: `node scripts/gate.mjs <n>`.
// Each gate is: tests/gate<n>/*.test.ts (Vitest), tests/gate<n>/*.py (pytest), e2e/gate<n>/ (Playwright).
import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const n = process.argv[2];
if (!n) {
  console.error('usage: node scripts/gate.mjs <n>');
  process.exit(2);
}
const run = (label, cmd, args, env = {}) => {
  const t0 = Date.now();
  const r = spawnSync([cmd, ...args].join(' '), {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, ...env },
  });
  const ok = r.status === 0;
  return { label, ok, s: ((Date.now() - t0) / 1000).toFixed(1) };
};

const steps = [];
if (n === '8') steps.push(['release build, preview and secret scan', 'node', ['scripts/release-gate.mjs']]);
const unitDir = `tests/gate${n}`;
if (existsSync(unitDir)) {
  const files = readdirSync(unitDir);
  if (files.some((f) => f.endsWith('.test.ts'))) steps.push(['vitest', 'npx', ['vitest', 'run', unitDir]]);
  if (files.some((f) => f.endsWith('.py')))
    // Plugin autoload off: unrelated globally installed pytest plugins must not affect the gate.
    steps.push([
      'pytest',
      'python',
      ['-I', '-m', 'pytest', '-q', '-p', 'no:cacheprovider', unitDir],
      { PYTEST_DISABLE_PLUGIN_AUTOLOAD: '1' },
    ]);
}
if (existsSync(`e2e/gate${n}`)) steps.push(['playwright', 'npx', ['playwright', 'test', `e2e/gate${n}`]]);
if (steps.length === 0) {
  console.error(`G${n}: no tests found`);
  process.exit(1);
}

const results = [];
for (const [label, cmd, args, env] of steps) {
  const r = run(label, cmd, args, env);
  results.push(r);
  if (!r.ok) break;
}
const ok = results.length === steps.length && results.every((r) => r.ok);
const summary = results.map((r) => `${r.label} ${r.ok ? 'pass' : 'FAIL'} (${r.s}s)`).join(' · ');
console.log(`\nG${n} ${ok ? 'GREEN' : 'RED'}: ${summary}`);
process.exit(ok ? 0 : 1);
