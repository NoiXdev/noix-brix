import { decideDevView } from '../../../playground/src/lib/devViewState';

/**
 * The dev-view switch, decided by the Vue playground's own rule (`devViewState.ts`, documented
 * in `apps/playground/src/lib/devView.ts`): armed by `?dev` on any page, disarmed by
 * `?dev=off`, and kept in `sessionStorage` for the tab, because a link carries no query.
 *
 * With it off, the facts bar and the contrast panel are not on the page **and no reading is
 * taken at all**, so a sweep that forgets the query walks a site that looks clean and has
 * measured nothing.
 *
 * Read once, at import, which is once per page load. There is no setter and no control on the
 * page: there is nothing in a running page to flip. A function rather than a constant so that
 * a suite can answer it either way.
 */
const on = decideDevView();

export function devViewOn(): boolean {
    return on;
}
