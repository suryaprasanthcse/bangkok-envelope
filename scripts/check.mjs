// `npm run check`: lint, typecheck, then every gate that has tests so far.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const sh = (cmd, args) => spawnSync([cmd, ...args].join(' '), { stdio: 'inherit', shell: true }).status === 0;

const out = [];
const step = (label, ok) => {
  out.push(`${label} ${ok ? 'pass' : 'FAIL'}`);
  if (!ok) {
    console.log(`\ncheck RED: ${out.join(' · ')}`);
    process.exit(1);
  }
};
step('lint', sh('npx', ['eslint', '.']));
step('typecheck', sh('npx', ['tsc', '-b', '--noEmit']));
for (let n = 0; n <= 8; n++) {
  if (n !== 8 && !existsSync(`tests/gate${n}`) && !existsSync(`e2e/gate${n}`)) continue;
  step(`G${n}`, sh('node', ['scripts/gate.mjs', String(n)]));
}
console.log(`\ncheck GREEN: ${out.join(' · ')}`);
