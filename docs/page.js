import { findDemoFindings, findDemoBagFindings } from './lookup-core.js';

const form = document.querySelector('#search');
const input = document.querySelector('#model');
const mode = document.querySelector('#mode');
const sample = document.querySelector('#sample');
const results = document.querySelector('#results');
const copyButton = document.querySelector('#copy-link');
const copyStatus = document.querySelector('#copy-status');
const response = await fetch('./fixture.json');
if (!response.ok) throw new Error('Unable to load fictional fixture');
const data = await response.json();

function show(message) {
  results.replaceChildren();
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  results.append(paragraph);
}

function setMode(value) {
  mode.value = value;
  const bag = value === 'bag';
  document.querySelector('#identifier-label').textContent = bag ? 'Replacement bag identifier' : 'Vacuum model identifier';
  sample.textContent = bag ? 'DEMO-BAG-001' : 'V-0001';
  input.placeholder = sample.textContent;
}

function readShareFragment() {
  const raw = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
  if (!raw) return null;
  const parts = raw.split('&');
  if (parts.length !== 3) return null;
  const values = Object.create(null);
  try {
    for (const part of parts) {
      const separator = part.indexOf('=');
      if (separator < 1) return null;
      const key = decodeURIComponent(part.slice(0, separator));
      if (Object.hasOwn(values, key)) return null;
      values[key] = decodeURIComponent(part.slice(separator + 1));
    }
  } catch {
    return null;
  }
  if (values.lookup !== 'v1' || !['vacuum', 'bag'].includes(values.mode) || !values.id) return null;
  return { mode: values.mode, identifier: values.id };
}

function updateShareFragment() {
  const fragment = '#lookup=v1&mode=' + encodeURIComponent(mode.value) + '&id=' + encodeURIComponent(input.value);
  history.replaceState(null, '', location.pathname + location.search + fragment);
}

function search(updateUrl = true) {
  try {
    if (updateUrl) updateShareFragment();
    copyButton.hidden = false;
    copyStatus.textContent = '';
    const findings = mode.value === 'bag'
      ? findDemoBagFindings(data, input.value)
      : findDemoFindings(data, input.value);
    if (!findings.length) return show('Unknown — no record found');
    results.replaceChildren();
    for (const finding of findings) {
      const card = document.createElement('article');
      const title = document.createElement('h3');
      title.textContent = (mode.value === 'bag' ? finding.vacuum : finding.bag) + ' — ' + finding.finding;
      card.append(title);
      for (const text of [
        'Recorded direction: ' + (finding.identifiers.join(', ') || finding.bagModel || finding.bag) + ' → ' + finding.vacuumModel,
        'Review: ' + finding.reviewState,
        'Scope: ' + Object.entries(finding.scope).map(([k, v]) => k + ': ' + v).join(', '),
        ...finding.conditions.map(c => 'Condition: ' + c.kind + ' · ' + c.operator + ' · ' + c.value),
        'Evidence: ' + finding.evidence.join(' ')
      ]) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        card.append(paragraph);
      }
      results.append(card);
    }
  } catch (error) {
    show(error.message);
  }
}

function restoreFromFragment() {
  const share = readShareFragment();
  if (!share) {
    setMode('vacuum');
    input.value = '';
    copyButton.hidden = true;
    copyStatus.textContent = '';
    show('Enter a model identifier to search.');
    return;
  }
  setMode(share.mode);
  input.value = share.identifier;
  search(false);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  search();
});
mode.addEventListener('change', () => {
  setMode(mode.value);
  input.value = '';
  copyButton.hidden = true;
  copyStatus.textContent = '';
  history.replaceState(null, '', location.pathname + location.search);
  show('Enter an identifier to search.');
});
sample.addEventListener('click', () => {
  input.value = sample.textContent;
  search();
});
copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    copyStatus.textContent = 'Result link copied.';
  } catch {
    copyStatus.textContent = 'Could not copy automatically. Copy the address from your browser.';
  }
});
window.addEventListener('popstate', restoreFromFragment);

restoreFromFragment();
