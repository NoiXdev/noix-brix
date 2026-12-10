import { afterEach, describe, expect, it, vi } from 'vitest';
import { dialogFocusTarget, focusDialogTarget } from './dialogFocus';

// The three places a dialog can put the focus as it opens (`initialFocus`), and the fallback each
// takes when its element is missing: always the panel, never nothing.

afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function panel(html: string): { panel: HTMLElement; body: HTMLElement; close: HTMLElement | null } {
    const root = document.createElement('div');
    root.innerHTML = `<button type="button" data-close>Close</button><div data-body>${html}</div>`;
    document.body.append(root);
    return {
        panel: root,
        body: root.querySelector<HTMLElement>('[data-body]')!,
        close: root.querySelector<HTMLElement>('[data-close]'),
    };
}

describe('dialogFocusTarget', () => {
    it('finds the first enabled field in the body', () => {
        const parts = panel(
            '<input type="hidden" name="job"><input disabled aria-label="Bench">' +
                '<button type="button">Pick</button><input aria-label="Customer"><textarea></textarea>',
        );
        expect(dialogFocusTarget('first-field', parts)).toBe(
            parts.body.querySelector('[aria-label="Customer"]'),
        );
    });

    it('takes a select, a textarea or an editable region as a field', () => {
        expect(dialogFocusTarget('first-field', panel('<select></select>')).tagName).toBe('SELECT');
        document.body.innerHTML = '';
        expect(dialogFocusTarget('first-field', panel('<textarea></textarea>')).tagName).toBe(
            'TEXTAREA',
        );
        document.body.innerHTML = '';
        const editable = panel(
            '<div contenteditable="false"></div><div contenteditable="true"></div>',
        );
        expect(dialogFocusTarget('first-field', editable).getAttribute('contenteditable')).toBe(
            'true',
        );
    });

    it('falls back to the panel when the body has no field', () => {
        const parts = panel('<p>Brake service</p><button type="button">Pick</button>');
        expect(dialogFocusTarget('first-field', parts)).toBe(parts.panel);
    });

    it('skips a field inside a disabled fieldset', () => {
        const parts = panel('<fieldset disabled><input aria-label="Bike"></fieldset>');
        expect(dialogFocusTarget('first-field', parts)).toBe(parts.panel);
    });

    it('focuses the close button, else the panel', () => {
        const parts = panel('<input aria-label="Customer">');
        expect(dialogFocusTarget('close', parts)).toBe(parts.close);
        expect(dialogFocusTarget('close', { ...parts, close: null })).toBe(parts.panel);
    });

    it('focuses the panel itself for panel', () => {
        const parts = panel('<input aria-label="Customer">');
        expect(dialogFocusTarget('panel', parts)).toBe(parts.panel);
    });

    it('searches the whole panel when there is no body', () => {
        const parts = panel('<input aria-label="Customer">');
        expect(dialogFocusTarget('first-field', { panel: parts.panel })).toBe(
            parts.body.querySelector('input'),
        );
    });

    // A field nobody can see or reach is not where a person starts typing (F1 of the stage-3c
    // review). Each row is the first control a shipped field family draws in a form.
    const unseen: [string, string][] = [
        ['hidden', '<input hidden aria-label="Gone">'],
        ['aria-hidden on itself', '<input aria-hidden="true" aria-label="Gone">'],
        [
            'inside an aria-hidden ancestor',
            '<div aria-hidden="true"><input aria-label="Gone"></div>',
        ],
        ['tabindex -1', '<input tabindex="-1" aria-label="Gone">'],
        ['inert', '<div inert><input aria-label="Gone"></div>'],
        ['a hidden select', '<select aria-hidden="true" tabindex="-1" name="bench"></select>'],
    ];
    for (const [why, html] of unseen) {
        it(`skips a field that is ${why}`, () => {
            const parts = panel(`${html}<input aria-label="Customer">`);
            expect(dialogFocusTarget('first-field', parts)).toBe(
                parts.body.querySelector('[aria-label="Customer"]'),
            );
        });
    }

    it('takes the visible checkbox, not the bubble input beside it', () => {
        const parts = panel(
            '<button type="button" role="checkbox" aria-checked="false" aria-label="Paid"></button>' +
                '<input type="checkbox" aria-hidden="true" tabindex="-1" name="paid">' +
                '<input aria-label="Customer">',
        );
        expect(dialogFocusTarget('first-field', parts)).toBe(
            parts.body.querySelector('[role="checkbox"]'),
        );
    });

    it('takes a switch, a select trigger and a slider as fields', () => {
        for (const role of ['switch', 'combobox', 'slider', 'radio']) {
            document.body.innerHTML = '';
            const parts = panel(
                `<button type="button" role="${role}" aria-label="Field"></button>` +
                    '<input aria-label="Customer">',
            );
            expect(dialogFocusTarget('first-field', parts).getAttribute('role')).toBe(role);
        }
    });

    it('takes the radio that holds the tab stop, not the first one', () => {
        const parts = panel(
            '<div role="radiogroup"><button role="radio" tabindex="-1" aria-label="Bench 1"></button>' +
                '<button role="radio" tabindex="0" aria-label="Bench 2"></button></div>',
        );
        expect(dialogFocusTarget('first-field', parts).getAttribute('aria-label')).toBe('Bench 2');
    });

    it('skips a field role that cannot take the focus', () => {
        const parts = panel(
            '<div role="switch" aria-label="Off"></div><input aria-label="Customer">',
        );
        expect(dialogFocusTarget('first-field', parts)).toBe(
            parts.body.querySelector('[aria-label="Customer"]'),
        );
    });

    it('takes the control a field is drawn inside: the dropzone around a file input', () => {
        const parts = panel(
            '<div role="button" tabindex="0" data-dropzone><input type="file" class="hidden"></div>' +
                '<input aria-label="Customer">',
        );
        expect(dialogFocusTarget('first-field', parts)).toBe(
            parts.body.querySelector('[data-dropzone]'),
        );
    });

    it('skips a field that is not rendered, where the page has a layout', () => {
        const parts = panel('<input aria-label="Gone"><input aria-label="Customer">');
        const gone = parts.body.querySelector<HTMLElement>('[aria-label="Gone"]')!;
        const rect = { length: 1 } as unknown as DOMRectList;
        const none = { length: 0 } as unknown as DOMRectList;
        vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
            return this === gone ? none : rect;
        });
        expect(dialogFocusTarget('first-field', parts)).toBe(
            parts.body.querySelector('[aria-label="Customer"]'),
        );
    });
});

