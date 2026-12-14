# MVP demo: push on `main` → Discord + HTTP call

This is the M2 demo. It proves the whole chain on a real developer use case, with the server
running on its own (no web client open):

```
GitHub push webhook
  └─ condition: {{ trigger.ref }} equals refs/heads/main
       ├─ true  → Discord message   (discord.send_message)
       │        → HTTP POST to an approved test endpoint   (http.request)
       └─ false → nothing
```

The workflow definition is in [`demo-mvp-workflow.json`](demo-mvp-workflow.json). The same file is
used by the setup script and by the automated test, so the doc, the script and the test cannot drift
apart.

## What you need

| Need                    | Detail                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| Docker + Compose v2     | Same as the quick start in the README                                                             |
| A Discord webhook URL   | Discord → channel settings → Integrations → Webhooks → New webhook → Copy URL                     |
| An approved test URL    | Any URL you can watch, for example a free page from <https://webhook.site> (host: `webhook.site`) |
| A way to reach the hook | Only for the real GitHub run (step 4): a public URL for port 8080, e.g. `ngrok http 8080`         |

## 1. Start AREA with the test host approved

The HTTP reaction can only call hosts listed in `HTTP_ALLOWED_HOSTS` (SSRF protection). Add the host
of your test URL in `.env`, then (re)start the server, because the value is read at startup:

```bash
cp .env.example .env            # first time only
# in .env:  HTTP_ALLOWED_HOSTS=discord.com,webhook.site
docker compose up --build -d
curl -s http://localhost:8080/health
```

## 2. Create the workflow

```bash
DISCORD_WEBHOOK_URL='https://discord.com/api/webhooks/<id>/<token>' \
TEST_ENDPOINT_URL='https://webhook.site/<your-uuid>' \
node tests/scripts/demo-mvp.mjs
```

The script creates (or reuses) the account `demo@area.local`, creates the workflow, enables it and
prints the secret webhook URL, for example `http://localhost:8080/hooks/<token>`.
It uses only the public API, exactly like a client would.

Same thing by hand, if you want to show the API: `POST /auth/register`, `POST /auth/login`, then
`POST /workflows` with the content of `demo-mvp-workflow.json` (after replacing the two
`__PLACEHOLDER__` values) and `"enabled": true`. See `http://localhost:8080/docs`.

## 3. Fire the hook without GitHub (always works)

Add `--fire` to step 2, or send the events yourself:

```bash
HOOK=http://localhost:8080/hooks/<token>

# push on main → expected: HTTP 202, Discord message + call to the test URL
curl -i -X POST "$HOOK" -H 'content-type: application/json' \
  -H 'x-github-event: push' -H "x-github-delivery: demo-$(date +%s)" \
  -d '{"ref":"refs/heads/main","repository":{"full_name":"TheGoldFlash/Area"},"sender":{"login":"demo-user"}}'

# push on another branch → expected: HTTP 202, but nothing is sent
curl -i -X POST "$HOOK" -H 'content-type: application/json' \
  -H 'x-github-event: push' -H "x-github-delivery: demo-$(date +%s)b" \
  -d '{"ref":"refs/heads/feat/demo","repository":{"full_name":"TheGoldFlash/Area"},"sender":{"login":"demo-user"}}'
```

## 4. Fire the hook from real GitHub

1. Expose the server: `ngrok http 8080` gives `https://<random>.ngrok-free.app`.
2. In the GitHub repository: **Settings → Webhooks → Add webhook**.
   - Payload URL: `https://<random>.ngrok-free.app/hooks/<token>`
   - Content type: **`application/json`** (the form-encoded format is not supported)
   - Events: **Just the push event**
3. Push a commit to `main`, then one to another branch.

## 5. What you should see

| Push to        | Discord                                          | Test URL                                                              | Run                                |
| -------------- | ------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------- |
| `main`         | `Push on main in TheGoldFlash/Area by demo-user` | One `POST` with `{"repository":…,"ref":"refs/heads/main","sender":…}` | `succeeded`, 4 steps `succeeded`   |
| another branch | nothing                                          | nothing                                                               | `succeeded`, 2 reactions `skipped` |
| `main`, twice  | one message only (same `x-github-delivery`)      | one call only                                                         | the second answer is `duplicate`   |

Every run and every step is stored. There is no runs endpoint yet, so read them from the database:

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < tests/scripts/demo-mvp-results.sql
```

## 6. Show that the HTTP allow-list protects the server

Remove the host from `HTTP_ALLOWED_HOSTS`, restart, and push to `main` again. The Discord message is
still sent, but the step `notify` is `failed` with
`Host "…" is not allowed: only the hosts listed in HTTP_ALLOWED_HOSTS can be reached`.

## Building it in the web builder

Once the condition node (#31) and the key path picker (#32) are merged, the same workflow can be
drawn in the web client: Webhook trigger → Condition (`{{ trigger.ref }}` `equals` `refs/heads/main`)
→ `then`: Discord + HTTP request. The result saved by the builder is the same JSON as
`demo-mvp-workflow.json`. Redo step 3 or 4 with that workflow and update the recording.

## Known limits

- The incoming webhook does not check GitHub's `X-Hub-Signature-256`; the secret token in the URL is
  the only protection. Keep the URL private.
- No runs endpoint yet: results are read from the database.
