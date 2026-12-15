import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { lookupDemo } from '../src/demo-lookup.js';
import { findDemoBagFindings } from '../src/demo-lookup-core.js';

const data = JSON.parse(await readFile(new URL('../fixtures/lookup-demo.fictional.json', import.meta.url), 'utf8'));

test('exact lookup shows three scoped findings and linked evidence', () => {
  const results = lookupDemo(data, 'V-0001');
  assert.deepEqual(results.map(r => r.finding), ['compatible', 'incompatible', 'conditional']);
  assert.ok(results.every(r => r.scope.market === 'EU' && r.evidence.length));
  assert.equal(results[2].conditions[0].value, 'demo adapter');
  assert.deepEqual(lookupDemo(data, 'v-0001'), []);
  assert.deepEqual(lookupDemo(data, 'missing'), []);
});
test('lookup validates data and excludes rejected findings', () => {
  const changed = structuredClone(data);
  changed.assertions[0].review_state = 'rejected';
  changed.reviews[0].decision = 'rejected';
  assert.equal(lookupDemo(changed, 'V-0001').length, 2);
  changed.manifest.fictional_fixture = false;
  assert.throws(() => lookupDemo(changed, 'V-0001'), /fictional/);
});
test('CLI labels fictional results and unknown searches', () => {
  const run = (...args) => spawnSync(process.execPath, ['src/demo-lookup.js', ...args], { encoding: 'utf8' });
  const found = run('V-0001');
  assert.equal(found.status, 0, found.stderr);
  for (const text of ['Fictional demo data', 'compatible', 'incompatible', 'conditional', 'Scope:', 'Evidence:']) assert.ok(found.stdout.includes(text));
  const missing = run('unknown-model');
  assert.equal(missing.status, 0);
  assert.match(missing.stdout, /Unknown — no record found/);
  assert.equal(run().status, 2);
  assert.equal(run('V-0001', 'extra').status, 2);
});

test('bag lookup returns only exact recorded directed findings with scope and conditions', () => {
  for (const [bag, outcome] of [['DEMO-BAG-001', 'compatible'], ['DEMO-BAG-B', 'incompatible'], ['DEMO-BAG-C', 'conditional']]) {
    const [result] = findDemoBagFindings(data, bag);
    assert.equal(result.finding, outcome);
    assert.equal(result.vacuumModel, 'V-0001');
    assert.equal(result.reviewState, 'accepted');
    assert.equal(result.scope.market, 'EU');
    assert.ok(result.evidence.length);
    assert.ok(result.identifiers.includes(bag));
    if (outcome === 'conditional') assert.equal(result.conditions[0].value, 'demo adapter');
  }
  assert.deepEqual(findDemoBagFindings(data, 'demo-bag-001'), []);
  assert.deepEqual(findDemoBagFindings(data, 'V-0001'), []);
  assert.deepEqual(findDemoBagFindings(data, 'missing'), []);
});

test('bag lookup excludes rejected and superseded findings and rejects ambiguous identifiers', () => {
  const changed = structuredClone(data);
  changed.assertions[0].review_state = 'rejected';
  assert.deepEqual(findDemoBagFindings(changed, 'DEMO-BAG-001'), []);
  changed.assertions[0].review_state = 'accepted';
  changed.assertions[1].supersedes = changed.assertions[0].id;
  assert.deepEqual(findDemoBagFindings(changed, 'DEMO-BAG-001'), []);
  changed.products.find(p => p.id === 'demo-bag-item-b').identifiers[0].value = 'DEMO-BAG-001';
  assert.throws(() => findDemoBagFindings(changed, 'DEMO-BAG-001'), /ambiguous/);
});
