import { useEffect, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '../../language';
import { installDomShims } from '../../test/dom';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { Slider, type SliderProps } from './Slider';

/*
 * The number field `editable` draws beside the track (issue #242, the approved page's N-1 A to
 * N-8 A): what a typed text does, key by key, how the field is named, a range's two fields, and
 * the error a text that is not a number draws inside and outside a `FormField`.
 */

installDomShims();
beforeAll(() => {
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

type Value = number | [number, number];

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

/**
 * A parent that owns the value and records what the slider reports; with `refuse` it records the
 * reports and keeps its value.
 */
function owned(
    initial: Value,
    props: Partial<SliderProps> = {},
    language?: string,
    refuse = false,
) {
    const changes: Value[] = [];
    const commits: Value[] = [];
    let set: (value: Value) => void = () => {};
    function Parent() {
        const [value, setValue] = useState<Value>(initial);
        set = setValue;
        return (
            <Slider
                aria-label="Tyre pressure"
                min={2}
                max={8}
                step={0.5}
                editable
                {...props}
                value={value}
                onValueChange={(next) => {
                    changes.push(next);
                    if (!refuse) setValue(next);
                }}
                onCommit={(next) => commits.push(next)}
            />
        );
    }
    const view = render(
        language ? (
            <UiLanguageProvider language={language}>
                <Parent />
            </UiLanguageProvider>
        ) : (
            <Parent />
        ),
    );
    return { view, changes, commits, set: (value: Value) => act(() => set(value)) };
}

const inputs = () =>
    Array.from(document.querySelectorAll<HTMLInputElement>('[data-slot="slider-field-input"]'));
const boxes = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="slider-field"]'));
const thumbs = () => Array.from(document.querySelectorAll<HTMLElement>('[role="slider"]'));

function type(input: HTMLInputElement, text: string): void {
    act(() => input.focus());
    fireEvent.change(input, { target: { value: text } });
}

function key(target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

const leave = (input: HTMLInputElement) => act(() => input.blur());

describe('Slider, editable', () => {
    it('draws a text field with the value in place of the value shown', () => {
        owned(4);
        const [input] = inputs();
        expect(input).toBeDefined();
        expect(input!.type).toBe('text');
        expect(input!.getAttribute('inputmode')).toBe('decimal');
        expect(input!.value).toBe('4');
        expect(document.querySelector('[data-slot="slider-value"]')).toBeNull();
        // The field is as wide as the longest number the slider can take: "6.5" is 3.
        expect(input!.style.width).toBe('3ch');
    });

    it('reports nothing while a text is typed, and the thumb stays', () => {
        const run = owned(4);
        type(inputs()[0]!, '6.');
        expect(run.changes).toEqual([]);
        expect(thumbs()[0]!.getAttribute('aria-valuenow')).toBe('4');
        expect(inputs()[0]!.value).toBe('6.');
    });

    it('commits on Enter, snapped to the step, once, and never submits the form', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        type(input, '6.3');
        const enter = key(input, 'Enter');
        expect(enter.defaultPrevented).toBe(true);
        expect(run.changes).toEqual([6.5]);
        expect(run.commits).toEqual([6.5]);
        expect(input.value).toBe('6.5');
        expect(thumbs()[0]!.getAttribute('aria-valuenow')).toBe('6.5');
    });

    it('commits when the field is left, clamped to the bounds', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        type(input, '12');
        leave(input);
        expect(run.changes).toEqual([8]);
        expect(run.commits).toEqual([8]);
        expect(input.value).toBe('8');
    });

    it('reports nothing for a committed text that leaves the value as it was, and writes it back', () => {
        const run = owned(6.5);
        const input = inputs()[0]!;
        type(input, '6.50');
        key(input, 'Enter');
        expect(run.changes).toEqual([]);
        expect(run.commits).toEqual([]);
        expect(input.value).toBe('6.5');
    });

    it('leaves a text that is not a number as typed, and names it once the field is left', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        type(input, '6.5 bar');
        key(input, 'Enter');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(document.querySelector('[data-slot="slider-error"]')).toBeNull();
        leave(input);
        expect(run.changes).toEqual([]);
        expect(input.value).toBe('6.5 bar');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(boxes()[0]!.getAttribute('aria-invalid')).toBe('true');
        const error = document.querySelector('[data-slot="slider-error"]')!;
        expect(error.textContent).toBe('Enter a number from 2 to 8.');
        expect(error.getAttribute('role')).toBe('alert');
        expect(input.getAttribute('aria-describedby')).toContain(error.id);
        // The thumb is not what was refused, and is described by the error as the field is.
        expect(thumbs()[0]!.getAttribute('aria-invalid')).toBeNull();
        expect(thumbs()[0]!.getAttribute('aria-describedby')).toContain(error.id);
    });

    it('never clamps a partial text on the way to a larger number', () => {
        const run = owned(4, { min: 2, max: 20, step: 1 });
        const input = inputs()[0]!;
        type(input, '1');
        expect(input.value).toBe('1');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        type(input, '10');
        key(input, 'Enter');
        expect(run.changes).toEqual([10]);
        expect(input.value).toBe('10');
    });

    it('takes an empty text for no number', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        type(input, '');
        leave(input);
        expect(run.changes).toEqual([]);
        expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    it('puts the value back on Escape, and leaves an Escape with nothing to put back', () => {
        owned(4);
        const input = inputs()[0]!;
        type(input, '6.3');
        const back = key(input, 'Escape');
        expect(back.defaultPrevented).toBe(true);
        expect(input.value).toBe('4');
        expect(document.activeElement).toBe(input);
        act(() => {
            input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        });
        expect(key(input, 'Escape').defaultPrevented).toBe(false);
    });

    it('clears the invalid state on Escape', () => {
        owned(4);
        const input = inputs()[0]!;
        type(input, 'abc');
        leave(input);
        act(() => input.focus());
        expect(key(input, 'Escape').defaultPrevented).toBe(true);
        expect(input.value).toBe('4');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(document.querySelector('[data-slot="slider-error"]')).toBeNull();
    });

    it('steps and commits on the arrows, ten steps with Shift or the page keys', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        act(() => input.focus());
        expect(key(input, 'ArrowUp').defaultPrevented).toBe(true);
        key(input, 'ArrowDown', { shiftKey: true });
        key(input, 'PageUp');
        key(input, 'PageDown');
        expect(run.changes).toEqual([4.5, 2, 7, 2]);
        expect(run.commits).toEqual([4.5, 2, 7, 2]);
        expect(key(input, 'ArrowUp', { ctrlKey: true }).defaultPrevented).toBe(false);
        expect(key(input, 'Home').defaultPrevented).toBe(false);
        expect(run.changes).toHaveLength(4);
    });

    it('steps from a typed number', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        type(input, '6');
        key(input, 'ArrowUp');
        expect(run.changes).toEqual([6.5]);
    });

    it("shows a thumb's move, unless the field holds the focus with a text of its own", () => {
        const run = owned(4);
        const input = inputs()[0]!;
        run.set(5);
        expect(input.value).toBe('5');
        type(input, '7');
        run.set(3);
        expect(input.value).toBe('7');
        leave(input);
        run.set(4);
        expect(input.value).toBe('4');
    });

    it('follows the parent while it holds the focus with no text of its own, and leaving reports nothing', () => {
        const run = owned(4);
        const input = inputs()[0]!;
        act(() => input.focus());
        run.set(5);
        expect(input.value).toBe('5');
        leave(input);
        expect(run.changes).toEqual([]);
        expect(run.commits).toEqual([]);
        expect(input.value).toBe('5');
    });

    it('shows the value again when the parent refuses a value committed with Enter', () => {
        const run = owned(4, {}, undefined, true);
        const input = inputs()[0]!;
        type(input, '6.5');
        key(input, 'Enter');
        expect(run.changes).toEqual([6.5]);
        expect(input.value).toBe('4');
        expect(document.activeElement).toBe(input);
        // Leaving the field commits nothing a second time.
        leave(input);
        expect(run.changes).toEqual([6.5]);
        expect(input.value).toBe('4');
    });

    it("reads and writes the number in the page's language", () => {
        const run = owned(6.5, {}, 'de');
        const input = inputs()[0]!;
        expect(input.value).toBe('6,5');
        type(input, '3,5');
        key(input, 'Enter');
        expect(run.changes).toEqual([3.5]);
        expect(input.value).toBe('3,5');
        // The other separator is a group separator in German: not a number.
        type(input, '4.5');
        leave(input);
        expect(run.changes).toEqual([3.5]);
        expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    it("writes the end labels as the field writes the value, in the page's language", () => {
        owned(6.5, { min: 2.5 }, 'de');
        expect(document.querySelector('[data-slot="slider-min"]')!.textContent).toBe('2,5');
        expect(document.querySelector('[data-slot="slider-max"]')!.textContent).toBe('8');
    });

    it('names the field by the slider and draws the unit for assistive technology', () => {
        owned(4, { unit: 'bar', id: 'pressure' });
        const input = inputs()[0]!;
        expect(input.id).toBe('pressure');
        expect(thumbs()[0]!.id).toBe('');
        expect(input.getAttribute('aria-label')).toBe('Tyre pressure');
        const unit = document.querySelector('[data-slot="slider-field-unit"]')!;
        expect(unit.getAttribute('aria-hidden')).toBe('true');
        expect(unit.textContent).toBe('bar');
        const spoken = document.querySelector('[data-slot="slider-field-unit-spoken"]')!;
        expect(spoken.textContent).toBe('bar');
        // Read through the field's description only, never on its own in browse mode.
        expect(spoken.getAttribute('aria-hidden')).toBe('true');
        expect(input.getAttribute('aria-describedby')!.split(' ')[0]).toBe(spoken.id);
        expect(thumbs()[0]!.getAttribute('aria-valuetext')).toBe('4 bar');
        expect(document.querySelector('[data-slot="slider-min"]')!.textContent).toBe('2 bar');
    });

    it('disables the field with the slider', () => {
        owned(4, { disabled: true });
        expect(inputs()[0]!.disabled).toBe(true);
    });

    describe('a range', () => {
        it('draws "From" before the track and "To" after it', () => {
            owned([3, 6], { id: 'band' });
            const [from, to] = inputs();
            expect(from!.getAttribute('aria-label')).toBe('From');
            expect(to!.getAttribute('aria-label')).toBe('To');
            expect(from!.value).toBe('3');
            expect(to!.value).toBe('6');
            const control = document.querySelector('[data-slot="slider-control"]')!;
            expect(boxes()[0]!.nextElementSibling).toBe(control);
            expect(control.nextElementSibling).toBe(boxes()[1]!);
            expect(from!.id).toBe('band');
            expect(document.querySelectorAll('#band')).toHaveLength(1);
        });

        it('clamps a "From" that passes "To" to it, and a "To" before "From"', () => {
            const run = owned([3, 6]);
            const [from, to] = inputs();
            type(from!, '7');
            key(from!, 'Enter');
            expect(run.changes).toEqual([[6, 6]]);
            type(to!, '2');
            key(to!, 'Enter');
            // "To" is held at "From", where it already is: nothing changes.
            expect(run.changes).toEqual([[6, 6]]);
            expect(to!.value).toBe('6');
        });

        it('holds the arrows at the other end: "From" at "To", "To" at "From"', () => {
            const run = owned([6, 6]);
            const [from, to] = inputs();
            act(() => from!.focus());
            expect(key(from!, 'ArrowUp').defaultPrevented).toBe(true);
            act(() => to!.focus());
            key(to!, 'ArrowDown');
            expect(run.changes).toEqual([]);
            expect(run.commits).toEqual([]);
            expect(from!.value).toBe('6');
            expect(to!.value).toBe('6');
        });
    });

    describe('in a FormField', () => {
        function inField(error?: string) {
            return render(
                <FormField label="Tyre pressure" hint="Lower for gravel." error={error}>
                    {(field) => (
                        <Slider
                            {...field.attrs}
                            defaultValue={4}
                            min={2}
                            max={8}
                            step={0.5}
                            unit="bar"
                            editable
                        />
                    )}
                </FormField>,
            );
        }

        it("takes the field's id and label, and draws nothing at the label's end", () => {
            inField();
            const input = inputs()[0]!;
            const label = document.querySelector('label')!;
            expect(label.htmlFor).toBe(input.id);
            expect(input.getAttribute('aria-labelledby')).toBe(label.id);
            expect(thumbs()[0]!.getAttribute('aria-labelledby')).toBe(label.id);
            expect(thumbs()[0]!.id).toBe('');
            expect(input.getAttribute('aria-describedby')!.split(' ')[1]).toBe(`${input.id}-hint`);
            expect(document.querySelector('[data-slot="form-field-label-end"]')).toBeNull();
        });

        it("names a text that is not a number through the field's error", () => {
            inField();
            const input = inputs()[0]!;
            type(input, 'abc');
            leave(input);
            const error = document.getElementById(`${input.id}-error`)!;
            expect(error.textContent).toBe('Enter a number from 2 to 8.');
            expect(input.getAttribute('aria-describedby')).toContain(error.id);
            expect(document.querySelector('[data-slot="slider-error"]')).toBeNull();
            expect(input.getAttribute('aria-invalid')).toBe('true');
            expect(thumbs()[0]!.getAttribute('aria-invalid')).toBeNull();
            act(() => input.focus());
            key(input, 'Escape');
            expect(document.getElementById(`${input.id}-error`)).toBeNull();
        });

        it("lets a caller's own error win", () => {
            inField('Set a pressure for this tyre.');
            const input = inputs()[0]!;
            type(input, 'abc');
            leave(input);
            expect(document.getElementById(`${input.id}-error`)!.textContent).toBe(
                'Set a pressure for this tyre.',
            );
            expect(thumbs()[0]!.getAttribute('aria-invalid')).toBe('true');
        });
    });

    it('puts a text back on Escape inside a Dialog, which stays open; the next Escape closes it', async () => {
        const log = { open: true };
        function InDialog() {
            const [open, setOpen] = useState(true);
            useEffect(() => {
                log.open = open;
            });
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Tyres" description="Pressure.">
                    <Slider
                        aria-label="Tyre pressure"
                        defaultValue={4}
                        min={2}
                        max={8}
                        step={0.5}
                        editable
                    />
                </Dialog>
            );
        }
        render(<InDialog />);
        await settle();
        const input = inputs()[0]!;
        type(input, '6');
        key(input, 'Escape');
        act(() => {
            input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        });
        await settle();
        expect(input.value).toBe('4');
        expect(log.open).toBe(true);
        key(input, 'Escape');
        await settle();
        expect(log.open).toBe(false);
    });
});
