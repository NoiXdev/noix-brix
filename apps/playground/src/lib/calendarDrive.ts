/**
 * Driving the three date families' calendars from the contrast measurement.
 *
 * Their calendar is a popover portaled to `document.body` and owned by the picker itself: there
 * is no `v-model:open` to flip from outside, so the open states click the field's own
 * "open calendar" button, as a person would, and wait for the panel to exist. Everything here
 * looks its surface up when it is **called**, and **throws, naming the identifier it looked for**
 * when the surface is absent: see the `OpenState` contract in `measureContrast.ts`.
 *
 * Nothing here focuses an element, so nothing can scroll the page.
 */

const PANEL = 'date-picker-panel';
const OPEN_BUTTON = 'date-field-open';

/** How long a calendar gets to appear: well inside the walk's own two-second deadline. */
const APPEAR_MS = 1000;

const byTestId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** The open-calendar button of the picker whose text input carries `data-testid="input"`. */
export function openButton(input: string): HTMLElement {
    const field = byTestId(input);
    if (!field) throw new Error(`no date field with data-testid "${input}" on the page`);
    const button = field
        .closest('[data-slot]')
        ?.querySelector<HTMLElement>(`[data-testid="${OPEN_BUTTON}"]`);
    if (!button) {
        throw new Error(`no "${OPEN_BUTTON}" button beside the date field "${input}"`);
    }

    return button;
}

/** The calendar panel, or `null` while no calendar is open. */
export function panel(): HTMLElement | null {
    return byTestId(PANEL);
}

async function until(done: () => boolean): Promise<boolean> {
    const end = Date.now() + APPEAR_MS;
    while (Date.now() < end) {
        if (done()) return true;
        await new Promise((resolve) => setTimeout(resolve, 16));
    }

    return done();
}

/**
 * Whether the open panel belongs to the picker named by `input`: the panel's popover layer is
 * the element the picker's open button controls, and that button says it is expanded.
 */
function belongsTo(input: string): boolean {
    const button = openButton(input);
    const layer = panel()?.closest('[id]');

    return (
        layer !== null &&
        layer !== undefined &&
        button.getAttribute('aria-controls') === layer.id &&
        button.getAttribute('aria-expanded') === 'true'
    );
}

/**
 * Opens the calendar of the picker named by `input`, and returns the panel it drew.
 *
 * Throws when a calendar is already open before the click, and when the panel that appears is
 * not this picker's: a state left open would otherwise satisfy the wait and be measured under
 * the next state's name.
 */
export async function openCalendar(input: string): Promise<HTMLElement> {
    const button = openButton(input);
    if (panel() !== null) {
        throw new Error(
            `a calendar "${PANEL}" was already open before opening "${input}": a state was left open`,
        );
    }
    button.click();
    if (!(await until(() => panel() !== null))) {
        throw new Error(`the calendar panel "${PANEL}" did not appear after opening "${input}"`);
    }
    if (!(await until(() => belongsTo(input)))) {
        throw new Error(`the calendar panel "${PANEL}" that appeared is not the one of "${input}"`);
    }

    return panel() as HTMLElement;
}

/** Puts the calendar away again; throws when it is still there after the wait. */
export async function closeCalendar(input: string): Promise<void> {
    if (panel() === null) return;
    openButton(input).click();
    if (!(await until(() => panel() === null))) {
        throw new Error(`the calendar panel "${PANEL}" is still open after closing "${input}"`);
    }
}

/** One day button in the open calendar, by its ISO date. */
export function dayButton(iso: string): HTMLElement {
    const day = panel()?.querySelector<HTMLElement>(`[data-date="${iso}"]`);
    if (!day) throw new Error(`no day button with data-date "${iso}" in the open calendar`);

    return day;
}

/** The first element in the open calendar matching `selector`, or a throw naming `what`. */
export function inPanel(selector: string, what: string): HTMLElement {
    const el = panel()?.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`no ${what} (${selector}) in the open calendar`);

    return el;
}

/**
 * The first element in the **whole open layer** matching `selector`: the calendar panel and
 * whatever sits beside it, such as the date and time picker's time list, which is the panel's
 * sibling and not inside it.
 */
export function inLayer(selector: string, what: string): HTMLElement {
    const el = panel()?.parentElement?.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`no ${what} (${selector}) in the open calendar layer`);

    return el;
}
