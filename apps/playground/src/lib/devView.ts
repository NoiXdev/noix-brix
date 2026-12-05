import { ref } from 'vue';
import { decideDevView } from './devViewState';

/**
 * Whether the playground shows what it knows about its own construction. **Off by default**,
 * and the default is the half of this switch a visitor sees.
 *
 * Four things turn on it, and every one of them is a figure about the build rather than about
 * the component: the facts bar in a family page's head (files, lines, dependencies, role
 * utilities, suites), the contrast panel under it (how many readings a walk took and over
 * what), the wave counter in the masthead, and the overview's two notes about the gates. A
 * reader who opened this site to see what a family looks like reads over all four.
 *
 * None of it is deleted, because the next wave needs all of it. The panel is the instrument
 * this project keeps its colours honest with — the one gate that measures a rendered pixel
 * instead of a token (`measureContrast.ts`) — and the facts bar is where a figure in the
 * catalogue spec gets checked against the code that is actually there.
 *
 * Armed by `?dev` on any page, disarmed by `?dev=off`, and the pick is kept in
 * `sessionStorage` exactly as the open-state switch beside it is. That matters more than it
 * looks: a router link carries no query, so without the store the switch would fall off at
 * the first click and a sweep across the catalogue would measure its first page only.
 *
 * There is deliberately **no setter and no control on the page**. The pick is read once per
 * page load, from the URL or from the store, so there is nothing in a running page to flip —
 * and a visible toggle would be a control nobody approved. A test that wants the armed half
 * writes the ref.
 *
 * The reading itself — the URL, the store, and what a refusing store does — is in
 * `devViewState.ts`, which has no framework in it so that the React reference decides the
 * switch by the same rule. This file only makes the answer reactive. Read at import, which is
 * once per page load. Reactive, because the pages that read it are rendered before anything
 * else could.
 */
export const devView = ref(decideDevView());
