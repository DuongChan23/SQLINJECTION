// SQL Injection training lab. Vulnerable routes are intentional and must remain local-only.
const crypto = require('crypto');
const path = require('path');
const express = require('express');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { db, initDatabase, verifyPassword } = require('./database/database');

const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const isProduction = process.env.NODE_ENV === 'production';
const secretKey = process.env.JWT_SECRET || (isProduction ? null : crypto.randomBytes(64).toString('hex'));

if (!secretKey) {
  throw new Error('JWT_SECRET must be configured when NODE_ENV=production.');
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(cookieParser());
app.use('/css', express.static(path.join(__dirname, 'views', 'css')));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'no-referrer');
  next();
});

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict',
  maxAge: 24 * 60 * 60 * 1000,
  path: '/'
};
const clearCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict',
  path: '/'
};
const csrfCookieOptions = {
  httpOnly: false,
  secure: isProduction,
  sameSite: 'strict',
  maxAge: cookieOptions.maxAge,
  path: '/'
};

function setCsrfCookie(res) {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.cookie('csrf-token', csrfToken, csrfCookieOptions);
}

function issueToken(res, user, mode) {
  const token = jwt.sign(
    { id: user.id, username: user.username, mode },
    secretKey,
    { expiresIn: '24h' }
  );
  res.cookie('jwt-token', token, cookieOptions);
  setCsrfCookie(res);
}

function verifyTokenMiddleware(req, res, next) {
  const loginPath = req.path.startsWith('/secure') ? '/secure/login' : '/login';
  const token = req.cookies['jwt-token'];
  if (!token) return res.redirect(loginPath);

  try {
    req.user = jwt.verify(token, secretKey);
    return next();
  } catch (error) {
    res.clearCookie('jwt-token', clearCookieOptions);
    res.clearCookie('csrf-token', { secure: isProduction, sameSite: 'strict', path: '/' });
    return res.redirect(loginPath);
  }
}

function authenticateMiddleware(req, res, next) {
  return verifyTokenMiddleware(req, res, () => {
    // Tokens created before the mode claim are treated as vulnerable-lab sessions.
    if (req.user.mode === 'secure') return res.redirect('/secure');
    return next();
  });
}

function validateCsrf(req, res, next) {
  const cookieToken = String(req.cookies['csrf-token'] || '');
  const submittedToken = String(req.body.csrfToken || '');
  if (!cookieToken || !submittedToken) {
    return res.status(403).send('Missing CSRF token.');
  }

  const cookieBuffer = Buffer.from(cookieToken, 'utf8');
  const submittedBuffer = Buffer.from(submittedToken, 'utf8');
  if (cookieBuffer.length !== submittedBuffer.length ||
      !crypto.timingSafeEqual(cookieBuffer, submittedBuffer)) {
    return res.status(403).send('Invalid CSRF token.');
  }
  return next();
}

function secureAuthMiddleware(req, res, next) {
  return verifyTokenMiddleware(req, res, () => {
    if (req.user.mode !== 'secure') return res.status(403).send('Please sign in through the secure demo.');
    return next();
  });
}

function databaseError(res, error, context) {
  console.error('[database:' + context + ']', error.message);
  return res.status(500).send('A database error occurred. Check the server log for details.');
}

app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.post('/login', (req, res) => {
  const username = String(req.body.username || '');
  const password = String(req.body.password || '');
  if (!username || !password) return res.status(400).send('Username and password are required.');

  // INTENTIONALLY VULNERABLE: direct interpolation is the SQLi training exercise.
  const query = "SELECT id, username FROM users WHERE username = '" + username +
    "' AND password = '" + password + "';";

  if (process.env.LAB_LOG_SQL === 'true') {
    console.log('[LAB SQL] vulnerable login query:', query.replace(password, '[PASSWORD REDACTED]'));
  }

  db.get(query, (error, row) => {
    if (error) return databaseError(res, error, 'vulnerable-login');
    if (!row) return res.status(401).send('Invalid username or password.');
    issueToken(res, row, 'vulnerable');
    return res.redirect('/');
  });
});

