import { afterEach, describe, expect, it } from 'vitest';
import { dialogFocusTarget } from './dialogFocus';

// The three places a dialog can put the focus as it opens (`initialFocus`), and the fallback each
// takes when its element is missing: always the panel, never nothing.

afterEach(() => {
    document.body.innerHTML = '';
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
});
