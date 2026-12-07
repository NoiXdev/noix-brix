# syntax=docker/dockerfile:1

# The build context is the REPOSITORY ROOT, not this directory:
#
#     docker build -f apps/playground/Dockerfile .
#
# which is what the organisation's shared docker workflow does (`context: .`,
# `file: apps/playground/Dockerfile`). The two playgrounds import the workspace
# packages, so a narrower context could not install or build either anyway.
#
# One image serves both: the Vue playground under /vue/, the React reference
# under /react/, and a page at / that lets a visitor choose. They share an image
# because they are one demo of one design system, and a theme chosen in one has
# to be the theme in the other, which needs one origin.
# Node 22, the version `ci.yml` and `release.yml` run and the floor the root
# manifest's `engines` names. The image is the acceptance gate for a wave, so it
# has to be built on the runtime the gates were green on: a newer major here
# would mean the one artefact a human looks at is the one artefact nothing
# tested. When CI moves, this moves with it.
FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable

# The manifests and the lockfile first, and nothing else: this layer is what
# `pnpm install` depends on, and it changes only when a dependency changes. Copy
# the whole tree before installing instead and every edit to a component throws
# the installed node_modules away and fetches the lot again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/playground/package.json apps/playground/
COPY packages/tokens/package.json packages/tokens/
COPY packages/core/package.json packages/core/
COPY packages/vue/package.json packages/vue/
COPY packages/react/package.json packages/react/
COPY apps/playground-react/package.json apps/playground-react/
# Frozen, so the image is built from the versions the repository was tested with
# and never silently resolves something newer.
RUN pnpm install --frozen-lockfile

# Now the sources, which is the layer that changes on every commit.
COPY . .
# Two builds, each told where it will live. `--base` is what makes every asset
# URL and every router link carry the prefix; without it a page under /react/
# would ask for /assets/ and get the other application's files. Each build is
# also told where the other one is (`VITE_PEER_URL`) for its framework switch,
# and the Vue build also makes the page at /, so it is told where both
# live (`VITE_VUE_URL`, `VITE_REACT_URL`). Both also link each family page to the component
# reference; `VITE_DOCS_URL` moves that off the published site, and unset (the default build
# argument) it stays on https://docs.noix.dev.
ARG VITE_DOCS_URL=
RUN VITE_PEER_URL=/react/ VITE_VUE_URL=/vue/ VITE_REACT_URL=/react/ VITE_DOCS_URL=$VITE_DOCS_URL \
    pnpm --filter playground exec vite build --base=/vue/
RUN VITE_PEER_URL=/vue/ VITE_DOCS_URL=$VITE_DOCS_URL \
    pnpm --filter playground-react exec vite build --base=/react/

FROM caddy:2-alpine
# No entrypoint and no generated config file: the playgrounds have no runtime
# settings. Everything they show comes from the packages they were built with,
# and the addresses they link to each other by are fixed at build time above.
COPY apps/playground/Caddyfile /etc/caddy/Caddyfile
# The Vue build's dist also holds landing.html, which the Caddyfile serves at /.
COPY --from=build /repo/apps/playground/dist /srv/vue
COPY --from=build /repo/apps/playground-react/dist /srv/react
EXPOSE 80
# The Caddyfile answers /healthz, so an orchestrator can tell a container that is
# serving from one that is merely running.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --spider -q http://127.0.0.1/healthz || exit 1
