/* Shared test setup: in-memory database + fake Firebase token verification.
   Tokens: admin-token (admin), user-token (Sara), user2-token (Omar). */
process.env.DB_FILE = ':memory:';

const firebaseAdmin = require('../src/config/firebaseAdmin');
const IDENTITIES = {
  'admin-token': { uid: 'a1', email: 'admin@test.com', name: 'Admin', role: 'admin' },
  'user-token': { uid: 'u1', email: 'sara@test.com', name: 'Sara Ali' },
  'user2-token': { uid: 'u2', email: 'omar@test.com', name: 'Omar Hassan' }
};
const fakeAuth = {
  verifyIdToken: async token => {
    if (IDENTITIES[token]) return IDENTITIES[token];
    const err = new Error('bad token'); err.code = 'auth/invalid-id-token'; throw err;
  }
};
Object.defineProperty(firebaseAdmin, 'auth', { value: () => fakeAuth, configurable: true });

const app = require('../src/server');

function setup(test, prefix) {
  let server, base;
  test.before(async () => {
    await new Promise(r => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}/api`;
  });
  test.after(() => server.close());
  return (path, { method = 'GET', token, body } = {}) =>
    fetch(base + path, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
    }).then(async r => ({ status: r.status, json: await r.json() }));
}

module.exports = { setup, app };
