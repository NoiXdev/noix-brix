import { applyContentWidth, initAppearance } from '@noix-dev/brix-core';
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import { applyControlSizeQuery } from './lib/controlSizeQuery';
import { fallbackRoute, routes } from './routes';
import './styles.css';
import { fallbackTheme, themes } from './themes';

/**
 * Before the application mounts, so the first paint already carries the theme, the colour
 * mode, the two density axes and the content width the visitor last chose, rather than flipping to them a
 * frame later. `'brix'` is the storage prefix the appearance picker in the header is given
 * as well — the two have to agree or a pick would be written where nothing reads it.
 *
 * The theme list is passed, not left out: a remembered name that is not one of these — a
 * theme that was renamed, or a hand-edited `brix.theme` — would otherwise be written onto
 * the document, match no stylesheet, and unbind all 71 roles at once. With the list it
 * falls back to `graphite`, the brand-free reference theme, which is also what a visitor
 * with nothing stored gets.
 */
initAppearance('brix', fallbackTheme, themes, { contentWidth: true });
// `?touch` / `?touch=off`: the touch size, which the picker does not offer (ADR 0027).
applyControlSizeQuery(window.location.search, 'brix');

/**
 * `?width=boxed` or `?width=full` sets the reader's content width for this tab and remembers it,
 * so a frame page can be opened in either without the switch on the page. Anything else is
 * ignored. `contentWidth: true` above is what reads it back on the next load.
 */
const widthQuery = new URLSearchParams(window.location.search).get('width');
if (widthQuery === 'boxed' || widthQuery === 'full')
    applyContentWidth(widthQuery, 'brix.contentWidth');

const router = createRouter({
    // The base is Vite's, `/` unless the build was given another, so a deployment that mounts
    // this application under a path resolves its routes inside it.
    history: createWebHistory(import.meta.env.BASE_URL),
    // The fallback is last on purpose: `/:pathMatch(.*)*` matches everything, so a route
    // listed after it would never be reached.
    routes: [...routes, fallbackRoute],
});

createApp(App).use(router).mount('#app');
