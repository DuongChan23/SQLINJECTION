import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(file, initialUser) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file, { timeout: 5000 });
  try {
    db.exec('BEGIN IMMEDIATE');
    const schema = db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all();
    const version = db.prepare('PRAGMA user_version').get().user_version;
    const appId = db.prepare('PRAGMA application_id').get().application_id;
    if (schema.length === 0 && version === 0 && appId === 0) {
      if (!initialUser) throw new Error('Set SECURE_BOOTSTRAP_USERNAME and SECURE_BOOTSTRAP_PASSWORD for first start.');
      db.exec('PRAGMA application_id = 1397836883; PRAGMA user_version = 1;');
      db.exec(
        'CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL);' +
        'CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id));' +
        'CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);'
      );
      db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(initialUser.username, initialUser.hash);
    } else if (appId !== 1397836883 || version !== 1) {
      throw new Error('Choose an empty path or a database created by this secure app.');
    }
    db.exec('COMMIT');
    return {
      close: () => db.close(),
      findUser: db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?'),
      listPosts: db.prepare(
        'SELECT posts.id, title, content, username FROM posts JOIN users ON users.id = posts.user_id ' +
        'WHERE instr(lower(title), lower(?)) > 0 OR instr(lower(content), lower(?)) > 0 ORDER BY posts.id DESC'
      ),
      insertPost: db.prepare('INSERT INTO posts (title, content, user_id) VALUES (?, ?, ?)'),
      insertSession: db.prepare('INSERT INTO sessions (id, user_id, csrf, expires) VALUES (?, ?, ?, ?)'),
      findSession: db.prepare(
        'SELECT sessions.id, user_id, csrf, username FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.id = ? AND expires > ?'
      ),
      deleteSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
      deleteExpired: db.prepare('DELETE FROM sessions WHERE expires <= ?')
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
