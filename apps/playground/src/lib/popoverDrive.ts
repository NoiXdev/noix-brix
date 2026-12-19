/**
 * Driving the popover pickers and the address dialog from the contrast measurement.
 *
 * The time, colour and icon pickers hang their panel on the shared popover shell, which
 * portals it to `document.body` and keeps its open state to itself: there is no flag to flip
 * from outside. So an open state does what a person does, a click on the field's button, and
 * waits for the panel the button then names with `aria-controls` (reka renders that attribute
 * only while the panel exists). Everything looks its surface up when it is **called** and
 * **throws, naming what it looked for**, when the surface is absent: see the `OpenState`
 * contract in `measureContrast.ts`.
 *
 * A trigger is found by the field's `label`, because the trigger's accessible name is composed
 * per field ("Choose a colour, Accent") and that composition is the one thing every instance
 * on a page differs by. The suffix is matched rather than the whole name, so a page does not
 * restate the English default of a family it does not own.
 *
 * Nothing here focuses an element, so nothing can scroll the page.
 */
import { appears, goes, need, until } from './mediaDrive';

/** The button of the field labelled `label`, among those whose name ends `, <label>`. */
export function triggerOf(label: string): HTMLElement {
    const hits = [...document.querySelectorAll<HTMLElement>('button[aria-label]')].filter((el) =>
        el.getAttribute('aria-label')?.endsWith(`, ${label}`),
    );
    if (hits.length !== 1) {
        throw new Error(
            `${hits.length} buttons named "…, ${label}" on the page, expected exactly one`,
        );
    }

    return hits[0]!;
}

/** The panel the trigger controls, or `null` while it is shut. */
function panelOf(trigger: HTMLElement): HTMLElement | null {
    const id = trigger.getAttribute('aria-controls');

    return id ? document.getElementById(id) : null;
}

/**
 * Opens the picker labelled `label` and returns its panel. Throws when the panel is already
 * open before the click (a state left open would otherwise be measured under the next state's
 * name) and when it does not appear.
 */
export async function openPicker(label: string): Promise<HTMLElement> {
    const trigger = triggerOf(label);
    if (panelOf(trigger) !== null) {
        throw new Error(`the panel of "${label}" was already open: a state was left open`);
    }
    trigger.click();
    if (!(await until(() => panelOf(trigger) !== null))) {
        throw new Error(`the panel of "${label}" did not open after a click on its button`);
    }

    return panelOf(trigger)!;
}

/** Closes it with the button again, and waits until the panel is gone. */
export async function closePicker(label: string): Promise<void> {
    const trigger = triggerOf(label);
    if (panelOf(trigger) === null) return;
    trigger.click();
    if (!(await until(() => panelOf(trigger) === null))) {
        throw new Error(`the panel of "${label}" is still open after a second click`);
    }
}

/** Throws, naming `what`, unless `selector` matches inside `panel`. */
export function inside(panel: HTMLElement, selector: string, what: string): HTMLElement {
    const el = panel.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`no ${what} (${selector}) in the open panel`);

    return el;
}

/** Opens the address dialog of the field labelled `label` and waits for its footer. */
export async function openAddress(label: string): Promise<void> {
    const hits = [...document.querySelectorAll<HTMLElement>('[data-testid="address-edit"]')].filter(
        (el) => el.getAttribute('aria-label')?.endsWith(`, ${label}`),
    );
    if (hits.length !== 1) {
        throw new Error(`${hits.length} address buttons named "…, ${label}" on the page`);
    }
    hits[0]!.click();
    await appears('dialog-footer', `a click on the address button of "${label}"`);
}

/** Closes the open dialog with its own cross, and waits until its footer is gone. */
export async function closeAddress(): Promise<void> {
    need('dialog-close').click();
    await goes('dialog-footer', "the address dialog's cross");
}

/** The cron field's builder button whose name ends with the field's `label`. */
function cronBuilderOf(label: string): HTMLElement {
    const hits = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="cron-field-builder"]'),
    ].filter((el) => {
        const ids = (el.getAttribute('aria-labelledby') ?? '').split(' ');
        return document.getElementById(ids.at(-1) ?? '')?.textContent?.trim() === label;
    });
    if (hits.length !== 1) {
        throw new Error(`${hits.length} cron builder buttons named "…, ${label}" on the page`);
    }

    return hits[0]!;
}

/** Opens the builder of the cron field labelled `label`, and waits for its dialog's footer. */
export async function openCronBuilder(label: string): Promise<void> {
    cronBuilderOf(label).click();
    await appears('dialog-footer', `a click on the builder button of "${label}"`);
}

/** Closes the open builder with the dialog's own cross, and waits until its footer is gone. */
export async function closeCronBuilder(): Promise<void> {
    need('dialog-close').click();
    await goes('dialog-footer', "the cron builder's cross");
}

/** The trigger of the recurrence field the label `label` names. */
function recurrenceTriggerOf(label: string): HTMLElement {
    const hits = [
        ...document.querySelectorAll<HTMLElement>(
            '[data-slot="recurrence-field"] [data-slot="select-trigger"]',
        ),
    ].filter((el) => {
        const ids = (el.getAttribute('aria-labelledby') ?? '').split(' ');
        return document.getElementById(ids[0] ?? '')?.textContent?.trim() === label;
    });
    if (hits.length !== 1) {
        throw new Error(`${hits.length} recurrence fields labelled "${label}" on the page`);
    }

    return hits[0]!;
}

/**
 * Opens the builder of the recurrence field labelled `label` as a pointer does: a press on the
 * trigger opens its list, and a release on "Custom…" (the last row) opens the dialog. The rows
 * are pointer-driven because a keyboard open lights nothing in an unfocused document.
 */
export async function openRecurrenceBuilder(label: string): Promise<void> {
    const trigger = recurrenceTriggerOf(label);
    const pointer = { bubbles: true, pointerType: 'mouse', button: 0 } as const;
    trigger.dispatchEvent(new PointerEvent('pointerdown', pointer));
    if (!(await until(() => document.querySelector('[role="listbox"] [role="option"]') !== null))) {
        throw new Error(`the list of "${label}" did not open after a press on its trigger`);
    }
    const custom = [...document.querySelectorAll<HTMLElement>('[role="option"]')].at(-1)!;
    custom.dispatchEvent(new PointerEvent('pointermove', pointer));
    custom.dispatchEvent(new PointerEvent('pointerup', pointer));
    await appears('dialog-footer', `a release on the last row of "${label}"`);
}

/** Closes the open builder with the dialog's own cross, and waits until its footer is gone. */
export async function closeRecurrenceBuilder(): Promise<void> {
    need('dialog-close').click();
    await goes('dialog-footer', "the recurrence builder's cross");
}
