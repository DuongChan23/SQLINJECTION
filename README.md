# SQL Injection Training Lab

A small Node.js + Express + SQLite web application that demonstrates SQL injection in a realistic blog workflow. The repository keeps vulnerable routes for authorized local practice and adds a separate secure implementation for comparison.

> WARNING: The vulnerable endpoints are intentional. Run this project only on a computer or VM you control. The server binds to 127.0.0.1 by default. Never expose it to the Internet or use real credentials/data.

## Features

### Vulnerable exercises
- Authentication bypass through POST /login.
- SQL injection through GET /?search=.
- SQL injection through POST /create-post.
- Optional SQL query logging for local learning.

### Secure comparison
- POST /secure/login uses a parameterized lookup and a per-user scrypt password hash.
- GET /secure uses a parameterized search query.
- POST /secure/create-post uses a parameterized INSERT and validates field lengths.
- Authentication cookies are HttpOnly, SameSite=Strict and Secure in production.
- State-changing actions use a CSRF double-submit token.
- Database initialization is idempotent and does not drop tables.

## Requirements

- Node.js 22.14 or later
- npm

## Installation

    git clone https://github.com/DuongChan23/SQLINJECTION.git
    cd SQLINJECTION
    npm ci
    cp .env.example .env

Open .env and set a long random JWT_SECRET if you plan to share the lab. For a local-only development run, the application can generate an ephemeral secret when the variable is empty.

Start the server:

    npm start

Open http://127.0.0.1:3000/login for the vulnerable exercise or http://127.0.0.1:3000/secure/login for the secure comparison.

## Demo accounts

| Username | Password |
|---|---|
| admin | admin |
| theTechGuy | pass12345 |
| Hack3rOne | aaa2568 |
| Rand0mUser | 6689bbp |
| demo_user | demo1234 |

These are synthetic training credentials only. Never reuse them elsewhere.

## Test and retest

Run the database and HTTP integration tests:

    npm test

The suite checks the intentionally vulnerable login/search behavior, rejection by secure parameterized routes, CSRF enforcement, and database initialization. See [SECURITY_TEST_PLAN.md](SECURITY_TEST_PLAN.md) for individual test cases and [PENTEST_REPORT.md](PENTEST_REPORT.md) for the findings and remediation summary.

## Reset the local database

Stop the server, delete database/database.db, and start it again. The database module recreates the schema and demo records automatically. Initialization no longer drops tables on each start.

## Useful commands

    npm run dev
    npm test
    node --check server.js
    node --check database/database.js

Set LAB_LOG_SQL=true in .env to print SQL statements for local learning. Login passwords are redacted from the vulnerable login log. Do not enable verbose logging with real user data.

## Project structure

- server.js — Express routes and authentication middleware.
- database/database.js — SQLite connection, idempotent schema initialization and password hashing.
- views/login.html — vulnerable login form.
- views/blog.ejs — vulnerable blog interface.
- views/secure-login.html and views/secure-blog.ejs — secure comparison interface.
- tests/database.test.js — database initialization and password-hash tests.
- tests/security.integration.test.js — local HTTP SQLi and CSRF regression tests.
- SECURITY_TEST_PLAN.md — test cases and manual retest steps.
- PENTEST_REPORT.md — findings, impact and remediation summary.
- .github/workflows/ci.yml — automated Node.js checks.

## Responsible use

Only test systems you own or have explicit permission to assess. The vulnerable routes are intentionally unsafe and are not production examples. See SECURITY.md for more guidance.
