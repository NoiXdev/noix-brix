# brix.noix.dev — server deployment

Single-service compose for the playground container. The image is produced by
`release.yml` and can be rebuilt for an existing tag with `demo.yml`; nothing
here builds anything. The host's Traefik routes to it through the labels in the
compose file, and the host's **watchtower** updates it; both read the stack
rather than any file of their own.

## One-time setup

```bash
git clone https://github.com/NoiXdev/noix-brix.git
cd noix-brix/deploy
docker login harbor.cloud.noidee.dev   # if not already logged in
docker compose up -d
docker compose ps
```

The stack joins the external `proxy` network, which Traefik already watches, so
the route appears as soon as the container is up — there is no proxy
configuration to edit and no host port to pick.

## How updates flow

A release pushes `harbor.cloud.noidee.dev/noixdev/brix-playground` with the tags
`latest`, `0`, `0.2` and `0.2.0`. This stack follows `latest`, and the host
watchtower updates the running container within its poll window (~5 min). To
hold the demo back from a release, pin a version in the compose file instead.

## Manual operations

```bash
docker compose pull && docker compose up -d   # update now
docker compose logs --tail=200 -f             # logs
docker compose ps                             # health
docker compose restart                        # restart
```

## Why the route is missing until this runs

DNS for `brix.noix.dev` already resolves to the server and Traefik answers on
443 — but with its default certificate, which is what a host name with no
router looks like. Measured on 2026-12-05:
`openssl s_client -servername brix.noix.dev` returns `CN=TRAEFIK DEFAULT CERT`.
So the stack is the missing piece, not the DNS record: the router, the
certificate and the service all come from the labels above.

Until it runs, `https://brix.noix.dev` cannot be opened without a certificate
warning, and every link to it — the component reference in the README, the 57
family links in the documentation, the project page on noix.dev — points at a
page nobody can read.

## Health

The image's `HEALTHCHECK` and the one in the compose file both ask for
`/healthz`, which the Caddyfile answers apart from the bundle. A container that
is running but serving nothing therefore reports unhealthy rather than up.
