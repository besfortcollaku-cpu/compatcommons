import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { validateDataset } from './validator.js';

const files = new Map([
  ['/', ['../local-demo/index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['../local-demo/style.css', 'text/css; charset=utf-8']],
  ['/page.js', ['../local-demo/page.js', 'text/javascript; charset=utf-8']],
  ['/lookup-core.js', ['./demo-lookup-core.js', 'text/javascript; charset=utf-8']]
]);
const fixture = JSON.parse(await readFile(new URL('../fixtures/lookup-demo.fictional.json', import.meta.url), 'utf8'));
const errors = validateDataset(fixture);
if (errors.length) throw new Error(errors.join('\n'));
const assets = new Map(await Promise.all([...files].map(async ([route, [file, type]]) =>
  [route, [await readFile(new URL(file, import.meta.url)), type]])));
assets.set('/fixture.json', [JSON.stringify(fixture), 'application/json; charset=utf-8']);
createServer((request, response) => {
  const asset = assets.get(request.url);
  if (request.method !== 'GET' || !asset) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { 'Content-Type': asset[1], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  response.end(asset[0]);
}).listen(4173, '127.0.0.1', () => console.log('Fictional local demo at http://127.0.0.1:4173'));
