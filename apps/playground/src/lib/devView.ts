import { ref } from 'vue';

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
 */
const KEY = 'brix-playground:dev-view';

/**
 * `null` when the URL says nothing about it, which is not the same as `?dev=off`: the first
 * leaves the stored pick standing, the second overwrites it.
 */
function fromUrl(): boolean | null {
    try {
        const asked = new URLSearchParams(window.location.search).get('dev');
        return asked === null ? null : asked !== 'off';
    } catch {
        return null;
    }
}

/**
 * Read at import, which is once per page load. A store that refuses — a private window, a
 * blocked store, a test environment without one — leaves the switch working and unremembered
 * rather than breaking the page it is on.
 */
function stored(): boolean {
    try {
        return window.sessionStorage.getItem(KEY) === 'on';
    } catch {
        return false;
    }
}

function remember(on: boolean): void {
    try {
        window.sessionStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
        // See `stored()`: the pick holds for this page either way.
    }
}

function decide(): boolean {
    const asked = fromUrl();
    if (asked === null) return stored();
    remember(asked);
    return asked;
}

/** Reactive, because the pages that read it are rendered before anything else could. */
export const devView = ref(decide());
