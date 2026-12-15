import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validateDataset } from './validator.js';
import { findDemoFindings } from './demo-lookup-core.js';

export function lookupDemo(data, identifier) {
  const errors = validateDataset(data);
  if (errors.length) throw new Error(errors.join('\n'));
  return findDemoFindings(data, identifier);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [identifier, ...extra] = process.argv.slice(2);
  if (!identifier || extra.length) {
    console.error('Usage: node src/demo-lookup.js <exact-vacuum-model>');
    process.exitCode = 2;
  } else {
    try {
      const fixture = new URL('../fixtures/lookup-demo.fictional.json', import.meta.url);
      const results = lookupDemo(JSON.parse(await readFile(fixture, 'utf8')), identifier);
      console.log('Fictional demo data');
      if (!results.length) console.log('Unknown — no record found');
      for (const result of results) {
        console.log(`\n${result.bag} — ${result.finding}`);
        console.log('Identifiers:', result.identifiers.join(', '));
        console.log('Scope:', JSON.stringify(result.scope));
        if (result.conditions.length) console.log('Conditions:', JSON.stringify(result.conditions));
        console.log('Evidence:', result.evidence.join(' '));
      }
    } catch (error) {
      console.error(`ERROR ${error.message}`);
      process.exitCode = 1;
    }
  }
}
