# Brix

A small design system for Vue 3 and Tailwind CSS 4 applications: a CSS token package, a
framework-free TypeScript package, and a Vue component package. You import one stylesheet,
pick a theme, and build screens on the same tokens everywhere.

- **Documentation** — [docs.noix.dev/brix](https://docs.noix.dev/brix), including the component
  reference: the props, events and slots of every family, for Vue and React, generated from the
  source. For a reader who is already in the code, [`docs/usage.md`](docs/usage.md) covers the
  same ground without leaving the repository.
- **Playground** — [brix.noix.dev](https://brix.noix.dev). It renders every component in every
  theme, mode and density. It is served from the release's image by the stack in
  [`deploy/`](deploy/); to run it yourself, see [`CONTRIBUTING.md`](CONTRIBUTING.md). The image
  holds the Vue playground under `/vue/` and the React reference under `/react/`, with a page at the root to choose one, and a switch in
  each top bar that opens the same page in the other. A theme and mode chosen in one are the
  theme and mode in the other. Locally the two stay on ports 5179 and 5180; the switch works
  across them, but each port has its own storage, so the appearance is not carried. The
  addresses are build settings: Vite's `--base` and `VITE_PEER_URL`, `VITE_VUE_URL` and
  `VITE_REACT_URL`; unset, they derive from the hostname and the other dev port. Each family
  page links to its page in the component reference; `VITE_DOCS_URL` moves it.

| Package                 | What it is                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `@noix-dev/brix-tokens` | The token contract, light and dark modes, density rules, the touch size, themes, the Tailwind wiring, and a check for your own theme |
| `@noix-dev/brix-core`   | Framework-free TypeScript: applies a theme, a colour mode, the two density axes and the touch size, and defines the label contract   |
| `@noix-dev/brix-vue`    | Vue 3 components built on the tokens                                                                                                 |
| `@noix-dev/brix-react`  | React 19 components built on the tokens: the same families as the Vue package                                                        |

## Requirements

- Node 22 or newer
- Vue 3.5 or React 19, and Tailwind CSS 4, in the consuming application

## Install

```bash
pnpm add @noix-dev/brix-tokens @noix-dev/brix-core @noix-dev/brix-vue
```

Install only what you need: the tokens package works without the other two. For React,
install `@noix-dev/brix-react` in place of `@noix-dev/brix-vue`.

## Quick start

Three lines of CSS, **all three in the same file**, and one attribute on the root element:

```css
/* src/app.css — one file, imported once from your entry point */
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-vue/styles.css';
```

```html
<html data-brix-theme="kingfisher" class="dark"></html>
```

```ts
import { Button, Dialog, Tabs } from '@noix-dev/brix-vue';
```

That is the whole of it for most applications. Splitting those three imports across
separate files, or leaving the third one out, drops every component class without an error
anywhere to say why — [`docs/usage.md`](docs/usage.md) explains why and what else bites.

For React, the third line becomes `@import '@noix-dev/brix-react/styles.css';`, still in the
same file. [`docs/usage.md`](docs/usage.md) has the provider and the hooks.

## Read next

- [`docs/usage.md`](docs/usage.md) — the consumer reference: imports and the components
  behind their own subpaths, the stylesheet, themes and accent sets, density, and writing
  a theme of your own.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — working on Brix itself: setup, the gates, commit
  messages, adding a theme or a component.
- [`docs/decisions/`](docs/decisions/) — the decisions behind the structure, one record
  each.

## License

MIT — see [`LICENSE`](LICENSE).
