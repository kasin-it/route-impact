import fs from 'node:fs';
import path from 'node:path';

const { summary, styles, verify } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const changed = [
  ...new Set([...summary.changed, ...summary.added, ...summary.removed, ...(styles?.different ?? [])]),
].sort();
const verdict = !verify ? 'report' : verify.ok ? 'passed' : 'failed';
const report = path.resolve('.route-impact/diff.json');
fs.appendFileSync(
  process.env.GITHUB_OUTPUT,
  [
    `report=${report}`,
    `changed=${JSON.stringify(changed)}`,
    `indeterminate=${JSON.stringify(summary.indeterminate)}`,
    `verdict=${verdict}`,
    '',
  ].join('\n'),
);
