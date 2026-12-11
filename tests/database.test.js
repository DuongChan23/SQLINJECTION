const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sqli-lab-'));
process.env.DB_PATH = path.join(tempDir, 'test.sqlite');

const { db, initDatabase, verifyPassword } = require('../database/database');

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => error ? reject(error) : resolve(row));
  });
}

test('database initialization creates demo accounts and posts', async () => {
  await initDatabase();
  const admin = await get('SELECT username, password, password_hash FROM users WHERE username = ?', ['admin']);
  const postCount = await get('SELECT COUNT(*) AS count FROM posts');

  assert.equal(admin.username, 'admin');
  assert.equal(admin.password, 'admin');
  assert.equal(verifyPassword('admin', admin.password_hash), true);
  assert.equal(verifyPassword('wrong-password', admin.password_hash), false);
  assert.ok(postCount.count > 0);
});

test('database initialization is idempotent and does not erase posts', async () => {
  const before = await get('SELECT COUNT(*) AS count FROM posts');
  await initDatabase();
  const after = await get('SELECT COUNT(*) AS count FROM posts');
  assert.equal(after.count, before.count);
});

test.after(async () => {
  await new Promise((resolve, reject) => db.close((error) => error ? reject(error) : resolve()));
  fs.rmSync(tempDir, { recursive: true, force: true });
});
