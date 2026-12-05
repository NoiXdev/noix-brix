# syntax=docker/dockerfile:1

# The build context is the REPOSITORY ROOT, not this directory:
#
#     docker build -f apps/playground/Dockerfile .
#
# which is what the organisation's shared docker workflow does (`context: .`,
# `file: apps/playground/Dockerfile`). The playground imports three workspace
# packages, so a narrower context could not install or build it anyway.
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
# Frozen, so the image is built from the versions the repository was tested with
# and never silently resolves something newer.
RUN pnpm install --frozen-lockfile

# Now the sources, which is the layer that changes on every commit.
COPY . .
RUN pnpm --filter playground build

FROM caddy:2-alpine
# No entrypoint and no generated config file: the playground has no runtime
# settings. Everything it shows comes from the three packages it was built with.
COPY apps/playground/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/playground/dist /srv
EXPOSE 80
# The Caddyfile answers /healthz, so an orchestrator can tell a container that is
# serving from one that is merely running.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --spider -q http://127.0.0.1/healthz || exit 1
