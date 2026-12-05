#!/usr/bin/env bash
#
# Conventional Commits, checked with the same verdict locally and in CI.
#
# This gate existed only inside `.github/workflows/ci.yml` and that is why it caught a
# 103-character header three commits into a 63-commit push rather than before the first
# one: the workflow computes the range from the push event, so nothing about it could run
# on a machine. Every other gate in this repository is a `package.json` script that CI
# invokes, for the reason ci.yml states about `--max-warnings 0` — keeping the rule in the
# script is what makes a local run give CI's answer. This script is that shape for the
# commit messages, and the workflow now calls it.
#
# The range is the commits a push would send, which is not one pair of shas for all cases:
#
#   - CI passes it in. `COMMITLINT_FROM` wins when set, which is how the workflow hands
#     over the base of a pull request or `github.event.before` for a push.
#   - Locally the upstream of the current branch is the range: `@{upstream}..HEAD` is
#     exactly what `git push` would send, so a message that would fail CI fails here
#     first. A branch with no upstream falls back to the merge base with the default
#     branch, which is what its first push will be measured against.
#   - With no range to be had, the tip's own message is checked alone.
#
# It prints the range, so a run that measured one message cannot be mistaken for one that
# measured sixty.
set -euo pipefail

cd "$(dirname "$0")/.."

from="${COMMITLINT_FROM:-}"
head="${COMMITLINT_TO:-HEAD}"

if [ -z "$from" ]; then
    from="$(git rev-parse --verify --quiet '@{upstream}' || true)"
fi

if [ -z "$from" ]; then
    default="$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || echo 'origin/main')"
    from="$(git merge-base "$default" "$head" 2>/dev/null || true)"
fi

if [ -z "$from" ] || [ "$(git rev-parse "$from")" = "$(git rev-parse "$head")" ]; then
    echo "no commit range for $head: checking its own message only"
    exec pnpm exec commitlint --last --verbose
fi

echo "checking $from..$head"
exec pnpm exec commitlint --from "$from" --to "$head" --verbose
