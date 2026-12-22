import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { openDatabase } from './database.js';

const host = '127.0.0.1';
const sessionCookie = 'sqlinj_secure_session';
const loginCookie = 'sqlinj_secure_login';
const tokenAge = 60 * 60;
const jwtOptions = { issuer: 'sqlinjection-secure', audience: 'sqlinjection-secure-app' };
const cookieOptions = { httpOnly: true, sameSite: 'strict', path: '/' };
const deriveKey = promisify(scrypt);
const makeToken = () => randomBytes(32).toString('hex');
const unixTime = () => Math.floor(Date.now() / 1000);
const tokenPattern = /^[0-9a-f]{64}$/;

function verifyToken(actual, expected) {
  if (typeof actual !== 'string' || typeof expected !== 'string') return false;
  if (!tokenPattern.test(actual) || !tokenPattern.test(expected)) return false;
  return timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

async function makePasswordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(password, salt, 64);
  return salt + ':' + key.toString('hex');
}

async function validPassword(password, hash) {
  const [salt, expected] = hash.split(':');
  const key = await deriveKey(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(expected, 'hex'));
}

function input(value, maxLength, trim = true) {
  if (typeof value !== 'string' || value.length > maxLength) return null;
  return trim ? value.trim() : value;
}

function configuration(env) {
  const port = Number(env.SECURE_PORT ?? 3001);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid SECURE_PORT.');
  const secret = env.SECURE_JWT_SECRET;
  if (typeof secret !== 'string' || !tokenPattern.test(secret)) {
    throw new Error('SECURE_JWT_SECRET must be 64 lowercase hexadecimal characters.');
  }
  const username = input(env.SECURE_BOOTSTRAP_USERNAME, 80);
  const password = input(env.SECURE_BOOTSTRAP_PASSWORD, 200, false);
  if ((username || password) && (!username || !password || password.length < 12)) {
    throw new Error('Specify a bootstrap username and a password of at least 12 characters.');
  }
  return { port, secret, dbPath: resolve(import.meta.dirname, env.SECURE_DB_PATH || 'data/secure.sqlite'), username, password };
}

