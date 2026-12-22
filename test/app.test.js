import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { start } from '../server.js';

const credentials = { username: 'demo-author', password: 'local-fixture-password' };
const sessionCookie = 'sqlinj_secure_session';
const tokenFrom = (html) => {
  const match = html.match(/name="csrfToken" value="([0-9a-f]{64})"/);
  assert.ok(match, 'page contains a CSRF token');
  return match[1];
};

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'sqlinjection-secure-'));
  if (!t.cleanupDirs) {
    t.cleanupDirs = [];
    t.servers = [];
    t.after(async () => {
      await Promise.all(t.servers.map(close));
      await Promise.all(t.cleanupDirs.map((directory) => rm(directory, { force: true, recursive: true })));
    });
  }
  t.cleanupDirs.push(dir);
  return {
    SECURE_PORT: '0',
    SECURE_DB_PATH: join(dir, 'test.sqlite'),
    SECURE_JWT_SECRET: 'a'.repeat(64),
    SECURE_BOOTSTRAP_USERNAME: credentials.username,
    SECURE_BOOTSTRAP_PASSWORD: credentials.password
  };
}

function client(server) {
  const base = 'http://127.0.0.1:' + server.address().port;
  const cookies = new Map();
  async function request(path, fields, headers = {}) {
    const options = { redirect: 'manual', headers: { ...headers } };
    if (cookies.size && !options.headers.Cookie) {
      options.headers.Cookie = [...cookies.values()].join('; ');
    }
    if (fields !== undefined) {
      options.method = 'POST';
      options.headers.Origin ??= base;
      options.body = new URLSearchParams(fields);
    }
    const response = await fetch(base + path, options);
    for (const line of response.headers.getSetCookie()) {
      const value = line.split(';', 1)[0];
      const separator = value.indexOf('=');
      const name = value.slice(0, separator);
      if (line.includes('Expires=Thu, 01 Jan 1970')) cookies.delete(name);
      else cookies.set(name, value);
    }
    return { response, body: await response.text() };
  }
  async function signIn(account = credentials) {
    const page = await request('/secure/login');
    assert.equal(page.response.status, 200);
    assert.equal(page.response.headers.get('referrer-policy'), 'same-origin');
    const login = await request('/secure/login', { ...account, csrfToken: tokenFrom(page.body) });
    assert.equal(login.response.status, 303);
    assert.equal(login.response.headers.get('location'), '/secure');
    assert.ok(login.response.headers.getSetCookie().some((line) => line.startsWith(sessionCookie + '=') &&
      line.includes('HttpOnly') && line.includes('SameSite=Strict')));
    return tokenFrom((await request('/secure')).body);
  }
  return { request, signIn, cookies };
}

