# Authentication

## Strategy: stateless JWT bearer tokens

- `POST /auth/login` checks the email and password and returns a **JWT** (JSON Web Token).
- Clients (web and Android) send it on every request in the `Authorization: Bearer <token>` header.
- The server checks the token's signature and expiry. It does not store sessions, so any server instance can check any token and nothing has to be cleaned up.

### Token details

|           |                                                                               |
| --------- | ----------------------------------------------------------------------------- |
| Library   | `jose`                                                                        |
| Algorithm | HS256 (HMAC with a shared secret)                                             |
| Secret    | `JWT_SECRET` env variable, at least 32 characters (`openssl rand -base64 48`) |
| Lifetime  | `JWT_EXPIRES_IN`, default `1h`                                                |
| Claims    | `sub` = user id, `username`, `iat`, `exp`                                     |

The server refuses to start if `JWT_SECRET` is missing or too short. Only `HS256` is accepted when verifying, so a token claiming `alg: none` or another algorithm is rejected.

### Why this choice

- **One system for web and mobile:** a bearer header works the same in a browser and in a native app. Cookies would need extra CSRF protection and behave differently on Android.
- **Simple:** no session table and no Redis.
- **Short lifetime limits the damage** if a token leaks.

### Trade-offs

- **Logout can't revoke a token on the server.** `POST /auth/logout` returns 204 and the client deletes its token. A copied token stays valid until it expires (at most `JWT_EXPIRES_IN`). If we need real revocation later, add a `token_version` column to `users`, put it in the token and compare it in `requireAuth`, or store revoked token ids.
- **No refresh token yet:** the user logs in again after expiry. A refresh token can be added later if 1h is too short.
- **Changing `JWT_SECRET` logs everyone out**, since all existing tokens become invalid. This is also the emergency "revoke everything" button.

## Endpoints

| Method | Path             | Auth | Result                                              |
| ------ | ---------------- | ---- | --------------------------------------------------- |
| POST   | `/auth/register` | no   | 201 user (see AUTH1)                                |
| POST   | `/auth/login`    | no   | 200 `{ token, user }`, or 401 `invalid_credentials` |
| POST   | `/auth/logout`   | yes  | 204                                                 |
| GET    | `/me`            | yes  | 200 current user                                    |

## `requireAuth` middleware

`backend/src/auth/requireAuth.js`. Put it on any route that needs a logged-in user:

```js
router.get('/workflows', requireAuth, async (req, res) => {
  // req.user = { id, username }
});
```

| Situation                                       | Response                                                       |
| ----------------------------------------------- | -------------------------------------------------------------- |
| No `Authorization` header, or not `Bearer`      | 401 `unauthorized`                                             |
| Bad signature, malformed token, wrong algorithm | 401 `invalid_token`                                            |
| Expired token                                   | 401 `token_expired` (the client should send the user to login) |
| Valid token                                     | `req.user` is set and the request continues                    |

Routes that need auth must also declare `security: [{ bearerAuth: [] }]` in `openapi.yaml`.

## Security notes

- Login gives the same `invalid_credentials` error for an unknown email and for a wrong password. It also runs argon2 against a dummy hash when the email doesn't exist, so response time doesn't reveal which emails have accounts.
- Passwords and tokens are never logged.
- Unconfirmed accounts will be refused at login once account confirmation (AUTH3) is done.
