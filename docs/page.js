import { findDemoFindings, findDemoBagFindings } from './lookup-core.js';

const form = document.querySelector('#search');
const input = document.querySelector('#model');
const mode = document.querySelector('#mode');
const sample = document.querySelector('#sample');
const results = document.querySelector('#results');
const response = await fetch('./fixture.json');
if (!response.ok) throw new Error('Unable to load fictional fixture');
const data = await response.json();

function show(message) {
  results.replaceChildren();
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  results.append(paragraph);
}
function search() {
  try {
    const findings = mode.value === 'bag'
      ? findDemoBagFindings(data, input.value)
      : findDemoFindings(data, input.value);
    if (!findings.length) return show('Unknown — no record found');
    results.replaceChildren();
    for (const finding of findings) {
      const card = document.createElement('article');
      const title = document.createElement('h3');
      title.textContent = `${mode.value === 'bag' ? finding.vacuum : finding.bag} — ${finding.finding}`;
      card.append(title);
      for (const text of [
        `Recorded direction: ${finding.identifiers.join(', ') || finding.bagModel || finding.bag} → ${finding.vacuumModel}`,
        `Review: ${finding.reviewState}`,
        `Scope: ${Object.entries(finding.scope).map(([k,v]) => `${k}: ${v}`).join(', ')}`,
        ...finding.conditions.map(c => `Condition: ${c.kind} · ${c.operator} · ${c.value}`),
        `Evidence: ${finding.evidence.join(' ')}`
      ]) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        card.append(paragraph);
      }
      results.append(card);
    }
  } catch (error) { show(error.message); }
}
form.addEventListener('submit', event => { event.preventDefault(); search(); });
mode.addEventListener('change', () => {
  const bag = mode.value === 'bag';
  document.querySelector('#identifier-label').textContent = bag ? 'Replacement bag identifier' : 'Vacuum model identifier';
  sample.textContent = bag ? 'DEMO-BAG-001' : 'V-0001';
  input.placeholder = sample.textContent;
  input.value = '';
  show('Enter an identifier to search.');
});
sample.addEventListener('click', () => { input.value = sample.textContent; search(); });
