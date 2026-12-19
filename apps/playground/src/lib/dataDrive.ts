/**
 * Driving the data families from the contrast measurement.
 *
 * Every surface the colour decisions of these families rest on exists only after something
 * happens: the column menu, the sort menu and the filter menu draw nothing until opened, and the
 * pinned actions cell is only pinned once the table has scrolled under it. So each state does
 * what a person does and then **checks that it got what it claims**, throwing, with the
 * identifier it looked for, when it did not: the walk prints a throw as "Not measured", which is
 * an answer, and a clean page that never opened its surface is not.
 *
 * The two menus that hang on the shared popover shell (columns, filter) open with a click on
 * their trigger. The sort menu is a reka dropdown, which opens on a pointer-down or on a key,
 * so it takes the key, as the row-actions page does for its kebab. Nothing here focuses a
 * control it does not have to, and nothing scrolls the page: only the table's own scroller.
 *
 * A state looks everything up when it is **driven**, not when it is declared.
 */
import { nextTick } from 'vue';
import type { OpenState } from './measureContrast';
import { appears, byTestId, goes, need, until } from './mediaDrive';

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/** Two frames: enough for a sticky cell to have been laid out against the new scroll offset. */
async function frames(): Promise<void> {
    await frame();
    await frame();
}

/** Throws, naming `selector` and the state, unless something in `scope` matches it. */
function within(scope: ParentNode, selector: string, what: string): HTMLElement {
    const el = scope.querySelector<HTMLElement>(selector);
    if (el === null) throw new Error(`no ${what} (${selector}) in the open surface`);

    return el;
}

/** Opens a popover-shell panel by its trigger and waits for the panel's own test id. */
async function openPanel(trigger: string, panel: string): Promise<HTMLElement> {
    if (byTestId(panel) !== null) {
        throw new Error(`the panel "${panel}" was already open: a state was left open`);
    }
    need(trigger).click();

    return appears(panel, `a click on "${trigger}"`);
}

async function closePanel(trigger: string, panel: string): Promise<void> {
    if (byTestId(panel) === null) return;
    need(trigger).click();
    await goes(panel, `a second click on "${trigger}"`);
}

/**
 * The column menu, open. Its show-all button draws `text-primary-on-wash` over the panel, and
 * the tag on a column that is off by default draws `text-muted-foreground` over `bg-muted`:
 * neither had been read.
 */
export function columnMenuState(): OpenState {
    return {
        name: 'the column menu open',
        open: async () => {
            const panel = await openPanel('column-menu-trigger', 'column-menu-panel');
            within(panel, '[data-testid="column-menu-show-all"]', 'show-all button');
            within(panel, '[data-testid^="column-menu-tag-off-"]', 'tag on a column that is off');
        },
        close: () => closePanel('column-menu-trigger', 'column-menu-panel'),
    };
}

/**
 * The sort menu of the column that offers choices, open, with an entry active. The active entry
 * draws `text-primary-on-wash` over the dropdown's own panel, a separate surface from the column
 * menu's popover shell, so the pairing needs its own reading.
 */
export function sortMenuState(columnLabel: string): OpenState {
    const menu = 'sortable-head-menu';
    const trigger = (): HTMLElement => {
        const hits = [
            ...document.querySelectorAll<HTMLElement>('[data-testid="sortable-head-button"]'),
        ].filter((el) => el.textContent?.trim().startsWith(columnLabel));
        if (hits.length !== 1) {
            throw new Error(
                `${hits.length} sort buttons start with "${columnLabel}" on the page, expected one`,
            );
        }

        return hits[0]!;
    };

    return {
        name: 'the sort menu open, an entry active',
        open: async () => {
            if (byTestId(menu) !== null) {
                throw new Error(`the panel "${menu}" was already open: a state was left open`);
            }
            const button = trigger();
            button.focus({ preventScroll: true });
            button.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
            const panel = await appears(menu, `ArrowDown on the "${columnLabel}" sort button`);
            within(panel, '[data-active]', 'active sort entry');
        },
        close: async () => {
            const panel = byTestId(menu);
            if (panel === null) return;
            panel.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await goes(menu, 'Escape on the sort menu');
        },
    };
}

