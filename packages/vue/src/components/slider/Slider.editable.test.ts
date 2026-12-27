import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { provideUiLanguage } from '../../language';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import type { FormFieldSlotProps } from '../form-field';
import Slider from './Slider.vue';

/*
 * The number field `editable` draws beside the track (issue #242, the approved page's N-1 A to
 * N-8 A): what a typed text does, key by key, how the field is named, a range's two fields, and
 * the error a text that is not a number draws inside and outside a `FormField`.
 */

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    HTMLElement.prototype.setPointerCapture = () => {};
    HTMLElement.prototype.releasePointerCapture = () => {};
    HTMLElement.prototype.hasPointerCapture = () => false;
});
afterEach(() => {
    vi.unstubAllGlobals();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
});

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await flushPromises();
};

interface Recorded {
    changes: unknown[];
    commits: unknown[];
    value: { value: unknown };
}

/**
 * A parent that owns the value, as `v-model` does, and records what the slider emits; with
 * `refuse` it records the emits and keeps its value.
 */
async function owned(
    initial: number | [number, number],
    props: Record<string, unknown> = {},
    language?: string,
    refuse = false,
): Promise<Recorded & { wrapper: VueWrapper }> {
    const value = ref<unknown>(initial);
    const changes: unknown[] = [];
    const commits: unknown[] = [];
    const Host = defineComponent({
        setup() {
            if (language) provideUiLanguage(ref(language));
            return () =>
                h(Slider, {
                    'aria-label': 'Tyre pressure',
                    min: 2,
                    max: 8,
                    step: 0.5,
                    editable: true,
                    ...props,
                    modelValue: value.value as number,
                    'onUpdate:modelValue': (next: unknown) => {
                        changes.push(next);
                        if (!refuse) value.value = next;
                    },
                    onCommit: (next: unknown) => commits.push(next),
                });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    await settle();
    return { wrapper, changes, commits, value };
}

const inputs = () =>
    Array.from(document.querySelectorAll<HTMLInputElement>('[data-slot="slider-field-input"]'));
const boxes = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="slider-field"]'));
const thumbs = () => Array.from(document.querySelectorAll<HTMLElement>('[role="slider"]'));

async function type(input: HTMLInputElement, text: string): Promise<void> {
    input.focus();
    input.dispatchEvent(new FocusEvent('focus'));
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
}

function key(target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
}

async function leave(input: HTMLInputElement): Promise<void> {
    input.blur();
    await settle();
}

describe('Slider, editable', () => {
    it('draws a text field with the value in place of the value shown', async () => {
        await owned(4);
        const [input] = inputs();
        expect(input).toBeDefined();
        expect(input!.type).toBe('text');
        expect(input!.getAttribute('inputmode')).toBe('decimal');
        expect(input!.value).toBe('4');
        expect(document.querySelector('[data-slot="slider-value"]')).toBeNull();
        // The field is as wide as the longest number the slider can take: "6.5" is 3.
        expect(input!.style.width).toBe('3ch');
    });

    it('emits nothing while a text is typed, and the thumb stays', async () => {
        const run = await owned(4);
        await type(inputs()[0]!, '6.');
        expect(run.changes).toEqual([]);
        expect(thumbs()[0]!.getAttribute('aria-valuenow')).toBe('4');
    });

    it('commits on Enter, snapped to the step, once, and never submits the form', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        await type(input, '6.3');
        const enter = key(input, 'Enter');
        await settle();
        expect(enter.defaultPrevented).toBe(true);
        expect(run.changes).toEqual([6.5]);
        expect(run.commits).toEqual([6.5]);
        expect(input.value).toBe('6.5');
        expect(thumbs()[0]!.getAttribute('aria-valuenow')).toBe('6.5');
    });

    it('commits when the field is left, clamped to the bounds', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        await type(input, '12');
        await leave(input);
        expect(run.changes).toEqual([8]);
        expect(run.commits).toEqual([8]);
        expect(input.value).toBe('8');
    });

    it('emits nothing for a committed text that leaves the value as it was, and writes it back', async () => {
        const run = await owned(6.5);
        const input = inputs()[0]!;
        await type(input, '6.50');
        key(input, 'Enter');
        await settle();
        expect(run.changes).toEqual([]);
        expect(run.commits).toEqual([]);
        expect(input.value).toBe('6.5');
    });

    it('leaves a text that is not a number as typed, and names it once the field is left', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        await type(input, '6.5 bar');
        key(input, 'Enter');
        await settle();
        // Enter commits nothing and names nothing yet.
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(document.querySelector('[data-slot="slider-error"]')).toBeNull();
        await leave(input);
        expect(run.changes).toEqual([]);
        expect(input.value).toBe('6.5 bar');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(boxes()[0]!.getAttribute('aria-invalid')).toBe('true');
        const error = document.querySelector('[data-slot="slider-error"]')!;
        expect(error.textContent?.trim()).toBe('Enter a number from 2 to 8.');
        expect(error.getAttribute('role')).toBe('alert');
        expect(input.getAttribute('aria-describedby')).toContain(error.id);
        // The thumb is not what was refused, and is described by the error as the field is.
        expect(thumbs()[0]!.getAttribute('aria-invalid')).toBeNull();
        expect(thumbs()[0]!.getAttribute('aria-describedby')).toContain(error.id);
    });

    it('never clamps a partial text on the way to a larger number', async () => {
        const run = await owned(4, { min: 2, max: 20, step: 1 });
        const input = inputs()[0]!;
        await type(input, '1');
        expect(input.value).toBe('1');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        await type(input, '10');
        key(input, 'Enter');
        await settle();
        expect(run.changes).toEqual([10]);
        expect(input.value).toBe('10');
    });

    it('takes an empty text for no number', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        await type(input, '');
        await leave(input);
        expect(run.changes).toEqual([]);
        expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    it('puts the value back on Escape, and leaves an Escape with nothing to put back', async () => {
        await owned(4);
        const input = inputs()[0]!;
        await type(input, '6.3');
        const back = key(input, 'Escape');
        await settle();
        expect(back.defaultPrevented).toBe(true);
        expect(input.value).toBe('4');
        expect(document.activeElement).toBe(input);
        const nothing = key(input, 'Escape');
        expect(nothing.defaultPrevented).toBe(false);
    });

    it('clears the invalid state on Escape', async () => {
        await owned(4);
        const input = inputs()[0]!;
        await type(input, 'abc');
        await leave(input);
        input.focus();
        input.dispatchEvent(new FocusEvent('focus'));
        expect(key(input, 'Escape').defaultPrevented).toBe(true);
        await settle();
        expect(input.value).toBe('4');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(document.querySelector('[data-slot="slider-error"]')).toBeNull();
    });

    it('steps and commits on the arrows, ten steps with Shift or the page keys', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        input.focus();
        expect(key(input, 'ArrowUp').defaultPrevented).toBe(true);
        await settle();
        key(input, 'ArrowDown', { shiftKey: true });
        await settle();
        key(input, 'PageUp');
        await settle();
        key(input, 'PageDown');
        await settle();
        expect(run.changes).toEqual([4.5, 2, 7, 2]);
        expect(run.commits).toEqual([4.5, 2, 7, 2]);
        // An arrow with Ctrl, Alt or Meta, and Home and End, are the text field's.
        expect(key(input, 'ArrowUp', { ctrlKey: true }).defaultPrevented).toBe(false);
        expect(key(input, 'Home').defaultPrevented).toBe(false);
        expect(run.changes).toHaveLength(4);
    });

    it('steps from a typed number', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        await type(input, '6');
        key(input, 'ArrowUp');
        await settle();
        expect(run.changes).toEqual([6.5]);
    });

    it("shows a thumb's move, unless the field holds the focus with a text of its own", async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        run.value.value = 5;
        await settle();
        expect(input.value).toBe('5');
        await type(input, '7');
        run.value.value = 3;
        await settle();
        expect(input.value).toBe('7');
    });

    it('follows the parent while it holds the focus with no text of its own, and leaving emits nothing', async () => {
        const run = await owned(4);
        const input = inputs()[0]!;
        input.focus();
        input.dispatchEvent(new FocusEvent('focus'));
        run.value.value = 5;
        await settle();
        expect(input.value).toBe('5');
        await leave(input);
        expect(run.changes).toEqual([]);
        expect(run.commits).toEqual([]);
        expect(input.value).toBe('5');
    });

    it('shows the value again when the parent refuses a value committed with Enter', async () => {
        const run = await owned(4, {}, undefined, true);
        const input = inputs()[0]!;
        await type(input, '6.5');
        key(input, 'Enter');
        await settle();
        expect(run.changes).toEqual([6.5]);
        expect(input.value).toBe('4');
        expect(document.activeElement).toBe(input);
        // Leaving the field commits nothing a second time.
        await leave(input);
        expect(run.changes).toEqual([6.5]);
        expect(input.value).toBe('4');
    });

    it("reads and writes the number in the page's language", async () => {
        const run = await owned(6.5, {}, 'de');
        const input = inputs()[0]!;
        expect(input.value).toBe('6,5');
        await type(input, '3,5');
        key(input, 'Enter');
        await settle();
        expect(run.changes).toEqual([3.5]);
        expect(input.value).toBe('3,5');
        // The other separator is a group separator in German: not a number.
        await type(input, '4.5');
        await leave(input);
        expect(run.changes).toEqual([3.5]);
        expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    it("writes the end labels as the field writes the value, in the page's language", async () => {
        await owned(6.5, { min: 2.5 }, 'de');
        expect(document.querySelector('[data-slot="slider-min"]')!.textContent).toBe('2,5');
        expect(document.querySelector('[data-slot="slider-max"]')!.textContent).toBe('8');
    });

    it('names the field by the slider and draws the unit for assistive technology', async () => {
        await owned(4, { unit: 'bar', id: 'pressure' });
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
        // Without `format`, the thumb and the end labels write the unit too.
        expect(thumbs()[0]!.getAttribute('aria-valuetext')).toBe('4 bar');
        expect(document.querySelector('[data-slot="slider-min"]')!.textContent).toBe('2 bar');
    });

    it('disables the field with the slider', async () => {
        await owned(4, { disabled: true });
        expect(inputs()[0]!.disabled).toBe(true);
    });

    describe('a range', () => {
        it('draws "From" before the track and "To" after it', async () => {
            await owned([3, 6], { id: 'band' });
            const [from, to] = inputs();
            expect(from!.getAttribute('aria-label')).toBe('From');
            expect(to!.getAttribute('aria-label')).toBe('To');
            expect(from!.value).toBe('3');
            expect(to!.value).toBe('6');
            const control = document.querySelector('[data-slot="slider-control"]')!;
            expect(boxes()[0]!.nextElementSibling).toBe(control);
            expect(control.nextElementSibling).toBe(boxes()[1]!);
            // The id moves to "From", and is on nothing else.
            expect(from!.id).toBe('band');
            expect(document.querySelectorAll('#band')).toHaveLength(1);
        });

        it('clamps a "From" that passes "To" to it, and a "To" before "From"', async () => {
            const run = await owned([3, 6]);
            const [from, to] = inputs();
            await type(from!, '7');
            key(from!, 'Enter');
            await settle();
            expect(run.changes).toEqual([[6, 6]]);
            await type(to!, '2');
            key(to!, 'Enter');
            await settle();
            // "To" is held at "From", where it already is: nothing changes.
            expect(run.changes).toEqual([[6, 6]]);
            expect(to!.value).toBe('6');
        });

        it('holds the arrows at the other end: "From" at "To", "To" at "From"', async () => {
            const run = await owned([6, 6]);
            const [from, to] = inputs();
            from!.focus();
            expect(key(from!, 'ArrowUp').defaultPrevented).toBe(true);
            await settle();
            to!.focus();
            key(to!, 'ArrowDown');
            await settle();
            expect(run.changes).toEqual([]);
            expect(run.commits).toEqual([]);
            expect(from!.value).toBe('6');
            expect(to!.value).toBe('6');
        });
    });

    describe('in a FormField', () => {
        async function inField(fieldProps: Record<string, unknown> = {}) {
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h(
                            FormField,
                            { label: 'Tyre pressure', hint: 'Lower for gravel.', ...fieldProps },
                            {
                                default: ({ attrs }: FormFieldSlotProps) =>
                                    h(Slider, {
                                        ...attrs,
                                        modelValue: 4,
                                        min: 2,
                                        max: 8,
                                        step: 0.5,
                                        unit: 'bar',
                                        editable: true,
                                    }),
                            },
                        ),
                }),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            await settle();
            return wrapper;
        }

        it("takes the field's id and label, and draws nothing at the label's end", async () => {
            await inField();
            const input = inputs()[0]!;
            const label = document.querySelector('label')!;
            expect(label.htmlFor).toBe(input.id);
            expect(input.getAttribute('aria-labelledby')).toBe(label.id);
            expect(thumbs()[0]!.getAttribute('aria-labelledby')).toBe(label.id);
            expect(thumbs()[0]!.id).toBe('');
            const described = input.getAttribute('aria-describedby')!.split(' ');
            expect(described[1]).toBe(`${input.id}-hint`);
            expect(document.querySelector('[data-slot="form-field-label-end"]')).toBeNull();
        });

        it("names a text that is not a number through the field's error", async () => {
            await inField();
            const input = inputs()[0]!;
            await type(input, 'abc');
            await leave(input);
            const error = document.getElementById(`${input.id}-error`)!;
            expect(error.textContent?.trim()).toBe('Enter a number from 2 to 8.');
            expect(input.getAttribute('aria-describedby')).toContain(error.id);
            expect(document.querySelector('[data-slot="slider-error"]')).toBeNull();
            expect(input.getAttribute('aria-invalid')).toBe('true');
            expect(thumbs()[0]!.getAttribute('aria-invalid')).toBeNull();
            // Put back, the field's error goes.
            input.focus();
            input.dispatchEvent(new FocusEvent('focus'));
            key(input, 'Escape');
            await settle();
            expect(document.getElementById(`${input.id}-error`)).toBeNull();
        });

        it("lets a caller's own error win", async () => {
            await inField({ error: 'Set a pressure for this tyre.' });
            const input = inputs()[0]!;
            await type(input, 'abc');
            await leave(input);
            expect(document.getElementById(`${input.id}-error`)!.textContent?.trim()).toBe(
                'Set a pressure for this tyre.',
            );
            // The caller's error is the field's, so the thumb takes the invalid look too.
            expect(thumbs()[0]!.getAttribute('aria-invalid')).toBe('true');
        });
    });

    it('puts a text back on Escape inside a Dialog, which stays open; the next Escape closes it', async () => {
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Tyres',
                            'onUpdate:open': (next: boolean) => (open.value = next),
                        },
                        () =>
                            h(Slider, {
                                'aria-label': 'Tyre pressure',
                                modelValue: 4,
                                min: 2,
                                max: 8,
                                step: 0.5,
                                editable: true,
                            }),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        const input = inputs()[0]!;
        await type(input, '6');
        key(input, 'Escape');
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await settle();
        expect(input.value).toBe('4');
        expect(open.value).toBe(true);
        key(input, 'Escape');
        await settle();
        expect(open.value).toBe(false);
    });
});
