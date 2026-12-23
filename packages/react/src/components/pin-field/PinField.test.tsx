import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../../index';
import { UiLabelsProvider } from '../../labels';
import { FormField } from '../form-field';
import { PinField } from './PinField';
import type { PinFieldProps } from './PinField';

afterEach(cleanup);

interface Heard {
    updates: string[];
    completes: string[];
}

interface Controls {
    /** The model arriving from outside, as a parent's own state would change it. */
    set: (value: string | null) => void;
}

/**
 * The parent the Vue suite wires by hand: the value goes back into the field on every update,
 * and the two callbacks are recorded. `controls.set` changes the value from outside.
 */
function mountPin(props: Partial<PinFieldProps> = {}) {
    const heard: Heard = { updates: [], completes: [] };
    const controls: Controls = { set: () => undefined };
    function Parent(inner: Partial<PinFieldProps>) {
        const [value, setValue] = useState<string | null>(
            inner.value === undefined ? '' : inner.value,
        );
        useEffect(() => {
            controls.set = setValue;
        }, []);
        return (
            <PinField
                {...inner}
                value={value}
                onValueChange={(next) => {
                    heard.updates.push(next);
                    setValue(next);
                }}
                onComplete={(next) => heard.completes.push(next)}
            />
        );
    }
    const view = render(<Parent {...props} />);
    const rerender = (next: Partial<PinFieldProps>) => view.rerender(<Parent {...next} />);
    return { ...view, heard, controls, rerender, root: view.container };
}

const boxes = (root: HTMLElement): HTMLInputElement[] =>
    [...root.querySelectorAll('input')] as HTMLInputElement[];
const values = (root: HTMLElement): string[] => boxes(root).map((box) => box.value);
const active = (root: HTMLElement): number =>
    boxes(root).findIndex((box) => box === document.activeElement);

const type = (root: HTMLElement, index: number, text: string): void => {
    fireEvent.input(boxes(root)[index]!, { target: { value: text } });
};
const paste = (root: HTMLElement, index: number, text: string): boolean =>
    fireEvent.paste(boxes(root)[index]!, { clipboardData: { getData: () => text } });
const key = (root: HTMLElement, index: number, name: string): boolean =>
    fireEvent.keyDown(boxes(root)[index]!, { key: name });

