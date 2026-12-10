/**
 * Where a dialog puts the focus as it opens, when its caller names a place (`initialFocus` on
 * `Dialog` and `DialogSurface` in both component packages). Framework-free, so the two packages
 * hold one rule. Absent, a dialog keeps its engine's own choice, the first focusable element,
 * which is the close button when one is drawn; nothing here runs then.
 *
 * - `close`: the close button, else the panel.
 * - `panel`: the panel itself. It carries `tabindex="-1"`, so the focus is programmatic and no
 *   ring shows.
 * - `first-field`: the first field in the body a person can see and focus, else the panel. A
 *   field is an `input` (not `type="hidden"`), a `select`, a `textarea`, an editable region, or
 *   an element with a field role: `checkbox`, `combobox`, `listbox`, `radio`, `searchbox`,
 *   `slider`, `spinbutton`, `switch` or `textbox`. So a select's trigger, a switch and a rating
 *   are fields; a plain button is not, nor a picker drawn as one (a colour or a symbol picker's
 *   trigger), and a dialog that opens on a form starts the caret in it.
 *
 *   A field is skipped when it is disabled (itself or by a disabled `fieldset`), `hidden`,
 *   `aria-hidden` (itself or an ancestor inside the scope), `inert` (likewise), out of the tab
 *   order (`tabindex="-1"`) or, where the page has a layout, not rendered. That skips the native
 *   input a family keeps beside its visible control (a checkbox's, a switch's or a select's, for
 *   a form), and takes the visible control, which is a field by its role. A field drawn INSIDE
 *   another control (a file input inside its dropzone) stands for that control, which is then
 *   the target, if a person can focus and see it.
 *
 * The answer is never nothing: every branch ends at the panel. `focusDialogTarget` also checks
 * that the focus arrived, because a browser refuses it on an element CSS has hidden, and moves on
 * to the next place, so a dialog that names a place never leaves the focus behind itself.
 */
export type DialogInitialFocus = 'close' | 'panel' | 'first-field';

/** The parts a dialog hands over: its panel, the body it scrolls and its close button, if drawn. */
export interface DialogFocusParts {
    panel: HTMLElement;
    body?: HTMLElement | null;
    close?: HTMLElement | null;
}

const FIELD_ROLES = [
    'checkbox',
    'combobox',
    'listbox',
    'radio',
    'searchbox',
    'slider',
    'spinbutton',
    'switch',
    'textbox',
];

const FIELDS = [
    'input:not([type="hidden"])',
    'select',
    'textarea',
    '[contenteditable]:not([contenteditable="false"])',
    ...FIELD_ROLES.map((role) => `[role="${role}"]`),
].join(', ');

/** A control a field can be drawn inside, which it then stands for. */
const CONTROLS = ['button', '[role="button"]', ...FIELD_ROLES.map((r) => `[role="${r}"]`)].join(
    ', ',
);

const NATIVE_FOCUSABLE = /^(INPUT|SELECT|TEXTAREA|BUTTON)$/;

/** Whether the element takes the focus from a person: by its kind, a tab stop or editing. */
function takesFocus(el: HTMLElement): boolean {
    const tabindex = el.getAttribute('tabindex');
    if (tabindex !== null) return Number(tabindex) >= 0;
    const editable = el.getAttribute('contenteditable');
    return NATIVE_FOCUSABLE.test(el.tagName) || (editable !== null && editable !== 'false');
}

/** Whether a person can see and focus the element, read up to `scope` and no further. */
function usable(el: HTMLElement, scope: HTMLElement, layout: boolean): boolean {
    if (!takesFocus(el)) return false;
    if ((el as HTMLInputElement).disabled || el.closest('fieldset:disabled') !== null) return false;
    for (let node: HTMLElement | null = el; node !== null; node = node.parentElement) {
        if (
            node.hidden ||
            node.getAttribute('aria-hidden') === 'true' ||
            node.hasAttribute('inert')
        ) {
            return false;
        }
        if (node === scope) break;
    }
    return !layout || el.getClientRects().length > 0;
}

/** The control `field` is drawn inside, within `scope`, or the field itself. */
function standsFor(field: HTMLElement, scope: HTMLElement): HTMLElement {
    const control = field.parentElement?.closest<HTMLElement>(CONTROLS) ?? null;
    return control !== null && scope.contains(control) && control !== scope ? control : field;
}

/** Every place `mode` names, best first; the panel is always last. */
function places(mode: DialogInitialFocus, parts: DialogFocusParts): HTMLElement[] {
    const found: HTMLElement[] = [];
    if (mode === 'close' && parts.close) found.push(parts.close);
    if (mode === 'first-field') {
        const scope = parts.body ?? parts.panel;
        // jsdom and a server have no layout: every element reads as unrendered there, so the
        // rendered check is asked only where the panel itself has a box.
        const layout = parts.panel.getClientRects().length > 0;
        for (const field of scope.querySelectorAll<HTMLElement>(FIELDS)) {
            const target = standsFor(field, scope);
            if (!found.includes(target) && usable(target, scope, layout)) found.push(target);
        }
    }
    found.push(parts.panel);
    return found;
}

/** The element `initialFocus` names in this dialog: never `null`, the panel is the last resort. */
export function dialogFocusTarget(mode: DialogInitialFocus, parts: DialogFocusParts): HTMLElement {
    return places(mode, parts)[0]!;
}

/**
 * Focuses the element `initialFocus` names and returns the one that holds the focus. A place
 * the browser refuses (CSS hid it, so nothing could tell from its attributes) is passed over for
 * the next one, and the panel ends the list, so the focus is never left behind the dialog.
 */
export function focusDialogTarget(mode: DialogInitialFocus, parts: DialogFocusParts): HTMLElement {
    const list = places(mode, parts);
    for (const target of list) {
        target.focus({ preventScroll: true });
        if (target.ownerDocument.activeElement === target) return target;
    }
    return list[list.length - 1]!;
}
