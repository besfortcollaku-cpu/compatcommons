import { readFile } from 'node:fs/promises';
import { validateDataset } from './validator.js';
const [command, path, ...extra] = process.argv.slice(2);
if (command !== 'validate' || !path || extra.length) { console.error('Usage: node src/cli.js validate <dataset.json>'); process.exit(2); }
try {
  const data = JSON.parse(await readFile(path, 'utf8'));
  const errors = validateDataset(data);
  if (errors.length) { console.error(errors.map(e => `ERROR ${e}`).join('\n')); process.exit(1); }
  console.log(`Valid fictional dataset: ${path}`);
} catch (error) { console.error(`ERROR ${error.message}`); process.exit(1); }
