import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const applicationId = 1397836883;
const schemaVersion = 2;
const visibilityColumn = "visibility TEXT NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private'))";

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
      db.exec('PRAGMA application_id = ' + applicationId + '; PRAGMA user_version = ' + schemaVersion + ';');
      db.exec(
        'CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL);' +
        'CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL, ' +
        'user_id INTEGER NOT NULL REFERENCES users(id), ' + visibilityColumn + ');' +
        'CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);'
      );
      db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(initialUser.username, initialUser.hash);
    } else if (appId === applicationId && version === 1) {
      db.exec('ALTER TABLE posts ADD COLUMN ' + visibilityColumn + '; PRAGMA user_version = ' + schemaVersion + ';');
    } else if (appId !== applicationId || version !== schemaVersion) {
      throw new Error('Choose an empty path or a database created by this secure app.');
    }
    db.exec('COMMIT');
    return {
      close: () => db.close(),
      findUser: db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?'),
      listPosts: db.prepare(
        'SELECT posts.id, title, content, username, visibility FROM posts JOIN users ON users.id = posts.user_id ' +
        "WHERE (visibility = 'shared' OR posts.user_id = ?) " +
        'AND (instr(lower(title), lower(?)) > 0 OR instr(lower(content), lower(?)) > 0) ' +
        "ORDER BY CASE WHEN ? = 'oldest' THEN posts.id END ASC, posts.id DESC"
      ),
      insertPost: db.prepare('INSERT INTO posts (title, content, user_id, visibility) VALUES (?, ?, ?, ?)'),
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