const ROW = '[data-testid^="filter-check-row-"]';
/**
 * What each toggle is named for: the reveal shows tail rows, a group toggle shows child rows.
 *
 * Keyed on `data-row`, which the component states from what it knows, and not on the classes
 * that happen to draw those rows. Keying on `text-muted-foreground` and `border-l-2` was
 * reachable-correct — each was the only such class on a row element, and each gated on the flag
 * — and still wrong in kind: it tied this instrument to a restyle, and this is the one
 * instrument no other instrument checks. `~=` because a child row in the tail carries both
 * tokens, exactly as it carried both classes.
 */
const TAIL_ROWS = `${ROW}[data-row~="tail"]`;
const CHILD_ROWS = `${ROW}[data-row~="child"]`;

const rowsOf = (selector: string): number => document.querySelectorAll(selector).length;

/**
 * Clicks `el` only if it says it is collapsed, and waits for the rows it is named for to land.
 * Already expanded is a valid state, but only with those rows on the page: an element that says
 * so with none is a surface that was never reached, and that throws as the click path does.
 */
export async function expand(el: HTMLElement, what: string, rows: string): Promise<void> {
    if (el.getAttribute('aria-expanded') === 'true') {
        if (rowsOf(rows) === 0) {
            throw new Error(`${what} says it is expanded but no row of ${rows} is on the page`);
        }

        return;
    }
    const before = rowsOf(rows);
    el.click();
    await nextTick();
    if (!(await until(() => rowsOf(rows) > before))) {
        throw new Error(
            `${what} gave no new row: ${before} rows before the click, ${rowsOf(rows)} after`,
        );
    }
}

/**
 * The filter menu, open, with its search field, its collapsed tail revealed and a group
 * expanded: the rows, the tail's muted text, the counts and the child rows' own ground had
 * never been read. `trigger` is the test id the page gave this menu's button, because a page may
 * hold more than one menu and only one is driven.
 */
export function filterMenuState(trigger: string): OpenState {
    return {
        name: 'the filter menu open, tail revealed, a group expanded',
        open: async () => {
            const panel = await openPanel(trigger, 'filter-check-panel');
            within(panel, '[data-testid="filter-check-search"]', 'search field');
            within(panel, '[data-testid="filter-check-divider"]', 'divider above the tail');
            await expand(
                within(panel, '[data-testid="filter-check-reveal"]', 'reveal button'),
                'the reveal',
                TAIL_ROWS,
            );
            await expand(
                within(panel, '[data-testid^="filter-check-group-toggle-"]', 'group toggle'),
                'the group toggle',
                CHILD_ROWS,
            );
        },
        close: () => closePanel(trigger, 'filter-check-panel'),
    };
}

/** The filter menu with a query that matches nothing: the empty sentence's own ink. */
export function filterEmptyState(trigger: string): OpenState {
    return {
        name: 'the filter menu open, a search with no match',
        open: async () => {
            const panel = await openPanel(trigger, 'filter-check-panel');
            const field = within(
                panel,
                '[data-testid="filter-check-search"]',
                'search field',
            ) as HTMLInputElement;
            field.value = 'no such status';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            await appears('filter-check-empty', 'a query that matches nothing');
        },
        close: () => closePanel(trigger, 'filter-check-panel'),
    };
}

/**
 * The pinned actions cell, over cells that have scrolled under it. Its ground is computed
 * (`color-mix` of `--muted` into `--card`), so no stylesheet states the colour that is painted
 * and the walk has to read it where it stands. It adds no element, so it earns
 * `addsNoElement`: its `open` asserts what it changes and throws when the change is absent. It
 * needs the scroller to really overflow (a table that fits has nothing to pin against) and the
 * cell's right edge to sit on the scroller's.
 *
 * The cell's hover wash is the same `color-mix` and is not driven here: `:hover` is only set by
 * a real pointer.
 */
