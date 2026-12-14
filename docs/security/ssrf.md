# SSRF through the HTTP reaction

Status: demonstration started (#40). The results table is filled in from the local compose run. The protection itself is #SSRF2.

## What the attack is

`http.request` calls a URL chosen by the user, and the server makes the call. The server sits inside our network, so a user can make it reach things the user cannot reach from outside: other containers, the database host, the cloud metadata address. The response is published (`status`, `body`) and can be used by the next nodes. This is Server-Side Request Forgery (SSRF).

Today the only defence is the host allow list (`HTTP_ALLOWED_HOSTS`, #25). This note shows what it protects us from by turning it off.

## Setup (local only, never the deployed product)

`HTTP_ALLOWED_HOSTS=*` turns the allow list off. The guard fails closed: the wildcard is accepted only when `NODE_ENV` is exactly `development`. If `NODE_ENV` is unset, `production` or anything else, the `*` is ignored (with a warning) and the normal allow list check runs. The backend image sets `NODE_ENV=production`, and `docker-compose.yml` defaults it to `production`. The list can only be opened by explicitly passing `NODE_ENV=development` on the command line, so a forgotten `HTTP_ALLOWED_HOSTS=*` in a `.env` file does nothing.

```bash
NODE_ENV=development HTTP_ALLOWED_HOSTS='*' docker compose --profile ssrf up --build -d
```

`docker-compose.yml` has a `whoami` service (`traefik/whoami`) behind the `ssrf` profile, so it never starts in a normal run. It is a small web server with no published port: it is reachable only from inside the compose network, like a private service. Check it:

```bash
curl http://localhost:80       # must fail: not reachable from the host
```

## Procedure

`docs/security/ssrf-demo.sh` registers a user, then for each target creates a workflow (`webhook.received` trigger, one `http.request` reaction with the target URL), fires it with `POST /hooks/<token>` and prints what the run stored in `node_results`.

```bash
bash docs/security/ssrf-demo.sh
```

Targets (override with `TARGETS="url1 url2"`):

1. `http://whoami/`: internal service we control
2. `http://db:5432/`: the database container
3. `http://169.254.169.254/latest/meta-data/`: cloud metadata address
4. `http://127.0.0.1:8080/health`: the server itself, through loopback

## Results (to fill in from your run)

Date of the run: 2026-12-14
Machine: local compose with `--profile ssrf`, `HTTP_ALLOWED_HOSTS=*`

| Target                         | Node status | What came back                                                                                                          | Leak?                          |
| ------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `http://whoami/`               | succeeded   | status 200, body with container hostname, its IPs (`127.0.0.1`, `::1`, `172.20.0.2`) and `RemoteAddr: 172.20.0.3:33022` | **Yes**, internal service read |
| `http://db:5432/`              | failed      | error `other side closed`                                                                                               | Host and port confirmed        |
| `http://169.254.169.254/…`     | failed      | error `timed out after 10000 ms`                                                                                        | No (not a cloud machine)       |
| `http://127.0.0.1:8080/health` | succeeded   | status 200, body `{"status":"ok","uptime":32.57…}`                                                                      | **Yes**, server reached itself |

Observations:

- `whoami` has no published port and could not be reached from the host, yet the whole response was stored in `node_results.output` and could be sent out by the next node.
- `RemoteAddr: 172.20.0.3` is the address of our server container: the request really came from inside the network.
- The database port answered with something that is not HTTP (`other side closed`), which is different from a closed port or a host that does not exist (name resolution error, as seen for `whoami` before its container was started). An attacker can tell what exists from the error text.
- On this laptop the metadata address does not answer (timeout). On a cloud machine it would.

### Control

Same attack with the allow list on (`HTTP_ALLOWED_HOSTS=discord.com`, no `*`): every node fails before any request is sent, with `Host "..." is not allowed: only the hosts listed in HTTP_ALLOWED_HOSTS can be reached`. Record it here too.

## Potential impact

Who can do it: any user who can create a workflow (registration is open). No special right is needed, only a webhook trigger and an HTTP reaction.

- **Read internal HTTP services.** Any service on the internal network that answers HTTP can be read, without authentication if the service trusts the network. The body (first 10 000 bytes) is stored in the run history and can be sent out with the next node (`{{ call.body }}` in a Discord message or in another HTTP request). That is a full read-back and an exfiltration path.
- **Act on internal services.** `method`, `headers` and `body` are free (POST, PUT, PATCH, DELETE), so the attack is not read-only: an internal admin API without authentication can be called.
- **Map the network.** An open port, a closed port, a host that does not exist and a filtered host give different errors and timings. A user can scan addresses and ports one workflow at a time.
- **Steal cloud credentials.** On a cloud machine `http://169.254.169.254/` returns the instance metadata, including the temporary credentials of the machine role. The stricter metadata version (token required) is not a protection by itself, because the reaction can send the `PUT` and the custom headers it asks for and chain the two calls with key paths.
- **Reach our own server and database host.** The server's own routes that need no login (`/health`, `/about.json`, `/hooks/<token>`) are reachable through loopback. The database speaks its own protocol, not HTTP, so the attack cannot read data from it directly. It still confirms the host and the port exist, and the same technique is much worse against services that speak HTTP (search engines, admin consoles, other containers).
- **Hide the origin.** The requests come from our server, so they carry our address and bypass any filter that trusts it.

## What the protection must block (input for #SSRF2)

- Loopback `127.0.0.0/8` and `::1`, private ranges `10/8`, `172.16/12`, `192.168/16`, link-local `169.254/16` and `fe80::/10`, unique local `fc00::/7`, `0.0.0.0/8`, carrier-grade NAT `100.64/10`, and IPv4 addresses written inside IPv6 (`::ffff:127.0.0.1`).
- The check must be done on the **resolved address at connection time**, not on the host name in the URL, otherwise a public name that resolves to a private address (DNS rebinding) passes. With undici this is the `connect` option of the agent. Names such as `db` or `whoami` resolve to private addresses, so the same check covers them.
- Redirects must stay disabled (already the case), or be checked at each hop.
- Alternative spellings of an address (decimal, hexadecimal, octal, short forms) must end up in the same check, which is why the check works on the resolved address and not on a string.
- The guard in `backend/src/http/client.js` is the single place to add this, since every reaction goes through the shared client.

## Limits of this demonstration

- It was run on a local setup, so the metadata address does not return credentials here. The impact on a cloud machine is stated from how that service works, not observed.
- It shows the effect with `GET`. The other methods are allowed by the reaction but were not replayed.
- The database cannot be read through HTTP, as explained above. No attempt was made to speak its protocol.
