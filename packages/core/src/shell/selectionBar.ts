/**
 * The arithmetic of a selection bar (issue #291): which of its actions fit, which ones a docked
 * bar draws, and how far above the window's foot a docked bar stands. Framework-free, so the Vue
 * and React packages fold alike.
 */

/** The bar's own width, in pixels, under which Clear is a glyph and "Select all" is in the menu. */
export const SELECTION_BAR_COMPACT = 800;

/** The gap between two parts of the bar, in pixels. */
export const SELECTION_BAR_GAP = 8;

/** How many actions a docked bar draws as glyphs. */
export const SELECTION_BAR_DOCKED_ACTIONS = 2;

/** How long a selection rests before the bar's status line says its count, in milliseconds. */
export const SELECTION_BAR_REST_MS = 500;

/**
 * How many of a bar's actions fit in `room`, counted from the first: the caller's order is kept
 * and the last ones fold first. `widths` are the drawn widths of every action, `more` the width of
 * the button that opens the rest and `gap` the space between two of them. While everything fits
 * the button is not needed and takes no room; once one action folds its room is kept free, so 0 is
 * an answer. `always` says the button is drawn whatever fits, because its menu holds a row that is
 * no action ("Select all"). Widths are rounded up by the caller or given as measured: a sum within
 * half a pixel of the room counts as fitting, because a browser lays out in fractions of a pixel.
 */
export function actionsThatFit(
    widths: readonly number[],
    room: number,
    {
        more,
        gap = SELECTION_BAR_GAP,
        always = false,
    }: { more: number; gap?: number; always?: boolean },
): number {
    const slack = room + 0.5;
    const all = widths.reduce((sum, width) => sum + width + gap, 0) + (always ? more : -gap);
    if (widths.length === 0 || all <= slack) return widths.length;
    let sum = more;
    let fit = 0;
    while (fit < widths.length && sum + gap + widths[fit]! <= slack) {
        sum += gap + widths[fit]!;
        fit += 1;
    }
    return fit;
}

/**
 * The actions a docked bar draws as glyphs, and the ones its menu holds: the first `count` that
 * have an `icon` are glyphs, and every other one, an action without an icon included, stays in the
 * menu in the caller's order.
 */
export function dockedActions<T extends { icon?: unknown }>(
    actions: readonly T[],
    count: number = SELECTION_BAR_DOCKED_ACTIONS,
): { shown: T[]; folded: T[] } {
    const shown: T[] = [];
    const folded: T[] = [];
    for (const action of actions) {
        if (shown.length < count && action.icon !== undefined && action.icon !== null) {
            shown.push(action);
        } else {
            folded.push(action);
        }
    }
    return { shown, folded };
}

/**
 * The words of "Select all" with its number filled in, or, with no total known, the wording
 * without the placeholder and the colon or space before it.
 */
export function selectAllWords(template: string, total: string | null): string {
    return total === null
        ? template.replace(/[\s:]*\{total\}/g, '').trim()
        : template.replaceAll('{total}', () => total);
}

/**
 * How many pixels of the window's foot a phone's tab bar takes, which a docked bar stands above:
 * the height from the top of the drawn `NavTabBar` that reaches the foot, or 0 with none (it is
 * hidden on a wide screen, or there is no tab bar). Reads the page, so call it once mounted.
 */
export function tabBarInset(page: Document): number {
    const view = page.defaultView;
    if (view === null) return 0;
    let inset = 0;
    for (const bar of page.querySelectorAll('[data-slot="nav-tab-bar"]')) {
        const box = bar.getBoundingClientRect();
        if (box.height > 0 && box.bottom >= view.innerHeight - 1) {
            inset = Math.max(inset, view.innerHeight - box.top);
        }
    }
    return Math.max(0, Math.round(inset));
}

/**
 * The first tab stop inside a collection, for a bar that hands the focus back: the element itself
 * when it is a stop, else the first control in it that Tab reaches, else the element, which takes
 * the focus with a `tabindex` of -1 where it has none. `null` for no element, or one that has left
 * the document.
 */
export function collectionStop(element: Element | null | undefined): HTMLElement | null {
    if (!(element instanceof HTMLElement) || !element.isConnected) return null;
    if (element.tabIndex >= 0) return element;
    const stop = [
        ...element.querySelectorAll<HTMLElement>(
            'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
        ),
    ].find(
        (part) =>
            part.tabIndex >= 0 &&
            !part.matches(':disabled, [aria-disabled="true"], input[type="hidden"]') &&
            part.closest('[hidden], [inert]') === null,
    );
    if (stop !== undefined) return stop;
    if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
    return element;
}