app.get('/secure/login', (req, res) => {
  if (!req.cookies['csrf-token']) setCsrfCookie(res);
  res.sendFile(path.join(__dirname, 'views', 'secure-login.html'));
});

app.post('/secure/login', validateCsrf, (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  if (!username || !password || username.length > 80 || password.length > 200) {
    return res.status(400).send('Enter a valid username and password.');
  }

  db.get(
    'SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1',
    [username],
    (error, row) => {
      if (error) return databaseError(res, error, 'secure-login');
      if (!row || !verifyPassword(password, row.password_hash)) {
        return res.status(401).send('Invalid username or password.');
      }
      issueToken(res, row, 'secure');
      return res.redirect('/secure');
    }
  );
});

app.get('/', authenticateMiddleware, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const query = search
    ? "SELECT posts.id, users.username, posts.title, posts.content " +
      "FROM users JOIN posts ON users.id = posts.user_id " +
      "WHERE posts.title LIKE '%" + search + "%' ORDER BY posts.id DESC;"
    : 'SELECT posts.id, users.username, posts.title, posts.content ' +
      'FROM users JOIN posts ON users.id = posts.user_id ORDER BY posts.id DESC;';

  if (search && process.env.LAB_LOG_SQL === 'true') {
    console.log('[LAB SQL] vulnerable search query:', query);
  }

  db.all(query, (error, rows) => {
    if (error) return databaseError(res, error, 'vulnerable-search');
    return res.render('blog', {
      username: req.user.username,
      posts: rows,
      query: search,
      csrfToken: req.cookies['csrf-token'] || ''
    });
  });
});

app.post('/create-post', authenticateMiddleware, validateCsrf, (req, res) => {
  const title = String(req.body.title || '');
  const content = String(req.body.content || '');
  const authorId = Number(req.user.id);

  // INTENTIONALLY VULNERABLE: values are concatenated into an INSERT statement.
  const query = 'INSERT INTO posts (title, content, user_id) VALUES ("' +
    title + '", "' + content + '", "' + authorId + '");';

  if (process.env.LAB_LOG_SQL === 'true') {
    console.log('[LAB SQL] vulnerable create-post query:', query);
  }

  db.run(query, (error) => {
    if (error) return databaseError(res, error, 'vulnerable-create-post');
    return res.redirect('/');
  });
});

app.get('/secure', secureAuthMiddleware, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const sql = 'SELECT posts.id, users.username, posts.title, posts.content ' +
    'FROM users JOIN posts ON users.id = posts.user_id ' +
    (search ? 'WHERE posts.title LIKE ? ' : '') +
    'ORDER BY posts.id DESC';

  const params = search ? ['%' + search + '%'] : [];
  db.all(sql, params, (error, rows) => {
    if (error) return databaseError(res, error, 'secure-search');
    return res.render('secure-blog', {
      username: req.user.username,
      posts: rows,
      query: search,
      csrfToken: req.cookies['csrf-token'] || ''
    });
  });
});

app.post('/secure/create-post', secureAuthMiddleware, validateCsrf, (req, res) => {
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  if (!title || title.length > 120 || content.length > 5000) {
    return res.status(400).send('Title is required (max 120 characters); content must be at most 5000 characters.');
  }

  db.run(
    'INSERT INTO posts (title, content, user_id) VALUES (?, ?, ?)',
    [title, content, Number(req.user.id)],
    (error) => {
      if (error) return databaseError(res, error, 'secure-create-post');
      return res.redirect('/secure');
    }
  );
});

app.post('/logout', validateCsrf, (req, res) => {
  res.clearCookie('jwt-token', clearCookieOptions);
  res.clearCookie('csrf-token', { secure: isProduction, sameSite: 'strict', path: '/' });
  return res.redirect('/login');
});

async function start() {
  await initDatabase();
  return app.listen(port, host, () => {
    console.log('SQL Injection lab listening on http://' + host + ':' + port);
    console.log('Vulnerable demo: /login | Secure demo: /secure/login');
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Unable to start SQL Injection lab:', error);
    process.exitCode = 1;
  });
}

module.exports = { app, start, authenticateMiddleware, secureAuthMiddleware, validateCsrf };
