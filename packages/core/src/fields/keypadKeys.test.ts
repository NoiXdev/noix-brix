import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { KeypadKey } from './keypadKeys';
import { claimHardwareKeys, keypadKeyOf } from './keypadKeys';

// The module's promises, from its docblocks: what a numeric keypad takes from a key pressed
// anywhere on the page, read from real `KeyboardEvent`s dispatched on real elements, and the
// claim that makes the pad mounted last the one that takes them. Each exclusion is tested with
// every other condition met, so a case fails for its own rule only.

let releases: (() => void)[] = [];

/** A pad in the document with two of its own keys, claimed unless `claim` is false. */
function makePad(claim = true, parent: Element = document.body): HTMLElement {
    const pad = document.createElement('div');
    pad.setAttribute('data-slot', 'numeric-keypad');
    for (const key of ['5', 'submit']) {
        const button = document.createElement('button');
        button.setAttribute('data-slot', 'numeric-keypad-key');
        button.setAttribute('data-key', key);
        pad.append(button);
    }
    parent.append(pad);
    if (claim) releases.push(claimHardwareKeys(pad));
    return pad;
}

/** What `keypadKeyOf` says of a keydown dispatched on `target`, read in a window listener. */
function press(
    pad: Element,
    init: KeyboardEventInit,
    target: EventTarget = document.body,
    before?: (event: KeyboardEvent) => void,
): KeypadKey | null {
    let seen: KeypadKey | null | undefined;
    const prevent = (event: Event) => before?.(event as KeyboardEvent);
    const read = (event: Event) => {
        seen = keypadKeyOf(event as KeyboardEvent, pad);
    };
    window.addEventListener('keydown', prevent, true);
    window.addEventListener('keydown', read);
    target.dispatchEvent(
        // Composed, as a real key is, so a key pressed in a shadow root reaches the window.
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, composed: true, ...init }),
    );
    window.removeEventListener('keydown', prevent, true);
    window.removeEventListener('keydown', read);
    if (seen === undefined) throw new Error('the listener did not run');
    return seen;
}

function key(pad: Element, name: string): HTMLElement {
    return pad.querySelector(`[data-key="${name}"]`) as HTMLElement;
}

beforeEach(() => {
    releases = [];
});

afterEach(() => {
    for (const release of releases) release();
    document.body.replaceChildren();
});

