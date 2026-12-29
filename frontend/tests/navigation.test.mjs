import assert from 'node:assert/strict';
import { installNavigation, navigate, trackUnsaved } from '../dist/navigation.js';

const listeners = new Map();
globalThis.window = { addEventListener: (name, handler) => listeners.set(name, handler), confirm: () => false };
globalThis.document = { addEventListener() {} };
globalThis.location = { href: 'http://localhost/#/recipes' };
let lastGo;
globalThis.history = {
  state: null,
  replaceState(state, _title, url) { this.state = state; location.href = String(url); },
  pushState(state, _title, url) { this.state = state; location.href = String(url); },
  go(delta) { lastGo = delta; },
};
let renders = 0;
installNavigation(() => { renders++; });
navigate('#/recipes/new');
assert.equal(location.href, 'http://localhost/#/recipes/new');
let dirty = true;
const stop = trackUnsaved(() => dirty);
navigate('#/menu');
assert.equal(location.href, 'http://localhost/#/recipes/new');
assert.equal(renders, 1);
let blocked = false;
let unload = { preventDefault() { blocked = true; }, returnValue: undefined };
listeners.get('beforeunload')(unload);
assert.equal(blocked, true);
assert.equal(unload.returnValue, '');
location.href = 'http://localhost/#/recipes';
listeners.get('popstate')({ state: { cookbookNavigationIndex: 0 } });
assert.equal(lastGo, 1);
location.href = 'http://localhost/#/recipes/new';
listeners.get('popstate')({ state: { cookbookNavigationIndex: 1 } });
assert.equal(renders, 1);
dirty = false;
blocked = false;
listeners.get('beforeunload')({ preventDefault() { blocked = true; }, returnValue: undefined });
assert.equal(blocked, false);
stop();
navigate('#/menu');
assert.equal(location.href, 'http://localhost/#/menu');
assert.equal(renders, 2);
console.log('Проверки защиты черновика пройдены.');
