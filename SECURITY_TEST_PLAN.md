# SQL Injection Lab — Security Test Plan

## Scope and safety

All tests target the local Node.js application on an ephemeral loopback port and an isolated temporary SQLite database. Do not run these payloads against systems without explicit authorization. The vulnerable routes are intentionally vulnerable; the secure routes are the remediation comparison.

## Automated tests

Run:

    npm ci
    npm test

| ID | Test | Route | Expected result |
|---|---|---|---|
| SQLI-01 | Submit username `admin' OR '1'='1` with an incorrect password | `POST /login` | Vulnerable login is bypassed in the training route |
| SQLI-02 | Search using `%' OR 1=1 -- ` | `GET /?search=...` | Vulnerable query returns posts because input is concatenated |
| SQLI-03 | Submit the same login payload to secure login | `POST /secure/login` | HTTP 401; the input is treated as a literal username |
| SQLI-04 | Search with the same SQL-like string | `GET /secure?search=...` | Parameterized query returns no matching posts |
| CSRF-01 | Create a post without a CSRF token | `POST /secure/create-post` | HTTP 403 |
| CSRF-02 | Create a post with the current CSRF token | `POST /secure/create-post` | HTTP 302; post is created |
| DB-01 | Initialize database twice | database module | Existing posts remain; initialization is idempotent |

The test suite also verifies that secure login accepts the documented demo password, secure search renders safely, and secure logout requires a CSRF token.

## Manual verification

1. Start the application with `npm start`.
2. Open `http://127.0.0.1:3000/login`.
3. Use the SQLI-01 payload to observe the vulnerable login behavior.
4. Open `http://127.0.0.1:3000/secure/login` and submit the same payload; it must be rejected.
5. Compare the search behavior on `/` and `/secure`.
6. Verify that the secure create-post form works normally and rejects a missing or incorrect CSRF token.

## Evidence to retain for a portfolio

For each test, capture:
- The exact request method, route, and sanitized test payload.
- The HTTP status and relevant response evidence.
- A screenshot of the vulnerable behavior.
- A screenshot of the secure route rejecting or safely handling the same input.
- A short explanation of impact, root cause, remediation, and retest result.

Do not capture real secrets, personal data, or unrelated browser content.
