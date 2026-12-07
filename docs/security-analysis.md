# Security of the Selected Technologies

## Summary

The three selected technologies are defensible on security: PostgreSQL is the strongest of its matrix (5/5), Node.js and React with Vite score 3/5, and adding a security criterion changes no ranking.

| Layer       | Technology      | Security (1–5) | Rank with security criterion | Main risk                               |
| ----------- | --------------- | -------------- | ---------------------------- | --------------------------------------- |
| Server      | Node.js         | 3              | 1st (79/95)                  | Compromised npm dependencies            |
| Web client  | React with Vite | 3              | 1st (76.7/95)                | Script injection (XSS), Vite dev server |
| Persistence | PostgreSQL      | 5              | 1st (62/65)                  | Configuration is on us                  |

Only the persistence matrix has a security criterion (weight 2). The backend and frontend matrices have none, and no matrix links the technologies to the product's data. This document covers both.

## What must be protected

Delegated credentials are the most critical data: a stolen token gives access to users' third-party accounts (Google, GitHub), not just ours.

| Data                  | Main threat                                                               | Key measures                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Delegated credentials | Database or log leak, then impersonation on the third-party service       | Encrypt in the Node.js app (AES-GCM, key kept outside the database); never log them; never send them to the browser (OAuth2 code flow with PKCE on the server) |
| Accounts              | Account takeover, session theft                                           | Argon2id or scrypt hashes, rate limiting, HttpOnly/Secure/SameSite cookies, CSRF protection, CSP header                                                        |
| Workflows             | Access to another user's workflow, injection, SSRF through HTTP reactions | Owner check on every route, OpenAPI schema validation, block internal addresses, no secrets in JSONB, render node labels as text                               |
| Detected events       | Personal data leak, replayed duplicates, event floods                     | Verify webhook signatures, unique (source, external id) constraint, per-user quotas, retention limit                                                           |

