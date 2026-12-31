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
 *   field is an `input` (not `type="hidden"`, nor one drawn as a button: `submit`, `button`,
 *   `reset`, `image`), a `select`, a `textarea`, an editable region, or an element with a field
 *   role: `checkbox`, `combobox`, `listbox`, `radio`, `searchbox`, `slider`, `spinbutton`,
 *   `switch` or `textbox`. So a select's trigger, a switch and a rating are fields; a plain
 *   button is not, nor a picker drawn as one (a colour or a symbol picker's trigger), and a
 *   dialog that opens on a form starts the caret in it. A native radio group is entered at its
 *   checked radio, else at its first enabled one; a `role="radio"` group at the radio that holds
 *   its tab stop (`tabindex="0"`), because the others are out of the tab order.
 *
 *   A field is skipped when it is disabled (itself or by a disabled `fieldset`), `hidden`,
 *   `aria-hidden` (itself or an ancestor inside the scope), `inert` (likewise), out of the tab
 *   order (`tabindex="-1"`) or, where the page has a layout, not rendered. That skips the native
 *   input a family keeps beside its visible control (a checkbox's, a switch's or a select's, for
 *   a form), and takes the visible control, which is a field by its role. A field drawn INSIDE
 *   another control (a file input inside its dropzone) stands for that control, which is then
 *   the target if a person can focus and see it; where they cannot (a wrapper with a field role
 *   and no tab stop around its input), the field itself is the target.
 *
 * A `DialogFocusGetter` in place of a name gives an element of the caller's own, a button in the
 * footer say, else the panel.
 *
 * The answer is never nothing: every branch ends at the panel. `focusDialogTarget` also checks
 * that the focus arrived, because a browser refuses it on an element CSS has hidden, and moves on
 * to the next place, so a dialog that names a place never leaves the focus behind itself. A place
 * that hands the focus to a control inside it has taken it. The check reads the active element of
 * the panel's own root, so a panel inside a shadow root works too. At most `FOCUS_ATTEMPTS` (5)
 * places are tried, each picked by what can be known without focusing it; after the fifth refusal
 * the panel takes the focus, so a body full of fields CSS has hidden costs five focus calls, not
 * one per field.
 */
export type DialogInitialFocus = 'close' | 'panel' | 'first-field';

/**
 * Finds the element a dialog starts the focus on, asked once as the dialog opens, when its
 * content is on the page. Nothing, an element outside the panel, or one that refuses the focus (a
 * disabled button) sends the focus to the panel.
 */
export type DialogFocusGetter = () => HTMLElement | null | undefined;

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

/** How many places `focusDialogTarget` tries with `.focus()` before the panel takes the focus. */
const FOCUS_ATTEMPTS = 5;

const FIELDS = [
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"])' +
        ':not([type="image"])',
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

/** The control `field` is drawn inside, within `scope`, or `null` when it is drawn in none. */
function controlAround(field: HTMLElement, scope: HTMLElement): HTMLElement | null {
    const control = field.parentElement?.closest<HTMLElement>(CONTROLS) ?? null;
    return control !== null && scope.contains(control) && control !== scope ? control : null;
}

/** The radios of `radio`'s native group within `scope`: same name, same form. */
function radioGroup(radio: HTMLInputElement, scope: HTMLElement): HTMLInputElement[] {
    if (radio.name === '') return [radio];
    return Array.from(scope.querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter(
        (other) => other.name === radio.name && other.form === radio.form,
    );
}

/** Every place `mode` names, best first, at most `FOCUS_ATTEMPTS`; the panel is always last. */
function places(
    mode: DialogInitialFocus | DialogFocusGetter,
    parts: DialogFocusParts,
): HTMLElement[] {
    const found: HTMLElement[] = [];
    if (typeof mode === 'function') {
        const named = mode();
        if (named && parts.panel.contains(named)) found.push(named);
    }
    if (mode === 'close' && parts.close) found.push(parts.close);
    if (mode === 'first-field') {
        const scope = parts.body ?? parts.panel;
        // jsdom and a server have no layout: every element reads as unrendered there, so the
        // rendered check is asked only where the panel itself has a box.
        const layout = parts.panel.getClientRects().length > 0;
        // `seen`: fields already read, a radio group's all at once; `taken`: places already listed.
        const seen = new Set<HTMLElement>();
        const taken = new Set<HTMLElement>();
        for (const field of scope.querySelectorAll<HTMLElement>(FIELDS)) {
            if (found.length >= FOCUS_ATTEMPTS) break;
            if (seen.has(field)) continue;
            let pick: HTMLElement | undefined = field;
            if (field instanceof HTMLInputElement && field.type === 'radio') {
                const group = radioGroup(field, scope);
                for (const radio of group) seen.add(radio);
                const open = group.filter((radio) => usable(radio, scope, layout));
                pick = open.find((radio) => radio.checked) ?? open[0];
                if (pick === undefined) continue;
            }
            const control = controlAround(pick, scope);
            const target =
                control !== null && usable(control, scope, layout)
                    ? control
                    : usable(pick, scope, layout)
                      ? pick
                      : null;
            if (target !== null && !taken.has(target)) {
                taken.add(target);
                found.push(target);
            }
        }
    }
    found.push(parts.panel);
    return found;
}

/** The element `initialFocus` names in this dialog: never `null`, the panel is the last resort. */
export function dialogFocusTarget(
    mode: DialogInitialFocus | DialogFocusGetter,
    parts: DialogFocusParts,
): HTMLElement {
    return places(mode, parts)[0]!;
}

/** Whether the focus is on `target` or inside it, read from the root `target` lives in. */
function holdsFocus(target: HTMLElement): boolean {
    const root = target.getRootNode() as Document | ShadowRoot;
    const active = root.activeElement ?? target.ownerDocument.activeElement;
    return active !== null && target.contains(active);
}

/**
 * Focuses the element `initialFocus` names and returns the place that took the focus (it may
 * have handed it to a control inside it). A place the browser refuses (CSS hid it, so nothing
 * could tell from its attributes) is passed over for the next one, at most `FOCUS_ATTEMPTS` (5)
 * of them, and the panel ends the list, so the focus is never left behind the dialog.
 */
export function focusDialogTarget(
    mode: DialogInitialFocus | DialogFocusGetter,
    parts: DialogFocusParts,
): HTMLElement {
    const list = places(mode, parts);
    for (const target of list) {
        target.focus({ preventScroll: true });
        if (holdsFocus(target)) return target;
    }
    return list[list.length - 1]!;
}
