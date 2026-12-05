/**
 * The framework-free half of the dev-view switch: where the pick is read from and where it is
 * kept. `devView.ts` wraps it in a Vue ref, and the React reference
 * (`apps/playground-react/src/lib/devView.ts`) reads the same function, so the two
 * applications decide the switch by one rule. The rule itself is documented in `devView.ts`.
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
 * A store that refuses — a private window, a blocked store, a test environment without one —
 * leaves the switch working and unremembered rather than breaking the page it is on.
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

/**
 * The pick for this page load: the URL's when it says anything (and then remembered), the
 * stored one otherwise. Call it once per page load, at import, and keep the answer.
 */
export function decideDevView(): boolean {
    const asked = fromUrl();
    if (asked === null) return stored();
    remember(asked);
    return asked;
}
