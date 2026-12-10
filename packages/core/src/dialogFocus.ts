/**
 * Where a dialog puts the focus as it opens, when its caller names a place (`initialFocus` on
 * `Dialog` and `DialogSurface` in both component packages). Framework-free, so the two packages
 * hold one rule. Absent, a dialog keeps its engine's own choice, the first focusable element,
 * which is the close button when one is drawn; nothing here runs then.
 *
 * - `close`: the close button, else the panel.
 * - `panel`: the panel itself. It carries `tabindex="-1"`, so the focus is programmatic and no
 *   ring shows.
 * - `first-field`: the first enabled `input` (not `type="hidden"`), `select`, `textarea` or
 *   editable region in the body, else the panel. A field inside a disabled `fieldset` is not
 *   enabled. Buttons are not fields: a dialog that opens on a form starts the caret in it.
 *
 * The answer is never nothing: every branch ends at the panel, so a dialog that names a place
 * never leaves the focus outside itself.
 */
export type DialogInitialFocus = 'close' | 'panel' | 'first-field';

/** The parts a dialog hands over: its panel, the body it scrolls and its close button, if drawn. */
export interface DialogFocusParts {
    panel: HTMLElement;
    body?: HTMLElement | null;
    close?: HTMLElement | null;
}

const FIELDS =
    'input:not([type="hidden"]):not([disabled]), select:not([disabled]), ' +
    'textarea:not([disabled]), [contenteditable]:not([contenteditable="false"])';

/** The element `initialFocus` names in this dialog: never `null`, the panel is the last resort. */
export function dialogFocusTarget(mode: DialogInitialFocus, parts: DialogFocusParts): HTMLElement {
    if (mode === 'close') {
        return parts.close ?? parts.panel;
    }
    if (mode === 'first-field') {
        const scope = parts.body ?? parts.panel;
        for (const field of scope.querySelectorAll<HTMLElement>(FIELDS)) {
            if (field.closest('fieldset:disabled') === null) {
                return field;
            }
        }
    }
    return parts.panel;
}
