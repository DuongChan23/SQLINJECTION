const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'database.db');
fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });

const db = new sqlite3.Database(dbPath);
db.configure('busyTimeout', 5000);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (error) {
      if (error) return reject(error);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) return reject(error);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) return reject(error);
      resolve(rows);
    });
  });
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return salt + ':' + hash;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const parts = storedHash.split(':');
  const salt = parts[0];
  const expected = Buffer.from(parts[1], 'hex');
  const actual = crypto.scryptSync(String(password), salt, 64);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

async function initDatabase() {
  await run('PRAGMA foreign_keys = ON');
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      password_hash TEXT
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT,
      user_id INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  const columns = await all('PRAGMA table_info(users)');
  if (!columns.some((column) => column.name === 'password_hash')) {
    await run('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }

  const userCount = await get('SELECT COUNT(*) AS count FROM users');
  if (userCount.count === 0) {
    const demoUsers = [
      ['admin', 'admin'],
      ['theTechGuy', 'pass12345'],
      ['Hack3rOne', 'aaa2568'],
      ['Rand0mUser', '6689bbp'],
      ['demo_user', 'demo1234']
    ];

    for (const [username, password] of demoUsers) {
      await run(
        'INSERT INTO users (username, password, password_hash) VALUES (?, ?, ?)',
        [username, password, hashPassword(password)]
      );
    }
  } else {
    const usersWithoutHash = await all(
      'SELECT id, password FROM users WHERE password_hash IS NULL OR password_hash = ?',
      ['']
    );
    for (const user of usersWithoutHash) {
      await run('UPDATE users SET password_hash = ? WHERE id = ?', [
        hashPassword(user.password),
        user.id
      ]);
    }
  }

  const postCount = await get('SELECT COUNT(*) AS count FROM posts');
  if (postCount.count === 0) {
    const demoPosts = [
      ['Frontend vs Backend', 'Understand the roles and responsibilities of each side.', 'admin'],
      ['What is an API?', 'APIs let apps talk to each other.', 'theTechGuy'],
      ['Clean Code Tips', 'Meaningful names and small functions go a long way.', 'admin'],
      ['Database Basics', 'Learn SQL before diving into complex systems.', 'Hack3rOne'],
      ['Version Control', 'Git is a must-have tool for every developer.', 'theTechGuy'],
      ['Responsive Design', 'Mobile-first design improves user experience.', 'admin'],
      ['Cybersecurity 101', 'Never trust user input. Validate everything.', 'Hack3rOne']
    ];

    for (const [title, content, username] of demoPosts) {
      const user = await get('SELECT id FROM users WHERE username = ?', [username]);
      if (user) {
        await run(
          'INSERT INTO posts (title, content, user_id) VALUES (?, ?, ?)',
          [title, content, user.id]
        );
      }
    }
  }
}

// Kept as a backwards-compatible name. Initialization is now idempotent and never drops tables.
const seedDatabase = initDatabase;

module.exports = { db, initDatabase, seedDatabase, hashPassword, verifyPassword, dbPath };
