import assert from 'node:assert/strict';
import { currentUser, authenticate, signOut, ApiError } from '../dist/auth-api.js';

const user = { id: 1, name: 'Анна', email: 'anna@example.com' };
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
let calls = [];
globalThis.fetch = async (path, options) => {
  calls.push({ path, options });
  if (path.endsWith('/csrf')) return json({ csrfToken: 'test-token' });
  if (path.endsWith('/logout')) return new Response(null, { status: 204 });
  return json({ user });
};
assert.deepEqual(await currentUser(), user);
assert.deepEqual(await authenticate('register', { name: 'Анна', email: user.email, password: 'test-password' }), user);
assert.equal(calls[2].options.headers['X-CSRF-Token'], 'test-token');
assert.equal(JSON.parse(calls[2].options.body).name, 'Анна');
await signOut();
assert.equal(calls[4].path, '/api/auth/logout');
assert.equal(calls[4].options.headers['X-CSRF-Token'], 'test-token');
globalThis.fetch = async () => json({ error: {} }, 401);
assert.equal(await currentUser(), null);
globalThis.fetch = async () => json({ error: {} }, 404);
await assert.rejects(currentUser(), (error) => error instanceof ApiError && error.status === 404);
globalThis.fetch = async () => new Response('{broken', { status: 200 });
await assert.rejects(currentUser(), /Invalid user response/);
globalThis.fetch = async () => { throw new TypeError('network'); };
await assert.rejects(currentUser(), TypeError);
console.log('Проверки клиента API аккаунтов пройдены.');