The riskiest spot is the Node.js server, which handles tokens in clear text. A compromised npm dependency runs with the same rights as our code, and the [Shai-Hulud](https://unit42.paloaltonetworks.com/npm-supply-chain-attack/) worm stole exactly this kind of secret.

## Security comparison with the other candidates

Totals show the current matrix score (/85 for server and client, /65 for persistence) and the score with a security criterion of weight 2 (/95). Server and client security notes are the author's assessment, based on the sources below; the persistence notes are the team's. Notes for Ruby, Rust, Elixir, Angular and Next.js rely on general knowledge not verified in this research.

**Server**

| Language | Security (1–5) | Main strengths and weaknesses                                                                                                                                                                   | Total /85 → /95 |
| -------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Node.js  | 3              | Memory-safe, rich OAuth2 libraries; exposed npm supply chain, 11 runtime flaws fixed on 29 July 2026 (3 high) ([Node.js](https://nodejs.org/ta/blog/vulnerability/july-2026-security-releases)) | 73 → 79         |
| Python   | 3              | Mature libraries; attacks on PyPI packages in 2026 ([PyPI](https://blog.pypi.org/posts/2026-04-02-incident-report-litellm-telnyx-supply-chain-attack/))                                         | 69 → 75         |
| Go       | 4              | Static typing, strong standard library, [govulncheck](https://go.dev/security/vuln) reports only reachable flaws; fewer OAuth2 libraries, team experience 2/5                                   | 66 → 74         |
| Ruby     | 3              | Memory-safe; gems as an attack vector                                                                                                                                                           | 57.3 → 63.3     |
| Rust     | 4              | Memory safety enforced at compile time; younger web and OAuth2 ecosystem                                                                                                                        | 53 → 61         |
| Elixir   | 3              | Process isolation; few audited OAuth2 libraries                                                                                                                                                 | 54.7 → 60.7     |

**Client**

| Framework    | Security (1–5) | Main strengths and weaknesses                                                                                                                                                                             | Total /85 → /95 |
| ------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| React + Vite | 3              | Escapes text by default, browser-only app; large npm tree, Vite dev-server flaw ([CVE-2026-53571](https://github.com/advisories/GHSA-fx2h-pf6j-xcff))                                                     | 70.7 → 76.7     |
| Vue.js       | 3              | [Escapes by default](https://docs.w3cub.com/vue~3/guide/best-practices/security); `v-html` and user URLs are the developer's job                                                                          | 63.3 → 69.3     |
| Angular      | 4              | Built-in input sanitization; team has no experience (1/5)                                                                                                                                                 | 56 → 64         |
| Next.js      | 2              | Extra server surface: hit by [React2Shell](https://rapid7.com/blog/post/etr-react2shell-cve-2025-55182-critical-unauthenticated-rce-affecting-react-server-components) (CVSS 10, exploited December 2025) | 60.3 → 64.3     |

**Persistence** (team notes)

| Database   | Security (1–5) | Main strengths and weaknesses                                                                                                                                                                                                                             | Total /65 (without security /55) |
| ---------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| PostgreSQL | 5              | [SCRAM-SHA-256 authentication, roles, TLS, column encryption](https://www.postgresql.org/docs/19/encryption-options.html); configuration is on us                                                                                                         | 62 (52)                          |
| MongoDB    | 4              | Built-in auth and roles; [MongoBleed](https://www.rapid7.com/blog/post/etr-mongobleed-cve-2025-1484-critical-memory-leak-in-mongodb-allowing-attackers-to-extract-sensitive-data/) leaked memory without authentication, exploited since 29 December 2025 | 53 (45)                          |
| SQLite     | 3              | [No built-in authentication or access control](https://sqlite.org/com/see.html); file encryption needs a paid extension                                                                                                                                   | 45 (39)                          |

PostgreSQL's column encryption (`pgcrypto`) exposes the key and the data on the server for a moment, so we encrypt tokens in the Node.js app instead. This research did not review recent PostgreSQL flaws; minor versions must be tracked.

## Why we keep these choices

**Node.js (3/5)**

- **The main risk is not specific to Node.js.** Python had the same kind of attack: a PyPI package downloaded over 119,000 times in about two and a half hours carried a credential stealer. Go probably exposes less, but is not immune.
- **The security gap does not change the ranking.** With weight 2, Go would need 5/5 and Node.js 1/5 to come first. With our notes (4 vs 3), Node.js keeps a 5-point lead.
- **Team experience is a security factor.** Most vulnerabilities come from logic mistakes (missing access check, injection, secret in a log), which a team fluent in Node.js (5/5) makes less often than one new to Go (2/5).
- **Runtime flaws get fixed.** We stay on a maintained line at 22.23.2, 24.18.1, 26.5.1 or later, and we do not rely on the Node.js Permission Model, which had an access over-grant flaw (CVE-2026-58043).

**React with Vite (3/5)**

- Vue scores the same, and Next.js, weaker, was directly hit by React2Shell. A browser-only app avoids that class of flaws; we must check that no `react-server-dom-*` package or `@vitejs/plugin-rsc` is installed.
- The Vite flaw needs a development server exposed to the network, so we never use `--host`.
- Angular's edge (4/5) does not offset the team's lack of experience (1/5).
- The browser never holds a third-party token, so an XSS flaw does not expose users' Google or GitHub accounts. We forbid `dangerouslySetInnerHTML` and set a CSP header.

**PostgreSQL (5/5)** is the best of its matrix on security and total score. Its only cost is configuration: unpublished port, non-admin application role, TLS.

For npm dependency attacks we use a lockfile, reproducible installs, a CI audit, a delay before adopting new versions, and two-factor authentication on GitHub and npm.

## Sources

- [Node.js security releases, 29 July 2026](https://nodejs.org/ta/blog/vulnerability/july-2026-security-releases)
- [Unit 42, Shai-Hulud npm worm](https://unit42.paloaltonetworks.com/npm-supply-chain-attack/)
- [PyPI, litellm and telnyx incident](https://blog.pypi.org/posts/2026-04-02-incident-report-litellm-telnyx-supply-chain-attack/)
- [Rapid7, React2Shell (CVE-2025-55182)](https://rapid7.com/blog/post/etr-react2shell-cve-2025-55182-critical-unauthenticated-rce-affecting-react-server-components)
- [Vite advisory, CVE-2026-53571](https://github.com/advisories/GHSA-fx2h-pf6j-xcff)
- [Rapid7, MongoBleed (CVE-2025-14847)](https://www.rapid7.com/blog/post/etr-mongobleed-cve-2025-1484-critical-memory-leak-in-mongodb-allowing-attackers-to-extract-sensitive-data/)
- [SQLite Encryption Extension](https://sqlite.org/com/see.html)