export function pinnedCellState(wrapper: string): OpenState {
    const scroller = (): HTMLElement =>
        within(need(wrapper), '[data-slot="table-container"]', 'table scroller');

    return {
        name: 'the table scrolled sideways, the actions cell pinned',
        addsNoElement: true,
        open: async () => {
            const box = scroller();
            const overflow = box.scrollWidth - box.clientWidth;
            if (overflow <= 0) {
                throw new Error(
                    `the table does not scroll sideways: ${box.scrollWidth}px of columns in a ${box.clientWidth}px container`,
                );
            }
            box.scrollLeft = Math.floor(overflow / 2);
            await frames();
            const cell = within(box, '[data-actions-cell]', 'actions cell');
            const gap = Math.abs(
                cell.getBoundingClientRect().right - box.getBoundingClientRect().right,
            );
            // The container has a 1px border of its own to the right.
            if (box.scrollLeft === 0 || gap > 2) {
                throw new Error(
                    `the actions cell is not pinned: scrolled ${box.scrollLeft}px, its right edge is ${gap}px from the container's`,
                );
            }
        },
        close: async () => {
            scroller().scrollLeft = 0;
            await frames();
        },
    };
}

const BACK_TO_TOP = '[data-slot="data-table-back-to-top"]';
const PLACEHOLDER_ROW = '[data-slot="data-table-placeholder-row"]';

/** A windowed table's box inside `wrapper`; throws when it cannot scroll on its block axis. */
function windowedBox(wrapper: string): HTMLElement {
    const box = within(need(wrapper), '[data-slot="table-container"]', 'table box');
    if (box.scrollHeight <= box.clientHeight) {
        throw new Error(
            `the table box in "${wrapper}" does not scroll: ${box.scrollHeight}px of rows in a ${box.clientHeight}px box`,
        );
    }

    return box;
}

/**
 * The long tables scrolled three box heights down: each head is stuck to the top of its box, on
 * the ground `stickySurface` names, and each box draws its Back to top pill. The pill is the
 * element the state adds, and it is waited for on a timer, never a frame, which a hidden pane
 * does not run.
 */
export function longScrolledState(wrappers: readonly string[]): OpenState {
    return {
        name: 'the long tables scrolled, the heads stuck and Back to top drawn',
        open: async () => {
            const boxes = wrappers.map(windowedBox);
            for (const box of boxes) box.scrollTop = box.clientHeight * 3;
            for (const wrapper of wrappers) {
                if (!(await until(() => need(wrapper).querySelector(BACK_TO_TOP) !== null))) {
                    throw new Error(`no Back to top pill (${BACK_TO_TOP}) in "${wrapper}"`);
                }
            }
        },
        close: async () => {
            for (const wrapper of wrappers) {
                within(need(wrapper), '[data-slot="table-container"]', 'table box').scrollTop = 0;
            }
            await until(() =>
                wrappers.every((wrapper) => need(wrapper).querySelector(BACK_TO_TOP) === null),
            );
        },
    };
}

/**
 * The reserved table scrolled to its end, past the rows it holds: the rows in view are placeholder
 * rows until their pages land, which takes a page's delay each. A page that has loaded every row
 * draws none, and then the state says so rather than measuring loaded rows as placeholders.
 */
export function reservedScrolledState(wrapper: string): OpenState {
    return {
        name: 'the reserved table scrolled past its rows, placeholder rows drawn',
        open: async () => {
            const box = windowedBox(wrapper);
            box.scrollTop = box.scrollHeight - box.clientHeight;
            if (!(await until(() => need(wrapper).querySelector(PLACEHOLDER_ROW) !== null))) {
                throw new Error(`no placeholder row (${PLACEHOLDER_ROW}) in "${wrapper}"`);
            }
        },
        close: async () => {
            within(need(wrapper), '[data-slot="table-container"]', 'table box').scrollTop = 0;
            await until(() => need(wrapper).querySelector(PLACEHOLDER_ROW) === null);
        },
    };
}
