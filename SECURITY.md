# Security and safe use

This repository is an intentionally vulnerable SQL injection training lab. It is not a production application.

- Run it only on a machine or isolated VM you control.
- The default bind address is 127.0.0.1. Do not change it to 0.0.0.0 or expose the port publicly.
- Use only the demo accounts and synthetic data in this repository.
- Never enter real passwords, tokens, or personal information.
- The vulnerable routes intentionally concatenate user input into SQL. Do not copy those patterns into real applications.
- The secure demonstration uses parameterized SQL and a per-user scrypt password hash.
- Set a strong JWT_SECRET before sharing the application with other people.
- Report accidental vulnerabilities in the secure demonstration through GitHub Issues.