function createApp(db, config, fallbackHash, logger) {
  const app = express();
  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', resolve(import.meta.dirname, 'views'));

  app.use((req, res, next) => {
    const authority = host + ':' + req.socket.localPort;
    if (req.get('host') !== authority) return res.status(400).send('Invalid host.');
    res.set({
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin'
    });
    if (req.method === 'POST' && req.get('origin') && req.get('origin') !== 'http://' + authority) {
      return res.status(403).send('Request origin rejected.');
    }
    next();
  });
  app.use('/css', express.static(resolve(import.meta.dirname, 'public')));
  app.use(express.urlencoded({ extended: false, limit: '64kb', parameterLimit: 8 }));
  app.use(cookieParser());

  function loginPage(req, res, status = 200, error = '') {
    const cookie = req.cookies[loginCookie];
    const csrfToken = typeof cookie === 'string' && tokenPattern.test(cookie) ? cookie : makeToken();
    res.cookie(loginCookie, csrfToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 });
    return res.status(status).render('login', { csrfToken, error });
  }

  function requireSession(req, res, next) {
    const token = req.cookies[sessionCookie];
    let claims;
    if (typeof token === 'string') {
      try {
        claims = jwt.verify(token, config.secret, { ...jwtOptions, algorithms: ['HS256'] });
      } catch {
        // A rejected cookie has no session to look up.
      }
    }
    const sessionId = claims?.jti;
    const session = typeof sessionId === 'string' && tokenPattern.test(sessionId) && db.findSession.get(sessionId, unixTime());
    if (!session) {
      if (token !== undefined) res.clearCookie(sessionCookie, cookieOptions);
      return res.redirect(303, '/secure/login');
    }
    req.session = session;
    next();
  }

  function requireCsrf(req, res, next) {
    if (!verifyToken(req.body?.csrfToken, req.session.csrf)) {
      return res.status(403).send('Invalid or missing CSRF token.');
    }
    next();
  }

  function blogPage(req, res, status = 200, error = '') {
    const query = req.query.search === undefined ? '' : input(req.query.search, 120);
    if (query === null) return res.status(400).send('Search terms must contain at most 120 characters.');
    const sort = req.query.sort ?? 'newest';
    if (sort !== 'newest' && sort !== 'oldest') return res.status(400).send('Invalid post order.');
    return res.status(status).render('secure-blog', {
      username: req.session.username,
      csrfToken: req.session.csrf,
      posts: db.listPosts.all(req.session.user_id, query, query, sort),
      query,
      sort,
      error,
      published: !error && req.query.published === '1'
    });
  }

  app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
  app.get('/', (_req, res) => res.redirect(303, '/secure'));
  app.get('/secure/login', (req, res) => loginPage(req, res));
  app.post('/secure/login', (req, res, next) => {
    async function login() {
      if (!verifyToken(req.body?.csrfToken, req.cookies[loginCookie])) {
        return loginPage(req, res, 403, 'Login form expired. Try again.');
      }
      const username = input(req.body?.username, 80);
      const password = input(req.body?.password, 200, false);
      if (!username || !password) return loginPage(req, res, 400, 'Enter a valid username and password.');
      const user = db.findUser.get(username);
      const matched = await validPassword(password, user?.password_hash ?? fallbackHash);
      if (!matched || !user) return loginPage(req, res, 401, 'Incorrect username or password.');
      const sessionId = makeToken();
      const token = jwt.sign({}, config.secret, { ...jwtOptions, algorithm: 'HS256', jwtid: sessionId, expiresIn: tokenAge });
      db.deleteExpired.run(unixTime());
      db.insertSession.run(sessionId, user.id, makeToken(), unixTime() + tokenAge);
      res.clearCookie(loginCookie, cookieOptions);
      res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: tokenAge * 1000 });
      return res.redirect(303, '/secure');
    }
    login().catch(next);
  });

  app.get('/secure', requireSession, (req, res) => blogPage(req, res));
  app.post('/secure/create-post', requireSession, requireCsrf, (req, res) => {
    const title = input(req.body?.title, 120);
    const content = input(req.body?.content, 5000, false);
    if (!title || content === null) return blogPage(req, res, 400, 'Enter a title and keep content within 5000 characters.');
    const visibility = req.body?.visibility ?? 'shared';
    if (visibility !== 'shared' && visibility !== 'private') return blogPage(req, res, 400, 'Choose a valid visibility.');
    db.insertPost.run(title, content, req.session.user_id, visibility);
    return res.redirect(303, '/secure?published=1');
  });
  app.post('/logout', requireSession, requireCsrf, (req, res) => {
    db.deleteSession.run(req.session.id);
    res.clearCookie(sessionCookie, cookieOptions);
    return res.redirect(303, '/secure/login');
  });

  app.use((_req, res) => res.status(404).send('Page not found.'));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status === 413) return res.status(413).send('Request is too large.');
    if (error.status === 400) return res.status(400).send('Invalid request.');
    const category = error.code === 'ERR_SQLITE_ERROR' ? 'database' : 'unexpected';
    logger.error(JSON.stringify({ event: 'request_failed', method: req.method, category }));
    return res.status(500).send('An unexpected error occurred.');
  });
  return app;
}

export async function start(env = process.env, logger = console) {
  const config = configuration(env);
  const initialUser = config.username
    ? { username: config.username, hash: await makePasswordHash(config.password) }
    : null;
  const fallbackHash = await makePasswordHash(makeToken());
  const db = openDatabase(config.dbPath, initialUser);
  let server;
  try {
    const app = createApp(db, config, fallbackHash, logger);
    server = await new Promise((resolveServer, reject) => {
      const listener = app.listen(config.port, host);
      listener.once('listening', () => {
        listener.removeListener('error', reject);
        resolveServer(listener);
      });
      listener.once('error', reject);
    });
  } catch (error) {
    db.close();
    throw error;
  }
  server.once('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  start().then((server) => {
    console.info('Secure SQL Injection portfolio app listening at http://' + host + ':' + server.address().port);
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => server.close());
    }
  }).catch((error) => {
    console.error('Startup failed:', error.message);
    process.exitCode = 1;
  });
}