async function close(server) {
  if (server.listening) {
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
}

test('normal login, publishing, literal search, logout and session revocation', async (t) => {
  const env = await fixture(t);
  const server = await start(env);
  t.servers.push(server);
  const c = client(server);
  assert.equal((await c.request('/healthz')).response.status, 200);
  assert.equal((await c.request('/secure')).response.headers.get('location'), '/secure/login');
  const csrfToken = await c.signIn();
  const title = "O'Connor's notes";
  const created = await c.request('/secure/create-post', { title, content: 'Plants & gardens', csrfToken });
  assert.equal(created.response.status, 303);
  const published = await c.request(created.response.headers.get('location'));
  assert.match(published.body, /Post published/);
  assert.match(published.body, /Plants &amp; gardens/);
  const found = await c.request('/secure?search=' + encodeURIComponent("O'Connor"));
  assert.match(found.body, /Plants &amp; gardens/);
  assert.match((await c.request('/secure?search=unmatched')).body, /No posts found/);
  assert.equal((await c.request('/secure?search=a&search=b')).response.status, 400);
  const earlierCookie = c.cookies.get(sessionCookie);
  const logout = await c.request('/logout', { csrfToken });
  assert.equal(logout.response.headers.get('location'), '/secure/login');
  const old = await c.request('/secure', undefined, { Cookie: earlierCookie });
  assert.equal(old.response.headers.get('location'), '/secure/login');
});

test('rejects invalid credentials, missing CSRF, foreign origin and invalid form fields', async (t) => {
  const server = await start(await fixture(t));
  t.servers.push(server);
  const c = client(server);
  const login = await c.request('/secure/login');
  const nullOrigin = await c.request('/secure/login', {
    ...credentials, csrfToken: tokenFrom(login.body)
  }, { Origin: 'null' });
  assert.equal(nullOrigin.response.status, 403);
  assert.equal(nullOrigin.body, 'Request origin rejected.');
  const wrongCredentials = await c.request('/secure/login', {
    ...credentials, password: 'incorrect-password', csrfToken: tokenFrom(login.body)
  });
  assert.equal(wrongCredentials.response.status, 401);
  assert.equal((await c.request('/secure/login', credentials)).response.status, 403);
  const csrfToken = await c.signIn();
  assert.equal((await c.request('/secure/create-post', { title: 'Draft', content: 'example' })).response.status, 403);
  assert.equal((await c.request('/secure/create-post', { title: 'Draft', content: 'example', csrfToken },
    { Origin: 'http://127.0.0.1:3000' })).response.status, 403);
  assert.equal((await c.request('/secure/create-post', { title: '', content: 'example', csrfToken })).response.status, 400);
  assert.match((await c.request('/secure')).body, /No posts found/);
});

test('persists posts over restart and keeps independently configured databases apart', async (t) => {
  const env = await fixture(t);
  const otherEnv = { ...await fixture(t), SECURE_JWT_SECRET: 'b'.repeat(64) };
  const first = await start(env);
  t.servers.push(first);
  const other = await start(otherEnv);
  t.servers.push(other);
  const author = client(first);
  const csrfToken = await author.signIn();
  assert.equal((await author.request('/secure/create-post', {
    title: 'Persistence marker', content: 'Stored in the first database', csrfToken
  })).response.status, 303);
  const otherClient = client(other);
  const cross = await otherClient.request('/secure', undefined, { Cookie: author.cookies.get(sessionCookie) });
  assert.equal(cross.response.headers.get('location'), '/secure/login');
  await otherClient.signIn();
  assert.match((await otherClient.request('/secure')).body, /No posts found/);

  await close(first);
  const restarted = await start({ ...env, SECURE_BOOTSTRAP_USERNAME: '', SECURE_BOOTSTRAP_PASSWORD: '' });
  t.servers.push(restarted);
  const again = client(restarted);
  await again.signIn();
  assert.match((await again.request('/secure')).body, /Stored in the first database/);
});

test('refuses a pre-existing database that belongs to a different app', async (t) => {
  const env = await fixture(t);
  const legacy = new DatabaseSync(env.SECURE_DB_PATH);
  legacy.exec('CREATE TABLE legacy (id INTEGER PRIMARY KEY)');
  legacy.close();
  await assert.rejects(start(env), /Choose an empty path or a database created by this secure app/);
  const unchanged = new DatabaseSync(env.SECURE_DB_PATH, { readOnly: true });
  try {
    assert.deepEqual(unchanged.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all().map((row) => row.name), ['legacy']);
  } finally {
    unchanged.close();
  }
});

test('search applies visibility for both the title and the content', async (t) => {
  const env = await fixture(t);
  const server = await start(env);
  t.servers.push(server);
  const anotherUser = { ...credentials, username: 'demo-reader' };
  const db = new DatabaseSync(env.SECURE_DB_PATH);
  try {
    db.prepare('INSERT INTO users (username, password_hash) SELECT ?, password_hash FROM users WHERE username = ?')
      .run(anotherUser.username, credentials.username);
  } finally {
    db.close();
  }

  const owner = client(server);
  const csrfToken = await owner.signIn();
  const posts = [
    { title: 'Title restriction marker', content: 'Private first body' },
    { title: 'Private second title', content: 'Content restriction marker' },
    { title: 'Shared marker', content: 'Visible to both accounts' }
  ];
  for (const post of posts.slice(0, 2)) {
    assert.equal((await owner.request('/secure/create-post', { ...post, visibility: 'private', csrfToken })).response.status, 303);
  }
  assert.equal((await owner.request('/secure/create-post', { ...posts[2], visibility: 'shared', csrfToken })).response.status, 303);
  assert.equal((await owner.request('/secure/create-post', { title: 'Invalid visibility', content: '', visibility: 'unknown', csrfToken })).response.status, 400);
  for (const search of ['Title restriction marker', 'Content restriction marker']) {
    assert.match((await owner.request('/secure?search=' + encodeURIComponent(search))).body, /Private/);
  }

  const reader = client(server);
  await reader.signIn(anotherUser);
  const listing = await reader.request('/secure');
  assert.match(listing.body, /Shared marker/);
  assert.doesNotMatch(listing.body, /Private first body|Private second title|Invalid visibility/);
  for (const search of ['Title restriction marker', 'Content restriction marker']) {
    const result = await reader.request('/secure?search=' + encodeURIComponent(search) + '&sort=oldest');
    assert.equal(result.response.status, 200);
    assert.match(result.body, /No posts found/);
  }
});

test('permits only supported sort options and preserves literal search of stored text', async (t) => {
  const env = await fixture(t);
  const server = await start(env);
  t.servers.push(server);
  const c = client(server);
  const csrfToken = await c.signIn();
  for (const title of ["O'Connor's 100%_notes", 'General notes']) {
    assert.equal((await c.request('/secure/create-post', { title, content: 'saved content', csrfToken })).response.status, 303);
  }
  const titles = (body) => Array.from(body.matchAll(/<h3>(.*?)<\/h3>/g), (match) => match[1]);
  const newest = await c.request('/secure');
  assert.deepEqual(titles(newest.body), ['General notes', 'O&#39;Connor&#39;s 100%_notes']);
  const oldest = await c.request('/secure?sort=oldest');
  assert.deepEqual(titles(oldest.body), [...titles(newest.body)].reverse());
  for (const option of ['unknown', 'oldest&sort=newest', '']) {
    assert.equal((await c.request('/secure?sort=' + option)).response.status, 400);
  }

  await close(server);
  const restarted = await start({ ...env, SECURE_BOOTSTRAP_USERNAME: '', SECURE_BOOTSTRAP_PASSWORD: '' });
  t.servers.push(restarted);
  const afterRestart = client(restarted);
  await afterRestart.signIn();
  const result = await afterRestart.request('/secure?sort=oldest&search=' + encodeURIComponent('100%_'));
  assert.deepEqual(titles(result.body), ['O&#39;Connor&#39;s 100%_notes']);
});

test('rejects malformed cookies and expires the cookie when the server session expires', async (t) => {
  const env = await fixture(t);
  const server = await start(env);
  t.servers.push(server);
  const c = client(server);
  const invalid = await c.request('/secure', undefined, { Cookie: sessionCookie + '=not-a-session' });
  assert.equal(invalid.response.status, 303);
  assert.equal(invalid.response.headers.get('location'), '/secure/login');
  assert.ok(invalid.response.headers.getSetCookie().some((line) => line.startsWith(sessionCookie + '=;')));
  await c.signIn();
  const db = new DatabaseSync(env.SECURE_DB_PATH);
  try {
    db.prepare('UPDATE sessions SET expires = ?').run(0);
  } finally {
    db.close();
  }
  const expired = await c.request('/secure');
  assert.equal(expired.response.status, 303);
  assert.equal(expired.response.headers.get('location'), '/secure/login');
  assert.ok(expired.response.headers.getSetCookie().some((line) => line.startsWith(sessionCookie + '=;')));
});

test('returns a generic response and log event when the storage layer fails', async (t) => {
  const env = await fixture(t);
  const events = [];
  const server = await start(env, { error: (event) => events.push(JSON.parse(event)) });
  t.servers.push(server);
  const c = client(server);
  const csrfToken = await c.signIn();
  const db = new DatabaseSync(env.SECURE_DB_PATH);
  try {
    db.exec("CREATE TRIGGER fixture_storage_failure BEFORE INSERT ON posts BEGIN SELECT RAISE(ABORT, 'fixture-only database detail'); END;");
  } finally {
    db.close();
  }
  const failed = await c.request('/secure/create-post', {
    title: 'Unpublished fixture', content: 'fixture content', csrfToken
  });
  assert.equal(failed.response.status, 500);
  assert.equal(failed.body, 'An unexpected error occurred.');
  assert.deepEqual(events, [{ event: 'request_failed', method: 'POST', category: 'database' }]);
  assert.match((await c.request('/secure')).body, /No posts found/);
});

test('migrates the Secure v1 schema without losing accounts, posts or sessions table', async (t) => {
  const env = await fixture(t);
  const db = new DatabaseSync(env.SECURE_DB_PATH);
  const salt = 'a'.repeat(32);
  const hash = salt + ':' + scryptSync(credentials.password, salt, 64).toString('hex');
  try {
    db.exec(
      'PRAGMA application_id = 1397836883; PRAGMA user_version = 1;' +
      'CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL);' +
      'CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id));' +
      'CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);'
    );
    db.prepare('INSERT INTO users (id, username, password_hash) VALUES (1, ?, ?)').run(credentials.username, hash);
    db.prepare('INSERT INTO posts (id, title, content, user_id) VALUES (1, ?, ?, 1)').run('Existing Secure v1 post', 'Retained after upgrade');
  } finally {
    db.close();
  }
  const server = await start({ ...env, SECURE_BOOTSTRAP_USERNAME: '', SECURE_BOOTSTRAP_PASSWORD: '' });
  t.servers.push(server);
  const c = client(server);
  await c.signIn();
  assert.match((await c.request('/secure')).body, /Retained after upgrade/);
  const migrated = new DatabaseSync(env.SECURE_DB_PATH, { readOnly: true });
  try {
    assert.equal(migrated.prepare('PRAGMA user_version').get().user_version, 2);
    assert.equal(migrated.prepare('SELECT visibility FROM posts WHERE id = 1').get().visibility, 'shared');
    assert.equal(migrated.prepare('SELECT COUNT(*) AS total FROM sessions').get().total, 1);
  } finally {
    migrated.close();
  }
});