describe('PinField', () => {
    describe('the boxes you type into', () => {
        it('shows one box per digit and moves on as each is typed', () => {
            const { root, heard } = mountPin();
            expect(boxes(root)).toHaveLength(6);

            type(root, 0, '4');
            expect(heard.updates).toEqual(['4']);
            expect(active(root)).toBe(1);

            type(root, 1, '2');
            expect(heard.updates).toEqual(['4', '42']);
            expect(values(root).join('')).toBe('42');
            expect(active(root)).toBe(2);
        });

        it('sizes itself to `length`', () => {
            const { root, rerender } = mountPin({ length: 4 });
            expect(boxes(root)).toHaveLength(4);
            rerender({ length: 8 });
            expect(boxes(root)).toHaveLength(8);
        });

        it('stays on the last box when the last digit is typed', () => {
            const { root } = mountPin({ length: 3, value: '12' });
            type(root, 2, '3');
            expect(active(root)).toBe(2);
        });

        it('walks back a box on backspace from an empty one', () => {
            const { root, heard } = mountPin({ value: '12' });
            boxes(root)[2]!.focus();
            key(root, 2, 'Backspace');
            expect(active(root)).toBe(1);
            // It only walks: the digit in the box it arrives at is the next backspace's to take.
            expect(heard.updates).toEqual([]);
            expect(values(root).join('')).toBe('12');
        });

        it('keeps the browser from also deleting in the box it walks back to', () => {
            const { root } = mountPin({ value: '12' });
            // `fireEvent` answers false when the event was cancelled.
            expect(key(root, 2, 'Backspace')).toBe(false);
            // A filled box is left to the browser, whose deletion the input event then reports.
            expect(key(root, 1, 'Backspace')).toBe(true);
        });

        it('takes the digit out of a box on backspace in a filled one', () => {
            const { root, heard } = mountPin({ value: '123' });
            type(root, 1, '');
            expect(heard.updates).toEqual(['13']);
            expect(values(root).join('')).toBe('13');
        });

        it('replaces the digit of a filled box', () => {
            const { root, heard } = mountPin({ value: '123' });
            type(root, 1, '9');
            expect(heard.updates).toEqual(['193']);
        });

        it('spreads a pasted code across the boxes and stops at the last', () => {
            const { root, heard } = mountPin({ length: 6 });
            paste(root, 0, '123456789');
            expect(heard.updates).toEqual(['123456']);
            expect(values(root)).toEqual(['1', '2', '3', '4', '5', '6']);
            expect(active(root)).toBe(5);
        });

        it('spreads a short paste from the box it lands in and focuses the next empty one', () => {
            const { root, heard } = mountPin({ value: '12' });
            paste(root, 2, '345');
            expect(heard.updates).toEqual(['12345']);
            expect(active(root)).toBe(5);
        });

        it('keeps the digits after a paste in the middle of a whole code', () => {
            const { root, heard } = mountPin({ value: '123456' });
            paste(root, 1, '99');
            expect(heard.updates).toEqual(['199456']);
            expect(active(root)).toBe(3);
        });

        it('lands a paste beyond the first empty box in the first empty box', () => {
            const { root, heard } = mountPin({ value: '1' });
            paste(root, 4, '99');
            expect(heard.updates).toEqual(['199']);
            expect(active(root)).toBe(3);
        });

        it('does nothing for a paste with no digit in it, even over a value it would tidy', () => {
            const { root, heard } = mountPin({ value: '12ab' });
            paste(root, 2, 'xyz');
            expect(heard.updates).toEqual([]);
        });

        // The Vue suite is silent here; the code decides: every paste is taken over by the
        // field, digits or not, so the browser never writes the clipboard into a box.
        it('cancels every paste, whether or not it holds a digit', () => {
            const { root } = mountPin();
            expect(paste(root, 0, 'xyz')).toBe(false);
            expect(paste(root, 0, '123')).toBe(false);
        });

        it('selects a box’s digit as it takes the focus, so the next digit replaces it', () => {
            const { root } = mountPin({ value: '123' });
            const box = boxes(root)[1]!;
            box.focus();
            expect([box.selectionStart, box.selectionEnd]).toEqual([0, 1]);
        });

        it('takes only the digits of what is pasted', () => {
            const { root, heard } = mountPin();
            paste(root, 0, '12 34-56');
            expect(heard.updates).toEqual(['123456']);
        });

        it('treats several characters arriving in one box as a paste', () => {
            const { root, heard } = mountPin({ value: '987654' });
            type(root, 1, '12');
            // From the box it landed in, over the digits that were there, six boxes and no more.
            expect(heard.updates).toEqual(['912654']);
        });

        it('ignores anything that is not a digit', () => {
            const { root, heard } = mountPin({ value: '12' });
            type(root, 2, 'a');
            type(root, 2, '-');
            paste(root, 2, 'abc');
            expect(heard.updates).toEqual([]);
            // The letter is not left standing in the box, either.
            expect(boxes(root)[2]!.value).toBe('');
        });

        it('does not take a letter typed over a filled box for a deletion', () => {
            const { root, heard } = mountPin({ value: '123' });
            type(root, 1, 'x');
            expect(heard.updates).toEqual([]);
            expect(boxes(root)[1]!.value).toBe('2');
        });

        it('lands a digit typed beyond the first empty box in the first empty box', () => {
            const { root, heard } = mountPin({ value: '1' });
            type(root, 4, '9');
            expect(heard.updates).toEqual(['19']);
            expect(values(root).join('')).toBe('19');
            expect(active(root)).toBe(2);
        });

        it('moves between boxes with the arrow keys', () => {
            const { root, heard } = mountPin({ value: '123' });
            boxes(root)[1]!.focus();
            key(root, 1, 'ArrowRight');
            expect(active(root)).toBe(2);
            key(root, 2, 'ArrowLeft');
            key(root, 1, 'ArrowLeft');
            expect(active(root)).toBe(0);
            key(root, 0, 'ArrowLeft');
            expect(active(root)).toBe(0);
            expect(heard.updates).toEqual([]);
        });

        // The Vue suite is silent here; the code decides: Right stops at the last box too.
        it('does not step past the last box with ArrowRight', () => {
            const { root } = mountPin({ length: 3, value: '123' });
            boxes(root)[2]!.focus();
            expect(key(root, 2, 'ArrowRight')).toBe(true);
            expect(active(root)).toBe(2);
        });

        it('holds one tab stop, on the first empty box, so Tab leaves the field', () => {
            const { root, controls } = mountPin({ value: '12' });
            expect(boxes(root).map((box) => box.tabIndex)).toEqual([-1, -1, 0, -1, -1, -1]);
            act(() => controls.set('123456'));
            expect(boxes(root).map((box) => box.tabIndex)).toEqual([-1, -1, -1, -1, -1, 0]);
        });

        it('masks by default and shows the digits when asked not to', () => {
            const { root, rerender } = mountPin({ value: '12' });
            expect(boxes(root).every((box) => box.getAttribute('type') === 'password')).toBe(true);
            rerender({ value: '12', masked: false });
            expect(boxes(root).every((box) => box.getAttribute('type') === 'text')).toBe(true);
            expect(boxes(root).every((box) => box.getAttribute('inputmode') === 'numeric')).toBe(
                true,
            );
        });

        // The Vue suite is silent here; the template decides: one digit a box, no autofill.
        it('limits a box to one character and keeps the platform’s code suggestion away', () => {
            const { root } = mountPin();
            for (const box of boxes(root)) {
                expect(box.getAttribute('maxlength')).toBe('1');
                expect(box.getAttribute('autocomplete')).toBe('off');
            }
        });

        it('focuses the first empty box on mount when asked to', () => {
            const { root } = mountPin({ autofocus: true, value: '12' });
            expect(active(root)).toBe(2);
        });

        it('takes no focus on mount unless asked to', () => {
            const { root } = mountPin();
            expect(boxes(root)).toHaveLength(6);
            expect(active(root)).toBe(-1);
        });

        // The Vue suite is silent here; the code decides: autofocus is for the interactive boxes.
        it('takes no focus on mount when it is not interactive', () => {
            const { root } = mountPin({ autofocus: true, interactive: false, value: '12' });
            expect(active(root)).toBe(-1);
            expect(root.contains(document.activeElement)).toBe(false);
        });

        // The Vue suite is silent here; the code decides: a refused digit still moves focus on,
        // because focus follows the typing, not the model.
        it('moves on when the digit typed is the one the box already holds', () => {
            const { root, heard } = mountPin({ length: 3, value: '123' });
            boxes(root)[0]!.focus();
            type(root, 0, '1');
            expect(heard.updates).toEqual([]);
            expect(active(root)).toBe(1);
        });
    });

    describe('state', () => {
        it('shows the parent value when the parent ignores the change, and still moves on', () => {
            const onValueChange = vi.fn();
            const onComplete = vi.fn();
            const { container } = render(
                <PinField
                    length={3}
                    value="12"
                    onValueChange={onValueChange}
                    onComplete={onComplete}
                />,
            );
            type(container, 2, '3');
            expect(onValueChange.mock.calls).toEqual([['123']]);
            expect(values(container)).toEqual(['1', '2', '']);
            // Matched to Vue, which emits `complete` for what the person did whatever the parent
            // then does with the value.
            expect(onComplete.mock.calls).toEqual([['123']]);
            expect(active(container)).toBe(2);
        });

        it('keeps its own digits when uncontrolled', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <PinField defaultValue="12" onValueChange={onValueChange} />,
            );
            expect(values(container).join('')).toBe('12');
            type(container, 2, '3');
            expect(onValueChange.mock.calls).toEqual([['123']]);
            expect(values(container).join('')).toBe('123');
        });

        it('starts empty with neither a value nor a default', () => {
            const { container } = render(<PinField />);
            expect(values(container)).toEqual(['', '', '', '', '', '']);
            type(container, 0, '7');
            expect(values(container).join('')).toBe('7');
        });

        it('lets a consumer className win over the base classes of the outer element', () => {
            const { container } = render(<PinField className="gap-4 mt-4" />);
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.classList).toContain('gap-4');
            expect(outer.classList).toContain('mt-4');
            expect(outer.classList).not.toContain('gap-1.5');
        });
    });

    describe('complete', () => {
        it('fires once, and only for what a person typed', () => {
            const { root, heard, controls } = mountPin({ length: 4 });

            // The model arriving from outside as a whole code is not a person completing one.
            act(() => controls.set('1234'));
            expect(heard.completes).toEqual([]);

            // The same code typed is.
            act(() => controls.set(''));
            for (const [index, digit] of ['1', '2', '3', '4'].entries()) {
                type(root, index, digit);
            }
            expect(heard.completes).toEqual(['1234']);
            expect(heard.updates).toEqual(['1', '12', '123', '1234']);
        });

        // The Vue suite is silent here; the code decides: nothing fires on mount, whole or not.
        it('does not fire on mount for a value that is already whole', () => {
            const { heard } = mountPin({ length: 4, value: '1234' });
            expect(heard.completes).toEqual([]);
            expect(heard.updates).toEqual([]);
        });

        it('does not fire while the code is short', () => {
            const { root, heard } = mountPin({ length: 4 });
            type(root, 0, '1');
            type(root, 1, '2');
            type(root, 2, '3');
            expect(heard.completes).toEqual([]);
        });

        it('fires for a paste that fills every box', () => {
            const { root, heard } = mountPin({ length: 4 });
            paste(root, 0, '9876');
            expect(heard.completes).toEqual(['9876']);
        });

        it('fires again for a changed digit of a code that was already whole', () => {
            const { root, heard } = mountPin({ length: 3, value: '123' });
            type(root, 2, '4');
            expect(heard.completes).toEqual(['124']);
        });

        // The Vue suite is silent here; the code decides: an edit back to a whole code fires
        // again, each time it is whole.
        it('fires again after a digit is taken out and put back', () => {
            const { root, heard } = mountPin({ length: 3, value: '123' });
            type(root, 2, '');
            expect(heard.completes).toEqual([]);
            type(root, 2, '3');
            expect(heard.completes).toEqual(['123']);
        });

        it('fires nothing when a typed digit leaves the model as it was', () => {
            const { root, heard } = mountPin({ length: 3, value: '123' });
            type(root, 2, '3');
            expect(heard.updates).toEqual([]);
            expect(heard.completes).toEqual([]);
        });
    });

    describe('the boxes that only reflect', () => {
        const pinBoxes = (root: HTMLElement): HTMLElement[] => [
            ...root.querySelectorAll<HTMLElement>('[data-pin-box]'),
        ];
        const shown = (root: HTMLElement): (string | null)[] =>
            pinBoxes(root).map((box) => box.textContent);

        it('draws one box per digit, filled to the value, and takes no input', () => {
            const { root } = mountPin({ interactive: false, value: '123', length: 5 });
            expect(boxes(root)).toHaveLength(0);
            expect(pinBoxes(root)).toHaveLength(5);
            expect(shown(root)).toEqual(['•', '•', '•', '', '']);
        });

        it('shows the digits when it is not masked', () => {
            const { root } = mountPin({
                interactive: false,
                masked: false,
                value: '123',
                length: 4,
            });
            expect(shown(root)).toEqual(['1', '2', '3', '']);
        });

        it('follows the value it is given', () => {
            const { root, controls } = mountPin({ interactive: false, value: '1', length: 3 });
            act(() => controls.set('12'));
            expect(shown(root)).toEqual(['•', '•', '']);
        });

        it('draws the readout in the foreground ink, which a muted ground can carry as text', () => {
            const { root } = mountPin({ interactive: false, value: '1', length: 2 });
            const box = pinBoxes(root)[0]!;
            expect(box.classList).toContain('bg-muted');
            expect(box.classList).toContain('text-foreground');
            expect(box.classList).not.toContain('text-muted-foreground');
        });

        it('fires nothing at all when it is not interactive', () => {
            const { root, heard, controls } = mountPin({ interactive: false, length: 3 });
            expect(pinBoxes(root)).toHaveLength(3);
            act(() => controls.set('123'));
            act(() => controls.set(''));
            const outer = root.firstElementChild as HTMLElement;
            const targets = [outer, ...pinBoxes(root)];
            for (const target of targets) {
                fireEvent.click(target);
                fireEvent.keyDown(target, { key: 'Backspace' });
                fireEvent.keyDown(target, { key: '1' });
                fireEvent.paste(target, { clipboardData: { getData: () => '123' } });
                fireEvent.input(target);
                fireEvent.focus(target);
            }
            expect(heard.updates).toEqual([]);
            expect(heard.completes).toEqual([]);
        });

        it('does not take a tab stop, and hides its boxes from a screen reader', () => {
            const { root } = mountPin({ interactive: false, value: '12' });
            expect(pinBoxes(root)).toHaveLength(6);
            for (const box of pinBoxes(root)) {
                expect(box.getAttribute('tabindex')).toBeNull();
                expect(box.getAttribute('aria-hidden')).toBe('true');
            }
        });

        it('says how many digits there are instead of reading out bullets', () => {
            const { root } = mountPin({ interactive: false, value: '123', length: 6 });
            expect(root.querySelector('[role="group"]')!.textContent).toContain(
                'Digits entered: 3 of 6',
            );
        });

        it('says the digits themselves when it is not masked', () => {
            const { root } = mountPin({
                interactive: false,
                masked: false,
                value: '123',
                length: 6,
            });
            expect(root.querySelector('[data-pin-readout]')!.textContent).toBe('123');
        });

        // The Vue suite is silent here; the template decides: the fade is on the boxes only.
        it('fades its boxes to half while disabled', () => {
            const { root } = mountPin({ interactive: false, disabled: true, value: '12' });
            for (const box of pinBoxes(root)) {
                expect(box.classList).toContain('opacity-50');
            }
        });
    });

    describe('while disabled', () => {
        it('takes no input while disabled', () => {
            const { root, heard } = mountPin({ disabled: true, value: '12' });
            expect(boxes(root).every((box) => box.disabled)).toBe(true);

            // A disabled control gets no events from a person; one dispatched by hand does reach
            // the handlers, and they must refuse it too.
            fireEvent.input(boxes(root)[0]!, { target: { value: '9' } });
            paste(root, 0, '987654');
            expect(heard.updates).toEqual([]);
            expect(heard.completes).toEqual([]);
        });

        it('does not tidy a stored value on a keystroke while disabled', () => {
            // `abc` draws as nothing, so Backspace in box 0 WOULD emit `''` were the field enabled:
            // the guard is the only thing between the keystroke and the event.
            const { root, heard } = mountPin({ disabled: true, value: 'abc' });
            const notCancelled = key(root, 0, 'Backspace');
            expect(heard.updates).toEqual([]);
            expect(notCancelled).toBe(true);
        });

        it('would have tidied that stored value had it been enabled', () => {
            // The premise of the test above: the same keystroke does emit when not disabled.
            const { root, heard } = mountPin({ value: 'abc' });
            key(root, 0, 'Backspace');
            expect(heard.updates).toEqual(['']);
        });

        it('dims its boxes while disabled', () => {
            const { root } = mountPin({ disabled: true });
            expect(boxes(root)[0]!.classList).toContain('disabled:opacity-50');
        });

        it('does not take the focus on mount', () => {
            const { root } = mountPin({ disabled: true, autofocus: true });
            expect(boxes(root)).toHaveLength(6);
            expect(active(root)).toBe(-1);
        });
    });

    describe('a value it would not itself have produced', () => {
        it('shows only as many digits as it has boxes, and says nothing until someone edits', () => {
            const { root, heard } = mountPin({ length: 4, value: '123456' });
            expect(values(root)).toEqual(['1', '2', '3', '4']);
            expect(heard.updates).toEqual([]);
        });

        it('lets a person take a too-long value down, digit by digit, to nothing', () => {
            const { root, heard } = mountPin({ length: 3, value: '12345' });
            type(root, 2, '');
            expect(heard.updates).toEqual(['12']);
            type(root, 1, '');
            type(root, 0, '');
            expect(heard.updates).toEqual(['12', '1', '']);
        });

        it('lets a person confirm the shown digits and so drop the ones that are not drawn', () => {
            const { root, heard } = mountPin({ length: 3, value: '12345' });
            type(root, 2, '3');
            expect(heard.updates).toEqual(['123']);
        });

        it('lets a person replace a too-long value with a pasted one', () => {
            const { root, heard } = mountPin({ length: 3, value: '12345' });
            paste(root, 0, '987');
            expect(heard.updates).toEqual(['987']);
        });

        it('continues a too-short value from where it stops', () => {
            const { root, heard } = mountPin({ length: 4, value: '12' });
            expect(values(root)).toEqual(['1', '2', '', '']);
            type(root, 2, '3');
            type(root, 3, '4');
            expect(heard.updates).toEqual(['123', '1234']);
            expect(heard.completes).toEqual(['1234']);
        });

        it('draws the digits of a value with non-digits in it, and leaves the value alone', () => {
            const { root, heard } = mountPin({ length: 6, value: '12ab34' });
            expect(values(root)).toEqual(['1', '2', '3', '4', '', '']);
            expect(heard.updates).toEqual([]);
        });

        it('lets a person correct a value with non-digits in it by typing on', () => {
            const { root, heard } = mountPin({ length: 6, value: '12ab34' });
            type(root, 4, '5');
            expect(heard.updates).toEqual(['12345']);
        });

        it('lets a person clear a value that holds no digit at all', () => {
            const { root, heard } = mountPin({ value: 'abc' });
            expect(values(root)).toEqual(['', '', '', '', '', '']);
            boxes(root)[0]!.focus();
            key(root, 0, 'Backspace');
            expect(heard.updates).toEqual(['']);
        });

        it('lets a person clear it with the Delete key as well', () => {
            const { root, heard } = mountPin({ value: 'abc' });
            key(root, 0, 'Delete');
            expect(heard.updates).toEqual(['']);
        });

        it('lets a person tidy a value with non-digits in it by backspacing from the empty box', () => {
            const { root, heard } = mountPin({ value: '12ab' });
            key(root, 2, 'Backspace');
            expect(heard.updates).toEqual(['12']);
        });

        it('does not rewrite a value that is already whole when backspace only walks back', () => {
            const { root, heard } = mountPin({ value: '12' });
            key(root, 2, 'Backspace');
            expect(heard.updates).toEqual([]);
        });

        // The Vue suite is silent here; the code decides: Delete in an empty box tidies but does
        // not walk back, only Backspace does.
        it('does not walk back on Delete from an empty box', () => {
            const { root } = mountPin({ value: '12' });
            boxes(root)[2]!.focus();
            expect(key(root, 2, 'Delete')).toBe(true);
            expect(active(root)).toBe(2);
        });

        it('treats an empty model as an empty field', () => {
            const { root, heard } = mountPin({ value: '' });
            expect(values(root)).toEqual(['', '', '', '', '', '']);
            expect(heard.updates).toEqual([]);
        });

        it('treats a null model, as an API sends for a code not yet set, as an empty field', () => {
            const { root } = mountPin({ value: null });
            expect(values(root)).toEqual(['', '', '', '', '', '']);
        });

        it('shows a value that arrives after mount', () => {
            const { root, controls } = mountPin({ length: 4 });
            act(() => controls.set('9876'));
            expect(values(root)).toEqual(['9', '8', '7', '6']);
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel', () => {
            expect(barrel.PinField).toBe(PinField);
        });

        it('carries the form-field and label slots, and one input slot on every box', () => {
            const { root } = mountPin({ label: 'Access code' });
            const outer = root.firstElementChild as HTMLElement;
            expect(outer.getAttribute('data-slot')).toBe('form-field');
            expect(root.querySelector('label')!.getAttribute('data-slot')).toBe('label');
            expect(root.querySelectorAll('[data-slot="input"]')).toHaveLength(6);
            expect(boxes(root).every((box) => box.getAttribute('data-slot') === 'input')).toBe(
                true,
            );
        });

        it('carries the input slot on the boxes that only reflect, too', () => {
            const { root } = mountPin({ interactive: false, length: 4 });
            expect(root.querySelectorAll('[data-pin-box][data-slot="input"]')).toHaveLength(4);
        });

        it('puts class and style on the outer element and other attributes on the group', () => {
            const { container } = render(
                <PinField
                    className="mt-4"
                    style={{ width: '20rem' }}
                    data-testid="pin"
                    id="door"
                />,
            );
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.classList).toContain('mt-4');
            expect(outer.style.width).toBe('20rem');
            expect(outer.getAttribute('data-testid')).toBeNull();
            const group = container.querySelector('[role="group"]')!;
            expect(group.getAttribute('data-testid')).toBe('pin');
            expect(group.getAttribute('id')).toBe('door');
            expect(group.getAttribute('style')).toBeNull();
        });

        // Class strings are the control-state recipe and the readout box, copied from the Vue twin.
        it('draws the boxes with the recipe’s focus ring, disabled fade and resting edge', () => {
            const { root } = mountPin();
            const box = boxes(root)[0]!;
            for (const name of [
                'border-muted-foreground',
                'focus-visible:border-ring',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
                'disabled:opacity-50',
                'disabled:cursor-not-allowed',
            ]) {
                expect(box.classList).toContain(name);
            }
            expect(box.classList).not.toContain('border-input');
        });

        it('draws the readout box on the input edge, as the recipe records', () => {
            const { root } = mountPin({ interactive: false });
            expect(root.querySelector('[data-pin-box]')!.classList).toContain('border-input');
        });
    });

    describe('what it says', () => {
        const wrap = (element: ReactElement) => render(element).container;

        it('names the group after its label', () => {
            const { root } = mountPin({ label: 'Access code' });
            const group = root.querySelector('[role="group"]')!;
            const label = root.querySelector('label')!;
            expect(group.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'));
            expect(label.textContent).toBe('Access code');
            expect(group.getAttribute('aria-label')).toBeNull();
        });

        it('names the group from the contract where there is no label', () => {
            const { root } = mountPin();
            const group = root.querySelector('[role="group"]')!;
            expect(group.getAttribute('aria-label')).toBe('Security code');
            expect(group.getAttribute('aria-labelledby')).toBeNull();
        });

        it('names each box by its place, in the contract’s wording', () => {
            const { root } = mountPin({ length: 4 });
            expect(boxes(root).map((box) => box.getAttribute('aria-label'))).toEqual([
                'Digit 1 of 4',
                'Digit 2 of 4',
                'Digit 3 of 4',
                'Digit 4 of 4',
            ]);
        });

        it('lets `labels` replace the words member by member', () => {
            const { root } = mountPin({
                length: 2,
                labels: { pinFieldDigit: 'Slot {position}/{total}' },
            });
            expect(boxes(root).map((box) => box.getAttribute('aria-label'))).toEqual([
                'Slot 1/2',
                'Slot 2/2',
            ]);
            expect(root.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe(
                'Security code',
            );
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', () => {
            const { root } = mountPin({
                length: 2,
                labels: { pinFieldDigit: undefined, pinFieldGroup: undefined },
            });
            expect(boxes(root)[0]!.getAttribute('aria-label')).toBe('Digit 1 of 2');
            expect(root.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe(
                'Security code',
            );
        });

        it('takes its wording from a provider above it', () => {
            const container = wrap(
                <UiLabelsProvider
                    labels={{
                        pinFieldGroup: 'Passcode',
                        pinFieldDigit: 'Place {position} of {total}',
                    }}
                >
                    <PinField value="" length={2} />
                </UiLabelsProvider>,
            );
            expect(container.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe(
                'Passcode',
            );
            expect(container.querySelector('input')!.getAttribute('aria-label')).toBe(
                'Place 1 of 2',
            );
        });

        it('takes the readout’s wording from the contract and from `labels`', () => {
            const { root } = mountPin({
                interactive: false,
                value: '12',
                length: 4,
                labels: { pinFieldFilled: '{filled}/{total}' },
            });
            expect(root.querySelector('[data-pin-readout]')!.textContent).toBe('2/4');
        });
    });
});

describe('PinField, autocomplete and the single input', () => {
    const single = (root: HTMLElement) => root.querySelector('input')!;
    const drawn = (root: HTMLElement) =>
        [...root.querySelectorAll('[data-pin-box]')].map((box) => box.textContent ?? '');
    const fill = (root: HTMLElement, value: string) =>
        fireEvent.input(single(root), { target: { value } });
    const ringed = (root: HTMLElement) =>
        [...root.querySelectorAll('[data-pin-box]')].map((box) =>
            box.className.split(/\s+/).includes('peer-focus-visible:ring-2'),
        );

    it("keeps today's output without the new props", () => {
        const { root } = mountPin();
        expect(boxes(root)).toHaveLength(6);
        for (const box of boxes(root)) {
            expect(box.getAttribute('autocomplete')).toBe('off');
            expect(box.getAttribute('maxlength')).toBe('1');
        }
        expect(root.querySelector('[role="group"]')).not.toBeNull();
    });

    it('puts autocomplete on the first box', () => {
        const { root } = mountPin({ autoComplete: 'one-time-code' });
        expect(boxes(root).map((box) => box.getAttribute('autocomplete'))).toEqual([
            'one-time-code',
            'off',
            'off',
            'off',
            'off',
            'off',
        ]);
        expect(boxes(root)[0]!.hasAttribute('maxlength')).toBe(false);
        expect(boxes(root)[1]!.getAttribute('maxlength')).toBe('1');
        // Declared on the props and kept off the group.
        expect(root.querySelector('[role="group"]')!.hasAttribute('autocomplete')).toBe(false);
    });

    it('spreads a whole filled code from the first box', () => {
        const { root, heard } = mountPin({ autoComplete: 'one-time-code' });
        type(root, 0, '482193');
        expect(values(root)).toEqual(['4', '8', '2', '1', '9', '3']);
        expect(heard.updates).toEqual(['482193']);
        expect(heard.completes).toEqual(['482193']);
    });

    it('takes a whole code that arrives as input in single mode, and keeps maxlength with autocomplete off', () => {
        const { root, heard } = mountPin({
            variant: 'single',
            length: 6,
            autoComplete: 'one-time-code',
        });
        expect(boxes(root)[0]!.hasAttribute('maxlength')).toBe(false);
        type(root, 0, '123 456');
        expect(heard.updates.at(-1)).toBe('123456');
        const off = mountPin({ variant: 'single', length: 6 });
        expect(boxes(off.root)[0]!.getAttribute('maxlength')).toBe('6');
    });

    it('draws one input under the boxes in single mode', () => {
        const { root } = mountPin({
            variant: 'single',
            length: 4,
            autoComplete: 'current-password',
        });
        const inputs = boxes(root);
        expect(inputs).toHaveLength(1);
        const input = inputs[0]!;
        expect(input.hasAttribute('maxlength')).toBe(false);
        expect(input.getAttribute('inputmode')).toBe('numeric');
        expect(input.getAttribute('autocomplete')).toBe('current-password');
        expect(input.getAttribute('type')).toBe('password');
        expect(input.getAttribute('spellcheck')).toBe('false');
        const drawnBoxes = [...root.querySelectorAll('[data-pin-box]')];
        expect(drawnBoxes).toHaveLength(4);
        for (const box of drawnBoxes) {
            expect(box.getAttribute('aria-hidden')).toBe('true');
            expect(box.getAttribute('data-slot')).toBe('input');
        }
        expect(input.parentElement!.firstElementChild).toBe(input);
        expect(root.querySelector('[role="group"]')).toBeNull();
    });

    it('names the single input by its label', () => {
        const { root } = mountPin({ variant: 'single', label: 'Bench lock PIN' });
        expect(root.querySelector('label')!.getAttribute('for')).toBe(single(root).id);
        expect(single(root).hasAttribute('aria-label')).toBe(false);
    });

    it('names it pinFieldGroup without a label', () => {
        const { root } = mountPin({ variant: 'single' });
        expect(single(root).getAttribute('aria-label')).toBe('Security code');
    });

    it('lands attributes on the single input', () => {
        const { root } = mountPin({
            variant: 'single',
            label: 'Bench lock PIN',
            id: 'bench-lock',
            name: 'lock',
            'aria-describedby': 'lock-hint',
            ...({ 'data-test': 'x' } as Partial<PinFieldProps>),
        });
        const input = single(root);
        expect(input.id).toBe('bench-lock');
        expect(input.getAttribute('name')).toBe('lock');
        expect(input.getAttribute('aria-describedby')).toBe('lock-hint');
        expect(input.getAttribute('data-test')).toBe('x');
        expect(root.querySelector('label')!.getAttribute('for')).toBe('bench-lock');
    });

    it('draws the value in the boxes', () => {
        const masked = mountPin({ variant: 'single', length: 4, value: '48' });
        expect(drawn(masked.root)).toEqual(['•', '•', '', '']);
        cleanup();
        const plain = mountPin({ variant: 'single', length: 4, value: '48', masked: false });
        expect(drawn(plain.root)).toEqual(['4', '8', '', '']);
        expect(single(plain.root).getAttribute('type')).toBe('text');
    });

    it('completes from an autofill', () => {
        const { root, heard } = mountPin({ variant: 'single', length: 4 });
        fill(root, '4821');
        expect(heard.updates).toEqual(['4821']);
        expect(heard.completes).toEqual(['4821']);
    });

    it('takes the last digit on Backspace', () => {
        const { root, heard } = mountPin({ variant: 'single', length: 4, value: '482' });
        fill(root, '48');
        expect(heard.updates).toEqual(['48']);
        expect(heard.completes).toEqual([]);
    });

    it('refuses a letter in single mode', () => {
        const { root, heard } = mountPin({ variant: 'single', length: 4, value: '48' });
        fill(root, '48a');
        expect(heard.updates).toEqual([]);
        expect(single(root).value).toBe('48');
        fill(root, '4-8-2');
        expect(heard.updates).toEqual(['482']);
        expect(single(root).value).toBe('482');
    });

    it('does not complete for a value set from outside', () => {
        const { root, heard, controls } = mountPin({ variant: 'single', length: 4 });
        act(() => controls.set('4821'));
        expect(single(root).value).toBe('4821');
        expect(drawn(root)).toEqual(['•', '•', '•', '•']);
        expect(heard.completes).toEqual([]);
    });

    it('keeps the caret at the end', () => {
        const { root } = mountPin({ variant: 'single', length: 4, value: '48' });
        const input = single(root);
        input.setSelectionRange(0, 0);
        fireEvent.focus(input);
        expect(input.selectionStart).toBe(2);
        fill(root, '482');
        expect(input.selectionStart).toBe(3);
    });

    it('puts the focus ring variants on the current box only', () => {
        const half = mountPin({ variant: 'single', length: 4, value: '48' });
        expect(ringed(half.root)).toEqual([false, false, true, false]);
        expect(single(half.root).className.split(/\s+/)).toContain('peer');
        cleanup();
        const whole = mountPin({ variant: 'single', length: 4, value: '4821' });
        expect(ringed(whole.root)).toEqual([false, false, false, true]);
    });

    it('ignores variant when not interactive', () => {
        const { root } = mountPin({ variant: 'single', interactive: false, value: '12' });
        expect(boxes(root)).toHaveLength(0);
        expect(root.querySelector('[role="group"]')).not.toBeNull();
        expect(root.querySelector('[data-pin-readout]')).not.toBeNull();
    });

    it('disables the single input and fades the boxes', () => {
        const { root, heard } = mountPin({ variant: 'single', disabled: true });
        expect(single(root).disabled).toBe(true);
        for (const box of root.querySelectorAll('[data-pin-box]')) {
            expect(box.className.split(/\s+/)).toContain('opacity-50');
        }
        fill(root, '12');
        expect(heard.updates).toEqual([]);
    });

    it('clears a stored value that draws as nothing on Backspace', () => {
        const { root, heard } = mountPin({ variant: 'single', value: 'abc' });
        fireEvent.keyDown(single(root), { key: 'Backspace' });
        expect(heard.updates).toEqual(['']);
    });

    it('fits the row to its boxes and gives the input a 16px font', () => {
        const { root } = mountPin({ variant: 'single' });
        // The row would stretch to its column, and the input lying over it with it.
        expect(single(root).parentElement!.classList).toContain('w-fit');
        // Under 16px a phone zooms the page when the input takes the focus.
        expect(single(root).classList).toContain('text-base');
    });

    it('filters a paste to digits before it cuts it to length', () => {
        const { root, heard } = mountPin({ variant: 'single' });
        const kept = fireEvent.paste(single(root), {
            clipboardData: { getData: () => '123 456' },
        });
        expect(kept).toBe(false);
        expect(heard.updates).toEqual(['123456']);
        expect(heard.completes).toEqual(['123456']);
        expect(single(root).value).toBe('123456');
    });

    it('appends a pasted code to the digits already typed', () => {
        const { root, heard } = mountPin({ variant: 'single', length: 4, value: '4' });
        fireEvent.paste(single(root), { clipboardData: { getData: () => '8-21' } });
        expect(heard.updates).toEqual(['4821']);
        expect(heard.completes).toEqual(['4821']);
    });

    it('replaces a whole code with a paste of at least the length', () => {
        const { root, heard } = mountPin({ variant: 'single', length: 4, value: '1111' });
        fireEvent.paste(single(root), { clipboardData: { getData: () => '8-21 79' } });
        expect(heard.updates).toEqual(['8217']);
        expect(heard.completes).toEqual(['8217']);
        expect(single(root).value).toBe('8217');
    });

    it('replaces a part code with a paste of at least the length', () => {
        const { root, heard } = mountPin({ variant: 'single', length: 4, value: '12' });
        fireEvent.paste(single(root), { clipboardData: { getData: () => '8217' } });
        expect(heard.updates).toEqual(['8217']);
    });

    it('is named by the FormField around it', () => {
        render(
            <FormField label="Bench lock PIN">
                {({ id, describedBy }) => (
                    // Unmasked, so the input has the textbox role a password input lacks.
                    <PinField
                        variant="single"
                        masked={false}
                        id={id}
                        aria-describedby={describedBy}
                    />
                )}
            </FormField>,
        );
        const input = screen.getByRole('textbox', { name: 'Bench lock PIN' });
        expect(input.hasAttribute('aria-label')).toBe(false);
    });

    it("takes a consumer's aria-label or aria-labelledby over its own", () => {
        const named = mountPin({ variant: 'single', 'aria-label': 'Door code' });
        expect(single(named.root).getAttribute('aria-label')).toBe('Door code');
        cleanup();
        const labelled = mountPin({
            variant: 'single',
            label: 'Bench lock PIN',
            'aria-label': 'Door code',
        });
        expect(single(labelled.root).getAttribute('aria-label')).toBe('Door code');
        cleanup();
        const pointed = mountPin({ variant: 'single', 'aria-labelledby': 'door-title' });
        expect(single(pointed.root).hasAttribute('aria-label')).toBe(false);
        expect(single(pointed.root).getAttribute('aria-labelledby')).toBe('door-title');
    });

    it.each([
        ['an empty aria-label', { 'aria-label': '' }],
        ['a blank aria-label', { 'aria-label': '  ' }],
        ['an empty aria-labelledby', { 'aria-labelledby': '' }],
        ['a blank aria-labelledby', { 'aria-labelledby': ' ' }],
    ])('writes the contract name over %s', (_, given) => {
        const { root } = mountPin({ variant: 'single', ...given });
        expect(single(root).getAttribute('aria-label')).toBe('Security code');
    });

    it('takes no empty aria-label over its label', () => {
        const { root } = mountPin({ variant: 'single', label: 'Bench lock PIN', 'aria-label': '' });
        expect(single(root).hasAttribute('aria-label')).toBe(false);
    });

    it.each([
        ['a press', (input: HTMLInputElement) => fireEvent.click(input)],
        ['an arrow', (input: HTMLInputElement) => fireEvent.keyUp(input, { key: 'ArrowLeft' })],
        ['Home', (input: HTMLInputElement) => fireEvent.keyUp(input, { key: 'Home' })],
        ['a selection', (input: HTMLInputElement) => fireEvent.select(input)],
    ])('puts the caret back at the end after %s', (_, move) => {
        const { root, heard } = mountPin({ variant: 'single', length: 4, value: '12' });
        const input = single(root);
        input.focus();
        input.setSelectionRange(0, 0);
        move(input);
        expect(input.selectionStart).toBe(2);
        // The next digit lands where the caret is, as a browser would put it.
        const at = input.selectionStart ?? 0;
        fill(root, input.value.slice(0, at) + '3' + input.value.slice(at));
        expect(heard.updates).toEqual(['123']);
    });

    it("runs a consumer's handler first and its own after it", () => {
        const seenByConsumer: number[] = [];
        const holder: { heard?: Heard } = {};
        const view = mountPin({
            variant: 'single',
            length: 4,
            onInput: () => seenByConsumer.push(holder.heard!.updates.length),
            onKeyDown: () => seenByConsumer.push(holder.heard!.updates.length),
        });
        holder.heard = view.heard;
        fill(view.root, '4');
        // The consumer saw nothing reported yet, and the field reported after it.
        expect(seenByConsumer).toEqual([0]);
        expect(view.heard.updates).toEqual(['4']);
        fireEvent.keyDown(single(view.root), { key: 'ArrowLeft' });
        expect(seenByConsumer).toEqual([0, 1]);
    });
});