describe('focusDialogTarget', () => {
    it('focuses the target and returns it', () => {
        const parts = panel('<input aria-label="Customer">');
        parts.panel.tabIndex = -1;
        const field = parts.body.querySelector<HTMLElement>('input')!;
        expect(focusDialogTarget('first-field', parts)).toBe(field);
        expect(document.activeElement).toBe(field);
    });

    it('moves on when a field refuses the focus, and ends at the panel', () => {
        const parts = panel('<input aria-label="Gone"><input aria-label="Bike">');
        parts.panel.tabIndex = -1;
        for (const field of parts.body.querySelectorAll<HTMLElement>('input')) {
            field.focus = () => {};
        }
        expect(focusDialogTarget('first-field', parts)).toBe(parts.panel);
        expect(document.activeElement).toBe(parts.panel);
    });

    it('takes the next field when the first refuses the focus', () => {
        const parts = panel('<input aria-label="Gone"><input aria-label="Bike">');
        parts.panel.tabIndex = -1;
        parts.body.querySelector<HTMLElement>('[aria-label="Gone"]')!.focus = () => {};
        const bike = parts.body.querySelector<HTMLElement>('[aria-label="Bike"]')!;
        expect(focusDialogTarget('first-field', parts)).toBe(bike);
        expect(document.activeElement).toBe(bike);
    });

    it('ends at the panel when the close button refuses the focus', () => {
        const parts = panel('');
        parts.panel.tabIndex = -1;
        parts.close!.focus = () => {};
        expect(focusDialogTarget('close', parts)).toBe(parts.panel);
    });
});
