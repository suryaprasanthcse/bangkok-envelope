// P8 release verification. Only local preview servers are started.
import { spawnSync } from 'node:child_process';
import { lstatSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const variants = [
  { name: 'root', base: '/', out: 'dist' },
  { name: 'subpath', base: '/test-base/', out: '.cache/release-preview-subpath' },
];
const JS_LIMIT = 1_500_000;

function command(executable, args, variables = {}, stdio = 'inherit') {
  const result = spawnSync(executable, args, {
    stdio,
    encoding: 'utf8',
    env: { ...process.env, ...variables },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${executable} failed with exit code ${result.status}`);
  return result.stdout;
}

function npm(args, variables) {
  const npmCli = process.env.npm_execpath;
  if (npmCli) return command(process.execPath, [npmCli, ...args], variables);
  if (args[1] !== 'build') throw new Error('Expected the local build script.');
  command(process.execPath, ['node_modules/typescript/bin/tsc', '-b'], variables);
  return command(process.execPath, ['node_modules/vite/bin/vite.js', 'build', ...args.slice(3)], variables);
}

function* filesIn(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (entry.isFile()) yield path;
  }
}

function verifyBuildDirectory(directory) {
  const root = resolve('.');
  const path = resolve(directory);
  const inside = relative(root, path);
  if (!inside || inside.startsWith('..') || isAbsolute(inside))
    throw new Error('Build directory is outside the workspace.');
  for (const prefix of [resolve('.cache'), path]) {
    if (existsSync(prefix) && lstatSync(prefix).isSymbolicLink())
      throw new Error('Build directories must not be symbolic links.');
  }
}

const secretPatterns = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{70,}\b/,
  /\bxox[baprs]-[0-9A-Za-z-]{12,}\b/,
  /\bsk_live_[A-Za-z0-9]{16,}\b/,
  /\bAIza[\w-]{35}\b/,
  /\bsk-proj-[A-Za-z0-9_-]{30,}\b/,
];
const isEnv = (file) => /^\.env(?:\..*)?$/i.test(basename(file));
const isKey = (file) => /\.(?:key|pem|p12|pfx)$/i.test(file);
const tracked = command('git', ['ls-files', '-z'], {}, 'pipe').split('\0').filter(Boolean);
if (tracked.some(isEnv)) throw new Error('A tracked dotenv file was found.');
command('git', ['check-ignore', '--quiet', '--', '.env'], {}, 'pipe');

function scan(paths) {
  for (const file of paths) {
    if (isEnv(file) || isKey(file)) throw new Error('A dotenv or private-key artifact is present.');
    if (!lstatSync(file).isFile() || ['.wasm', '.png', '.pdf', '.woff2'].includes(extname(file))) continue;
    const contents = readFileSync(file, 'utf8');
    if (secretPatterns.some((pattern) => pattern.test(contents))) {
      throw new Error(`A credential pattern matched in ${file}. Inspect it locally.`);
    }
  }
}

const candidates = command(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  {},
  'pipe',
);
scan(candidates.split('\0').filter((file) => file && existsSync(file)));
console.log('Credential-pattern scan passed; .env is ignored and untracked.');

for (const { name, base, out } of variants) {
  verifyBuildDirectory(out);
  npm(['run', 'build', '--', '--outDir', out], { VITE_BASE: base });
  const files = [...filesIn(out)];
  const bytes = files
    .filter((file) => ['.js', '.mjs'].includes(extname(file)))
    .reduce((total, file) => total + gzipSync(readFileSync(file)).length, 0);
  if (bytes >= JS_LIMIT)
    throw new Error(`The ${name} JavaScript bundle exceeds its gzip budget (${bytes} bytes).`);
  scan(files);
  console.log(`Preview ${base} · ${(bytes / 1_000_000).toFixed(3)} MB JavaScript gzipped`);
  command(
    process.execPath,
    [
      'node_modules/@playwright/test/cli.js',
      'test',
      'e2e/gate6',
      'e2e/gate7',
      '--workers=1',
      '--output',
      `test-results/preview-${name}`,
    ],
    { VITE_BASE: base, PW_PREVIEW_DIR: out },
  );
}

console.log('Release checks passed at / and /test-base/. The root build is in dist/.');