describe('keypadKeyOf', () => {
    it.each(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])(
        'takes the digit %s from the top row',
        (digit) => {
            const pad = makePad();
            expect(press(pad, { key: digit, code: `Digit${digit}` })).toEqual({
                kind: 'digit',
                digit,
            });
        },
    );

    it('takes a digit from the number pad by its key, with Num Lock on', () => {
        const pad = makePad();
        expect(press(pad, { key: '5', code: 'Numpad5' })).toEqual({ kind: 'digit', digit: '5' });
    });

    it('leaves the number pad alone with Num Lock off, which sends End and the arrows', () => {
        const pad = makePad();
        expect(press(pad, { key: 'End', code: 'Numpad1' })).toBeNull();
        expect(press(pad, { key: 'ArrowDown', code: 'Numpad2' })).toBeNull();
    });

    it('takes Backspace, Delete and Enter pressed on the page', () => {
        const pad = makePad();
        expect(press(pad, { key: 'Backspace' })).toEqual({ kind: 'backspace' });
        expect(press(pad, { key: 'Delete' })).toEqual({ kind: 'clear' });
        expect(press(pad, { key: 'Enter' })).toEqual({ kind: 'submit' });
    });

    it('leaves every other key alone', () => {
        const pad = makePad();
        for (const name of ['End', 'ArrowDown', 'a', 'F5', 'Escape', 'Tab', ' ']) {
            expect(press(pad, { key: name }), name).toBeNull();
        }
    });

    it('leaves Shift with 5 alone, which types a percent sign', () => {
        const pad = makePad();
        expect(press(pad, { key: '%', code: 'Digit5', shiftKey: true })).toBeNull();
    });

    it('takes a digit whose target is one of the pad’s own keys', () => {
        const pad = makePad();
        expect(press(pad, { key: '7' }, key(pad, '5'))).toEqual({ kind: 'digit', digit: '7' });
        expect(press(pad, { key: 'Backspace' }, key(pad, '5'))).toEqual({ kind: 'backspace' });
    });

    // Rule 1.
    it('leaves a key alone for a pad that is not claimed', () => {
        const pad = makePad(false);
        expect(press(pad, { key: '1' })).toBeNull();
    });

    // Rule 2.
    it('leaves a key alone whose default another listener prevented', () => {
        const pad = makePad();
        expect(
            press(pad, { key: '1' }, document.body, (event) => event.preventDefault()),
        ).toBeNull();
    });

    // Rule 3.
    it.each(['ctrlKey', 'metaKey', 'altKey'] as const)('leaves a key alone with %s held', (mod) => {
        const pad = makePad();
        expect(press(pad, { key: '1', [mod]: true })).toBeNull();
        expect(press(pad, { key: 'Enter', [mod]: true })).toBeNull();
    });

    // Rule 4.
    it('leaves a key alone while an input method composes', () => {
        const pad = makePad();
        expect(press(pad, { key: '1', isComposing: true })).toBeNull();
    });

    // Rule 5, outside the pad.
    it.each([
        ['an input', () => document.createElement('input')],
        ['a textarea', () => document.createElement('textarea')],
        ['a select', () => document.createElement('select')],
        ['a button', () => document.createElement('button')],
        [
            'a link',
            () => {
                const a = document.createElement('a');
                a.href = '#bench';
                return a;
            },
        ],
        [
            'an editable element',
            () => {
                const div = document.createElement('div');
                div.setAttribute('contenteditable', 'true');
                return div;
            },
        ],
    ])('leaves a key alone whose target is %s elsewhere', (_name, make) => {
        const pad = makePad();
        const control = make();
        document.body.append(control);
        expect(press(pad, { key: '1' }, control)).toBeNull();
        expect(press(pad, { key: 'Enter' }, control)).toBeNull();
    });

    it('leaves a key alone whose target is inside an editable element elsewhere', () => {
        const pad = makePad();
        const editor = document.createElement('div');
        editor.setAttribute('contenteditable', '');
        const line = document.createElement('p');
        editor.append(line);
        document.body.append(editor);
        expect(press(pad, { key: '1' }, line)).toBeNull();
    });

    it('takes a key whose target is a link without an address, or a switched-off editable', () => {
        const pad = makePad();
        const a = document.createElement('a');
        const off = document.createElement('div');
        off.setAttribute('contenteditable', 'false');
        document.body.append(a, off);
        expect(press(pad, { key: '1' }, a)).toEqual({ kind: 'digit', digit: '1' });
        expect(press(pad, { key: '1' }, off)).toEqual({ kind: 'digit', digit: '1' });
    });

    // Rule 5, inside the pad: the caller's control in the action cell.
    it("leaves a key alone whose target is the caller's control in the action cell", () => {
        const pad = makePad();
        const cell = document.createElement('div');
        cell.setAttribute('data-slot', 'numeric-keypad-action');
        const start = document.createElement('button');
        cell.append(start);
        pad.append(cell);
        expect(press(pad, { key: '1' }, start)).toBeNull();
        expect(press(pad, { key: 'Enter' }, start)).toBeNull();
    });

    // Rule 6.
    it('leaves Enter and Space on one of the pad’s own keys to the key', () => {
        const pad = makePad();
        expect(press(pad, { key: 'Enter' }, key(pad, '5'))).toBeNull();
        expect(press(pad, { key: ' ' }, key(pad, 'submit'))).toBeNull();
    });

    // Rule 7.
    it('leaves a key alone for a pad inside an aria-hidden subtree', () => {
        const hidden = document.createElement('div');
        hidden.setAttribute('aria-hidden', 'true');
        document.body.append(hidden);
        const pad = makePad(true, hidden);
        expect(press(pad, { key: '1' })).toBeNull();
    });

    it('leaves a key alone for a pad with an inert ancestor', () => {
        const inert = document.createElement('div');
        inert.setAttribute('inert', '');
        document.body.append(inert);
        const pad = makePad(true, inert);
        expect(press(pad, { key: '1' })).toBeNull();
    });

    it('leaves a key alone for a pad outside an open modal, and takes it for one inside', () => {
        const modal = document.createElement('div');
        modal.setAttribute('aria-modal', 'true');
        document.body.append(modal);
        const outside = makePad();
        expect(press(outside, { key: '1' })).toBeNull();
        const inside = makePad(true, modal);
        expect(press(inside, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
    });

    // Rule 8.
    it('leaves a held Enter alone, and takes a held digit', () => {
        const pad = makePad();
        expect(press(pad, { key: 'Enter', repeat: true })).toBeNull();
        expect(press(pad, { key: '1', repeat: true })).toEqual({ kind: 'digit', digit: '1' });
    });
});

// The fix wave's rules: a focused widget that is no native control, a pad nobody can see, and
// shadow roots. Each case fails against the rule list before the wave.
describe('keypadKeyOf, beyond native controls', () => {
    /** An element focused elsewhere on the page, with the given attributes. */
    function widget(tag: string, attributes: Record<string, string>): HTMLElement {
        const element = document.createElement(tag);
        for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
        document.body.append(element);
        return element;
    }

    it('leaves Enter, Backspace, Delete and a digit on a focused tree row alone', () => {
        const pad = makePad();
        const row = widget('div', { role: 'treeitem', tabindex: '0' });
        for (const name of ['Enter', 'Backspace', 'Delete', '4']) {
            expect(press(pad, { key: name }, row)).toBeNull();
        }
    });

    it.each(['row', 'gridcell', 'option', 'menuitem', 'listbox', 'grid', 'tree', 'tab', 'switch'])(
        'leaves a key alone whose target has the role %s',
        (role) => {
            const pad = makePad();
            expect(
                press(pad, { key: 'Enter' }, widget('div', { role, tabindex: '-1' })),
            ).toBeNull();
        },
    );

    it('leaves a key alone whose target is in the tab order by its tabindex', () => {
        const pad = makePad();
        expect(press(pad, { key: 'Backspace' }, widget('div', { tabindex: '0' }))).toBeNull();
    });

    it('leaves a key alone whose target is a disclosure summary', () => {
        const pad = makePad();
        const details = widget('details', {});
        const summary = document.createElement('summary');
        details.append(summary);
        expect(press(pad, { key: 'Enter' }, summary)).toBeNull();
    });

    it('takes a key whose target is a heading focused with tabindex -1', () => {
        const pad = makePad();
        expect(press(pad, { key: '7' }, widget('h2', { tabindex: '-1' }))).toEqual({
            kind: 'digit',
            digit: '7',
        });
    });

    it('takes a key whose target is a focusable element that holds the pad', () => {
        const panel = widget('div', { role: 'tabpanel', tabindex: '0' });
        const pad = makePad(true, panel);
        expect(press(pad, { key: '7' }, panel)).toEqual({ kind: 'digit', digit: '7' });
    });

    it('leaves a key alone for a pad with the hidden attribute, or inside one', () => {
        const pad = makePad();
        pad.hidden = true;
        expect(press(pad, { key: '1' })).toBeNull();
        const shut = widget('div', { hidden: '' });
        const inner = makePad(true, shut);
        expect(press(inner, { key: '1' })).toBeNull();
    });

    it('leaves a key alone for a pad drawn with display none', () => {
        const pad = makePad();
        pad.style.display = 'none';
        expect(press(pad, { key: '1' })).toBeNull();
    });

    it('leaves a key alone for a pad that is no longer in the document', () => {
        const pad = makePad();
        pad.remove();
        expect(press(pad, { key: '1' })).toBeNull();
    });

    it('asks checkVisibility where the document has it', () => {
        const pad = makePad();
        const seen = pad as HTMLElement & { checkVisibility?: () => boolean };
        seen.checkVisibility = () => false;
        expect(press(pad, { key: '1' })).toBeNull();
        seen.checkVisibility = () => true;
        expect(press(pad, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
    });

    it('leaves a digit alone that was typed in a field inside a shadow root', () => {
        const pad = makePad();
        const host = widget('div', {});
        const field = document.createElement('input');
        host.attachShadow({ mode: 'open' }).append(field);
        expect(press(pad, { key: '4' }, field)).toBeNull();
    });

    it('takes a digit pressed on the page for a pad inside a shadow root', () => {
        const host = widget('div', {});
        const pad = makePad(true, host.attachShadow({ mode: 'open' }) as unknown as Element);
        expect(press(pad, { key: '4' })).toEqual({ kind: 'digit', digit: '4' });
    });

    it('leaves Enter alone on a pad key inside a shadow root', () => {
        const host = widget('div', {});
        const pad = makePad(true, host.attachShadow({ mode: 'open' }) as unknown as Element);
        expect(press(pad, { key: 'Enter' }, key(pad, '5'))).toBeNull();
    });

    it('leaves a key alone for a pad in a shadow root whose host is hidden from the document', () => {
        const hidden = widget('div', { 'aria-hidden': 'true' });
        const host = document.createElement('div');
        hidden.append(host);
        const pad = makePad(true, host.attachShadow({ mode: 'open' }) as unknown as Element);
        expect(press(pad, { key: '1' })).toBeNull();
    });

    it('leaves a key alone for a pad in a shadow root while a modal in the document is open', () => {
        widget('div', { 'aria-modal': 'true' });
        const host = widget('div', {});
        const pad = makePad(true, host.attachShadow({ mode: 'open' }) as unknown as Element);
        expect(press(pad, { key: '1' })).toBeNull();
    });

    it('leaves a key alone while a modal inside the pad’s shadow root is open, and takes it inside', () => {
        const host = widget('div', {});
        const shadow = host.attachShadow({ mode: 'open' });
        const outside = makePad(true, shadow as unknown as Element);
        const modal = document.createElement('div');
        modal.setAttribute('aria-modal', 'true');
        shadow.append(modal);
        expect(press(outside, { key: '1' })).toBeNull();
        const inside = makePad(true, modal);
        expect(press(inside, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
    });
});

describe('claimHardwareKeys', () => {
    it('gives the keys to the pad claimed last', () => {
        const first = makePad();
        const second = makePad();
        expect(press(first, { key: '1' })).toBeNull();
        expect(press(second, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
    });

    it('gives them back to the earlier pad when the later one is released', () => {
        const first = makePad();
        const second = makePad(false);
        const release = claimHardwareKeys(second);
        release();
        expect(press(first, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
        expect(press(second, { key: '1' })).toBeNull();
    });

    it('is harmless to release twice, and releases the earlier pad wherever it is', () => {
        const first = makePad(false);
        const second = makePad();
        const release = claimHardwareKeys(first);
        // `first` is on top now; releasing it twice must not take `second`'s claim with it.
        release();
        release();
        expect(press(second, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
    });

    it('passes over a later pad nobody can see, and gives the keys back to it once it is seen', () => {
        const first = makePad();
        const second = makePad();
        second.hidden = true;
        expect(press(first, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
        expect(press(second, { key: '1' })).toBeNull();
        second.hidden = false;
        expect(press(first, { key: '1' })).toBeNull();
        expect(press(second, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
    });

    it('keeps a pad claimed twice until both claims are released', () => {
        const pad = makePad(false);
        const one = claimHardwareKeys(pad);
        const two = claimHardwareKeys(pad);
        one();
        expect(press(pad, { key: '1' })).toEqual({ kind: 'digit', digit: '1' });
        two();
        expect(press(pad, { key: '1' })).toBeNull();
    });
});
