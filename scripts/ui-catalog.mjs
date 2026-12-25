import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve, delimiter, join } from 'node:path';
if (process.platform === 'win32' && process.env.SystemRoot)
  process.env.PATH =
    join(process.env.SystemRoot, 'System32') + delimiter + process.env.PATH;
const cases = [];
for (const layer of [
  'Browser integration',
  'Local backend',
  'Three-browser local journey',
]) {
  const local = layer !== 'Browser integration';
  const result = spawnSync(
    process.execPath,
    [
      resolve('node_modules/@playwright/test/cli.js'),
      'test',
      '--list',
      '--reporter=json',
      ...(layer === 'Three-browser local journey'
        ? ['--config', 'playwright.journey.config.ts']
        : []),
    ],
    {
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, UI_BACKEND: local ? 'local' : 'mock' },
    },
  );
  if (result.status !== 0)
    throw new Error('Catalog discovery failed. ' + result.stderr);
  const report = JSON.parse(result.stdout);
  function visit(suite) {
    for (const spec of suite.specs ?? [])
      cases.push({
        title: spec.title,
        file: spec.file,
        line: spec.line,
        layer,
      });
    for (const child of suite.suites ?? []) visit(child);
  }
  for (const suite of report.suites ?? []) visit(suite);
}
const unique = [
  ...new Map(
    cases.map((c) => [c.file + ':' + c.line + ':' + c.title, c]),
  ).values(),
];
const escape = (value) => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
const rows = unique.map(
  (c) =>
    '| ' +
    escape(c.title) +
    ' | ' +
    c.layer +
    ' | [' +
    c.file +
    ':' +
    c.line +
    '](../tests/ui/specs/' +
    c.file.replaceAll('\\', '/') +
    ') |',
);
writeFileSync(
  'docs/UI-AUTOMATION-CATALOG.md',
  [
    '# UI automation scenario catalogue',
    '',
    'Generated with npm run ui:catalog. Each row is a discovered scenario; the test source contains prerequisites, steps and expected assertions. Discovery is not evidence of a passing run. Execution results are in Playwright/JUnit reports.',
    '',
    '| Scenario | Layer | Source |',
    '|---|---|---|',
    ...rows,
    '',
    'Total distinct scenarios: ' + unique.length + '.',
    '',
  ].join('\n'),
);
console.log('Catalogued ' + unique.length + ' scenarios.');
