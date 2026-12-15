#!/usr/bin/env node
// route-impact demo: build this app, make one change, build again, and ask
// route-impact what changed.
//
//   npm run demo                 # scenario "checkout" (the default)
//   npm run demo -- price        # any scenario from route-impact.demo.json
//   npm run demo -- --list       # list scenarios
//
// The base build is cached in .route-impact/base and reused while the sources
// are unchanged. Source edits are always reverted, even when a build fails.
import { createHash } from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const config = JSON.parse(fs.readFileSync(path.join(here, 'route-impact.demo.json'), 'utf8'));
const work = path.join(here, '.route-impact');
const args = process.argv.slice(2);

if (args.includes('--list') || args.includes('-h') || args.includes('--help')) {
  console.log(`Scenarios for ${config.name}:\n`);
  for (const [name, s] of Object.entries(config.scenarios)) console.log(`  ${name.padEnd(10)} ${s.description}`);
  console.log('\nRun one with: npm run demo -- <scenario>');
  process.exit(0);
}

const scenarioName = args.find((a) => !a.startsWith('-')) ?? 'checkout';
const scenario = config.scenarios[scenarioName];
if (!scenario) {
  console.error(`Unknown scenario "${scenarioName}". Try: ${Object.keys(config.scenarios).join(', ')}`);
  process.exit(2);
}

const cli = findCli();
const say = (msg) => console.log(`\n\u001b[1m▸ ${msg}\u001b[0m`);

function findCli() {
  const local = path.join(here, 'node_modules', 'route-impact', 'dist', 'cli.js');
  if (fs.existsSync(local)) return local;
  console.error(
    'route-impact is not installed (or not built).\n' +
      'Run `npm install` in this folder. If you are inside the route-impact repo, run\n' +
      '`npm install` in the repo root first: it builds the CLI this example links to.',
  );
  process.exit(2);
}

const buildCommand = process.env.DEMO_BUILD ?? config.build;

function build(label) {
  say(`Building ${label} (${buildCommand})`);
  const out = path.join(here, config.output);
  fs.rmSync(out, { recursive: true, force: true });
  for (const extra of config.clean ?? []) fs.rmSync(path.join(here, extra), { recursive: true, force: true });
  execSync(buildCommand, { cwd: here, stdio: 'inherit', env: { ...process.env, ...config.env } });
  const dest = path.join(work, label);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(out, dest, {
    recursive: true,
    filter: (p) => !p.includes(`${path.sep}cache${path.sep}`) && !p.endsWith(`${path.sep}cache`),
  });
  return dest;
}

/** Hash of the app's sources, to know whether the cached base build is still valid. */
function sourceHash() {
  const skip = new Set([
    'node_modules',
    '.route-impact',
    config.output.split('/')[0],
    ...(config.clean ?? []).map((c) => c.split('/')[0]),
  ]);
  const hash = createHash('sha256');
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (skip.has(e.name) || (e.name.startsWith('.') && e.isDirectory())) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) hash.update(path.relative(here, p)).update(fs.readFileSync(p));
    }
  };
  walk(here);
  return hash.update(buildCommand).digest('hex');
}

function applyEdits(edits) {
  const originals = [];
  for (const e of edits) {
    const file = path.join(here, e.file);
    const before = fs.readFileSync(file, 'utf8');
    if (!before.includes(e.find))
      throw new Error(`${e.file} does not contain ${JSON.stringify(e.find)}; was it already edited?`);
    originals.push([file, before]);
    fs.writeFileSync(file, before.replace(e.find, e.replace));
    console.log(`  edited ${e.file}: ${JSON.stringify(e.find)} → ${JSON.stringify(e.replace)}`);
  }
  return () => {
    for (const [file, content] of originals) fs.writeFileSync(file, content);
  };
}

fs.mkdirSync(work, { recursive: true });
const stampFile = path.join(work, 'base.sha256');
const hash = sourceHash();
const base = path.join(work, 'base');
if (fs.existsSync(base) && fs.existsSync(stampFile) && fs.readFileSync(stampFile, 'utf8') === hash) {
  say('Reusing the cached base build (.route-impact/base)');
} else {
  build('base');
  fs.writeFileSync(stampFile, hash);
}

say(`Scenario "${scenarioName}": ${scenario.description}`);
const revert = applyEdits(scenario.edits);
const restore = () => {
  revert();
  process.exit(130);
};
process.on('SIGINT', restore);
let head;
try {
  head = build('head');
} finally {
  revert();
  process.off('SIGINT', restore);
}

const expect = scenario.expect ?? [];
const command = expect.length
  ? ['verify', base, head, ...expect.flatMap((r) => ['--expect', r])]
  : ['diff', base, head];
say(`route-impact ${command[0]} .route-impact/base .route-impact/head ${expect.map((r) => `--expect ${r}`).join(' ')}`);
const res = spawnSync(process.execPath, [cli, ...command], { stdio: 'inherit' });
if (scenario.explain) console.log(`\n${scenario.explain}`);
// Some scenarios are meant to fail verification: that is route-impact doing its job.
const wanted = scenario.outcome === 'fail' ? 1 : 0;
if (res.status === wanted) {
  if (wanted === 1) console.log('\n\u001b[32m✔ Demo result as expected: verify caught the unexpected change.\u001b[0m');
  process.exit(0);
}
console.error(`\nUnexpected result: route-impact exited with ${res.status}, the scenario expected ${wanted}.`);
process.exit(1);
