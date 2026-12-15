import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import schema from '../schema/compatcommons-0.1.0.schema.json' with { type: 'json' };

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateShape = ajv.compile(schema);
const stable = value => JSON.stringify(value, (key, val) => val && typeof val === 'object' && !Array.isArray(val)
  ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => a.localeCompare(b))) : val);

export function gtinCheckDigitValid(value) {
  if (typeof value !== 'string' || !/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop();
  let sum = 0;
  for (let i = digits.length - 1, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) sum += digits[i] * weight;
  return (10 - (sum % 10)) % 10 === check;
}

export function canonicalGtin(value) {
  if (!gtinCheckDigitValid(value)) return null;
  return value.padStart(14, '0');
}

const reviewMatches = (assertion, reviews) => reviews.some(r => r.assertion_id === assertion.id &&
  r.assertion_revision === assertion.revision && r.decision === assertion.review_state);

function conditionMatches(condition, query) {
  if (condition.kind === 'market') return query.market === condition.value;
  if (condition.kind === 'source_revision') return query.source_revision === condition.value;
  if (condition.kind === 'target_revision') return query.target_revision === condition.value;
  if (condition.kind === 'prerequisite' && ['requires', 'in'].includes(condition.operator)) return (query.prerequisites ?? []).includes(condition.value);
  // Criterion/other need domain-specific evaluators. Never guess their meaning.
  return false;
}

export function validateDataset(data) {
  const errors = [];
  if (!validateShape(data)) errors.push(...validateShape.errors.map(e => `schema ${e.instancePath || '/'} ${e.message}`));
  if (errors.length) return errors;

  // IDs identify records across the whole graph, not merely within one table.
  const idOwners = new Map();
  for (const [kind, items] of Object.entries({ brand: data.brands, product: data.products, evidence: data.evidence, assertion: data.assertions, review: data.reviews })) {
    for (const item of items) {
      if (idOwners.has(item.id)) errors.push(`duplicate global id ${item.id}: ${idOwners.get(item.id)} and ${kind}`);
      else idOwners.set(item.id, kind);
    }
  }
  const brands = new Set(data.brands.map(x => x.id));
  const products = new Map(data.products.map(x => [x.id, x]));
  const evidence = new Map(data.evidence.map(x => [x.id, x]));
  const assertions = new Map(data.assertions.map(x => [x.id, x]));
  const identifierKeys = new Set();
  for (const p of data.products) {
    if (!brands.has(p.brand_id)) errors.push(`product ${p.id} references missing brand ${p.brand_id}`);
    if (p.kind === 'trade_item' && (!p.model_id || !products.has(p.model_id) || products.get(p.model_id).kind !== 'model')) errors.push(`trade item ${p.id} must reference a product model`);
    if (p.kind === 'model' && p.model_id) errors.push(`product model ${p.id} cannot reference another model_id`);
    for (const i of p.identifiers) {
      const identityValue = i.scheme === 'gtin' && gtinCheckDigitValid(i.value) ? canonicalGtin(i.value) : i.value;
      const key = `${i.scheme}\u0000${i.namespace}\u0000${i.scope}\u0000${identityValue}`;
      if (identifierKeys.has(key)) errors.push(`duplicate external identifier ${i.scheme}/${i.namespace}/${i.scope}/${i.value}`);
      identifierKeys.add(key);
      if (i.scheme === 'gtin' && !gtinCheckDigitValid(i.value)) errors.push(`invalid GTIN check digit/length on ${p.id}: ${i.value}`);
      if (i.scheme === 'gtin' && i.normalized_search && i.normalized_search !== canonicalGtin(i.value)) errors.push(`GTIN normalized_search does not match canonical form on ${p.id}`);
    }
  }
  const privatePattern = /(?:\b\d{15}\b|\bSN[-:]?\w{6,}\b|\bIMEI\b|\b[\w.+-]+@[\w.-]+\.[A-Z]{2,}\b|\b\d{3}-\d{2}-\d{4}\b)/i;
  for (const e of data.evidence) {
    for (const id of e.product_ids) if (!products.has(id)) errors.push(`evidence ${e.id} references missing product ${id}`);
    if (e.rights_status !== 'cleared') errors.push(`evidence ${e.id} has uncleared rights`);
    if (privatePattern.test(`${e.reference} ${e.summary} ${e.publisher}`)) errors.push(`evidence ${e.id} may contain prohibited personal identifier`);
    if (!e.license?.trim()) errors.push(`evidence ${e.id} must state license or rights basis`);
  }
  const duplicateAssertions = new Set();
  for (const a of data.assertions) {
    const source = products.get(a.source_id), target = products.get(a.target_id);
    if (!source || !target) errors.push(`assertion ${a.id} has dangling product reference`);
    if (a.source_id === a.target_id) errors.push(`assertion ${a.id} cannot relate a product to itself`);
    if (!a.scope.market) errors.push(`assertion ${a.id} must state an explicit market; omitted scope is not universal`);
    if (!a.scope.target_revision) errors.push(`assertion ${a.id} must state an explicit target revision; omitted scope is not universal`);
    for (const field of ['source_variant_id', 'target_variant_id']) {
      const variantId = a.scope[field];
      if (variantId && (!products.has(variantId) || products.get(variantId).kind !== 'trade_item')) errors.push(`assertion ${a.id} has invalid ${field}`);
    }
    if (a.predicate === 'consumable_for' && (!['vacuum_bag', 'vacuum_filter'].includes(source?.category) || target?.category !== 'vacuum_cleaner')) errors.push(`assertion ${a.id} violates consumable_for direction/category`);
    if (a.predicate === 'replacement_for' && (!['vacuum_bag', 'vacuum_filter'].includes(source?.category) || !['vacuum_bag', 'vacuum_filter'].includes(target?.category))) errors.push(`assertion ${a.id} violates replacement_for direction/category`);
    if (!['consumable_for', 'replacement_for'].includes(a.predicate)) errors.push(`assertion ${a.id} uses unsupported predicate ${a.predicate} for the current category standard`);
    for (const condition of a.conditions) {
      const scopeValue = ({ market: a.scope.market, source_revision: a.scope.source_revision, target_revision: a.scope.target_revision })[condition.kind];
      if (scopeValue && ['market', 'source_revision', 'target_revision'].includes(condition.kind) && scopeValue !== condition.value) errors.push(`assertion ${a.id} condition ${condition.kind} contradicts scope`);
      if (condition.kind === 'prerequisite' && !['requires', 'in'].includes(condition.operator)) errors.push(`assertion ${a.id} has unsupported prerequisite operator ${condition.operator}`);
    }
    const duplicateKey = [a.source_id, a.target_id, a.predicate, stable(a.scope), stable(a.conditions), a.outcome].join('\u0000');
    if (duplicateAssertions.has(duplicateKey)) errors.push(`duplicate compatibility assertion for ${a.source_id} ${a.predicate} ${a.target_id} with same scope, conditions and outcome`);
    duplicateAssertions.add(duplicateKey);
    for (const eid of a.evidence_ids) {
      const e = evidence.get(eid);
      if (!e) errors.push(`assertion ${a.id} references missing evidence ${eid}`);
      else if (![a.source_id, a.target_id].every(id => e.product_ids.includes(id))) errors.push(`evidence ${eid} does not identify both assertion products`);
    }
    if (['accepted', 'rejected', 'disputed', 'retracted', 'superseded'].includes(a.review_state) && !reviewMatches(a, data.reviews)) errors.push(`assertion ${a.id} state ${a.review_state} lacks matching current-revision review decision`);
    if (a.review_state === 'accepted' && a.evidence_ids.length === 0) errors.push(`accepted assertion ${a.id} lacks evidence`);
    if (a.supersedes && (!assertions.has(a.supersedes) || a.supersedes === a.id)) errors.push(`assertion ${a.id} supersedes missing or itself`);
  }
  for (const r of data.reviews) {
    const a = assertions.get(r.assertion_id);
    if (!a) errors.push(`review ${r.id} references missing assertion`);
    else if (r.assertion_revision > a.revision) errors.push(`review ${r.id} references a future assertion revision`);
  }
  for (const a of data.assertions) {
    const currentDecisions = data.reviews.filter(r => r.assertion_id === a.id && r.assertion_revision === a.revision).map(r => r.decision);
    if (new Set(currentDecisions).size > 1) errors.push(`assertion ${a.id} has contradictory decisions for current revision`);
  }
  // Detect cycles even when every referenced assertion exists.
  for (const a of data.assertions) {
    const seen = new Set([a.id]); let cursor = a;
    while (cursor?.supersedes && assertions.has(cursor.supersedes)) {
      if (seen.has(cursor.supersedes)) { errors.push(`assertion supersession cycle includes ${a.id}`); break; }
      seen.add(cursor.supersedes); cursor = assertions.get(cursor.supersedes);
    }
  }
  if (data.manifest.fictional_fixture !== true) errors.push('Phase 01 validator accepts fictional fixtures only; production release is out of scope');
  return errors;
}

export function resolveVerdict(assertions, query, reviews = []) {
  const applicable = assertions.filter(a => a.source_id === query.source_id && a.target_id === query.target_id &&
    a.predicate === query.predicate && a.evidence_ids.length > 0 &&
    (a.review_state === 'accepted' || a.review_state === 'disputed') &&
    reviewMatches(a, reviews) &&
    a.scope.market !== undefined && query.market !== undefined && a.scope.market === query.market &&
    (a.scope.source_revision === undefined || (query.source_revision !== undefined && a.scope.source_revision === query.source_revision)) &&
    (a.scope.target_revision === undefined || (query.target_revision !== undefined && a.scope.target_revision === query.target_revision)) &&
    (a.scope.source_variant_id === undefined || a.scope.source_variant_id === query.source_variant_id) &&
    (a.scope.target_variant_id === undefined || a.scope.target_variant_id === query.target_variant_id) &&
    a.conditions.every(c => conditionMatches(c, query)));
  if (!applicable.length) return 'unknown';
  if (applicable.some(a => a.review_state === 'disputed') || new Set(applicable.map(a => a.outcome)).size > 1) return 'disputed';
  if (applicable.some(a => a.outcome === 'conditional')) return 'conditional';
  return applicable[0].outcome;
}
