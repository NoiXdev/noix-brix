# 0017 — Application state enters a component by props, never by a bundler global

## Context

Three of the families in this wave read something only an application knows: which
build is running, how long the session has left, whether a newer deploy exists. The upstream
read each from the place it happened to live: a constant a bundler injects at build time, an
`import.meta.env` base path, a session store. Brix ships source, not a build (ADR 0002), so
the bundler that compiles a component is the consumer's, and may not define any of those.

Three ways to bring such state in were weighed:

1. **Keep the injected global** and document that the consumer's bundler must define it. The
   component then works in one toolchain and throws or silently reads `undefined` in another.
2. **Ask the consumer to provide it through an injection key**, as the labels are provided
   (ADR 0008). It works anywhere, but a component then reads state from somewhere that is not
   visible at its call site, and a page that wants to show it in each state has to mount a
   provider around every example.
3. **Take it as props.** The application reads its own build and passes `version` and `commit`.

## Decision

Props. `BuildStamp` takes `version?: string` and `commit?: string | null`; an absent `version`
means there is no build and the line says DEV. A build is not also offered as one object prop:
one way in. The shared shape, `Build`, and `parseBuild`, which turns an untrusted value into a
`Build` or `null`, live in `@noix-dev/brix-core` for the families that fetch or hand one on.

The playground decided it. The page has to park the component in each state (a build with a
commit, a build without one, no build) and the contrast gate has to measure each. With a
global, a state is a build; with an injection key, a state is a provider; with props, a state
is a line of markup, so the state a page shows is the state a consumer can write.

## Consequence

Three consequences follow for the bundler. **No shipped source reads `import.meta`, a
bundler-defined constant such as `__APP_BUILD__`, or a `vite:` module**; a test in the ui
package walks the shipped `.ts` and `.vue` files of the ui, core and tokens packages and
scans their raw text, comments included, and names the file and token it finds. Comments stay
in because stripping them first would need a lexer that knows string literals; prose that
names a token to explain the refusal is an exact, deliberate allow-list entry. **The application owns the injection**: it
defines its own build constant, or reads `version.json`, and passes the result in, so the one
line of bundler configuration moves from the library to the app that has the bundler.
**Defaults that needed the bundler are gone**: the upstream's default fetcher for the deployed
build is not carried over; a caller supplies `fetchVersion`, and `parseBuild` keeps the one
thing that fetcher knew, that a host without the file answers with its index document.

## If this turns out wrong

If every consumer ends up writing the same three lines to read their build, the answer is a
helper in the consumer's own bundler plugin, which lives outside brix and costs this decision
nothing. If a component needs state too deep to pass down, an injection key is additive: the
props stay and the key becomes their default. What is not cheap is going back to a global: a
component that reads one has taken the toolchain into its contract, and every consumer
outside that toolchain finds out at runtime.
