// Shared by the local page and CLI. Call only with the validated fictional fixture.
export function findDemoFindings(data, identifier) {
  const matches = data.products.filter(p => p.kind === 'model' && p.category === 'vacuum_cleaner' &&
    (p.model_number === identifier || p.identifiers.some(i => i.scheme === 'model_number' && i.value === identifier)));
  if (matches.length > 1) throw new Error('Model identifier is ambiguous in this demo');
  if (!matches.length) return [];
  return recordedFindings(data, a => a.target_id === matches[0].id);
}

export function findDemoBagFindings(data, identifier) {
  const matches = data.products.filter(p => p.category === 'vacuum_bag' &&
    (p.model_number === identifier || p.identifiers.some(i => i.value === identifier)));
  if (matches.length > 1) throw new Error('Bag identifier is ambiguous in this demo');
  if (!matches.length) return [];
  return recordedFindings(data, a => a.source_id === matches[0].id);
}

function recordedFindings(data, matches) {
  const superseded = new Set(data.assertions.map(a => a.supersedes).filter(Boolean));
  const products = new Map(data.products.map(p => [p.id, p]));
  const evidence = new Map(data.evidence.map(e => [e.id, e]));
  return data.assertions
    .filter(a => matches(a) && a.predicate === 'consumable_for' &&
      products.get(a.source_id)?.category === 'vacuum_bag' &&
      products.get(a.target_id)?.category === 'vacuum_cleaner' &&
      a.review_state === 'accepted' && !superseded.has(a.id))
    .map(a => ({
      bag: products.get(a.source_id).name,
      identifiers: products.get(a.source_id).identifiers.map(i => i.value),
      vacuum: products.get(a.target_id).name,
      vacuumModel: products.get(a.target_id).model_number,
      bagModel: products.get(a.source_id).model_number,
      reviewState: a.review_state,
      finding: a.outcome, scope: a.scope, conditions: a.conditions,
      evidence: a.evidence_ids.map(id => evidence.get(id).summary)
    }));
}
