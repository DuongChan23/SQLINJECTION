const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sqli-integration-'));
process.env.DB_PATH = path.join(tempDir, 'integration.sqlite');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-only-secret-not-for-production';

const { app } = require('../server');
const { db, initDatabase } = require('../database/database');

let server;
let baseUrl;

function updateCookieJar(response, jar) {
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(';', 1)[0];
    const separator = pair.indexOf('=');
    if (separator > 0) {
      jar.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  }
}

async function request(pathname, options = {}, jar = new Map()) {
  const headers = { ...(options.headers || {}) };
  let body;

  if (options.form !== undefined) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(options.form).toString();
  }

  if (jar.size > 0) {
    headers.Cookie = [...jar.entries()].map(([key, value]) => key + '=' + value).join('; ');
  }

  const response = await fetch(baseUrl + pathname, {
    method: options.method || (body === undefined ? 'GET' : 'POST'),
    headers,
    body,
    redirect: 'manual'
  });

  updateCookieJar(response, jar);
  return response;
}

test.before(async () => {
  await initDatabase();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

test('vulnerable SQLi and secure comparison routes behave as documented', async () => {
  const vulnerableCookies = new Map();

  // This is a deliberate SQL injection proof against the local training route.
  const vulnerableLogin = await request('/login', {
    method: 'POST',
    form: { username: "admin' OR '1'='1", password: 'incorrect-password' }
  }, vulnerableCookies);

  assert.equal(vulnerableLogin.status, 302);
  assert.equal(vulnerableLogin.headers.get('location'), '/');
  assert.ok(vulnerableCookies.has('jwt-token'));
  assert.ok(vulnerableCookies.has('csrf-token'));

  const vulnerableBlog = await request('/', {}, vulnerableCookies);
  assert.equal(vulnerableBlog.status, 200);
  assert.match(await vulnerableBlog.text(), /Frontend vs Backend/);

  const vulnerableSearch = await request(
    '/?search=' + encodeURIComponent("%' OR 1=1 -- "),
    {},
    vulnerableCookies
  );
  assert.equal(vulnerableSearch.status, 200);
  assert.match(await vulnerableSearch.text(), /Frontend vs Backend/);

  const missingVulnerableCsrf = await request('/create-post', {
    method: 'POST',
    form: { title: 'CSRF check', content: 'missing token' }
  }, vulnerableCookies);
  assert.equal(missingVulnerableCsrf.status, 403);

  // The same injection string is treated as a literal username by the secure route.
  const anonymousSecureAccess = await request('/secure', {});
  assert.equal(anonymousSecureAccess.status, 302);
  assert.equal(anonymousSecureAccess.headers.get('location'), '/secure/login');

  const secureCookies = new Map();
  const secureLoginPage = await request('/secure/login', {}, secureCookies);
  assert.equal(secureLoginPage.status, 200);
  const csrfToken = secureCookies.get('csrf-token');
  assert.ok(csrfToken);

  const rejectedInjection = await request('/secure/login', {
    method: 'POST',
    form: {
      username: "admin' OR '1'='1",
      password: 'incorrect-password',
      csrfToken
    }
  }, secureCookies);
  assert.equal(rejectedInjection.status, 401);

  const secureLogin = await request('/secure/login', {
    method: 'POST',
    form: { username: 'admin', password: 'admin', csrfToken }
  }, secureCookies);
  assert.equal(secureLogin.status, 302);
  assert.equal(secureLogin.headers.get('location'), '/secure');
  assert.ok(secureCookies.has('jwt-token'));

  const secureBlog = await request('/secure', {}, secureCookies);
  assert.equal(secureBlog.status, 200);
  assert.match(await secureBlog.text(), /Frontend vs Backend/);

  const secureSearch = await request(
    '/secure?search=' + encodeURIComponent("%' OR 1=1 -- "),
    {},
    secureCookies
  );
  assert.equal(secureSearch.status, 200);
  assert.match(await secureSearch.text(), /No posts found/);

  const missingSecureCsrf = await request('/secure/create-post', {
    method: 'POST',
    form: { title: 'CSRF check', content: 'missing token' }
  }, secureCookies);
  assert.equal(missingSecureCsrf.status, 403);

  const currentCsrf = secureCookies.get('csrf-token');
  const createPost = await request('/secure/create-post', {
    method: 'POST',
    form: {
      title: 'Secure integration test post',
      content: 'Created with a prepared statement.',
      csrfToken: currentCsrf
    }
  }, secureCookies);
  assert.equal(createPost.status, 302);
  assert.equal(createPost.headers.get('location'), '/secure');

  const securePost = await request('/secure', {}, secureCookies);
  assert.match(await securePost.text(), /Secure integration test post/);

  const logout = await request('/logout', {
    method: 'POST',
    form: { csrfToken: secureCookies.get('csrf-token') }
  }, secureCookies);
  assert.equal(logout.status, 302);
  assert.equal(logout.headers.get('location'), '/login');
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
  await new Promise((resolve, reject) => {
    db.close((error) => error ? reject(error) : resolve());
  });
  fs.rmSync(tempDir, { recursive: true, force: true });
});
