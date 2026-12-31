import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../../index';
import { UiLabelsProvider } from '../../labels';
import { FormField } from '../form-field';
import { DurationField } from './DurationField';
import type { DurationFieldProps } from './DurationField';

afterEach(cleanup);

interface Heard {
    values: (number | null)[];
    refusals: (string | null)[];
}

function mountField(props: Partial<DurationFieldProps> = {}) {
    const heard: Heard = { values: [], refusals: [] };
    const view = render(
        <StrictMode>
            <DurationField
                onValueChange={(value) => heard.values.push(value)}
                onRefusalChange={(message) => heard.refusals.push(message)}
                {...props}
            />
        </StrictMode>,
    );
    const input = view.container.querySelector('input:not([type="hidden"])') as HTMLInputElement;
    /** Renders the field again with other props, as a parent's new value. */
    const rerender = (next: Partial<DurationFieldProps>) =>
        view.rerender(
            <StrictMode>
                <DurationField
                    onValueChange={(value) => heard.values.push(value)}
                    onRefusalChange={(message) => heard.refusals.push(message)}
                    {...props}
                    {...next}
                />
            </StrictMode>,
        );
    return { view, heard, input, rerender };
}

function type(input: HTMLInputElement, text: string) {
    act(() => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: text } });
    });
}

function blur(input: HTMLInputElement) {
    act(() => {
        fireEvent.blur(input);
    });
}

const unit = (container: HTMLElement) =>
    container.querySelector('[data-slot="duration-field-unit"]') as HTMLElement;
const box = (container: HTMLElement) =>
    container.querySelector('[data-slot="input"]') as HTMLElement;
const status = (container: HTMLElement) =>
    container.querySelector('[data-slot="duration-field-status"]');

describe('DurationField', () => {
    it('keeps its one column within the space it is given', () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { container } = render(<DurationField aria-label="Labour time" />);
        expect((container.firstElementChild as HTMLElement).classList).toContain(
            'grid-cols-[minmax(0,1fr)]',
        );
    });

    it('is on the root barrel', () => {
        expect(barrel.DurationField).toBe(DurationField);
    });

    it('is a text input', () => {
        const { input } = mountField();
        expect(input.getAttribute('type')).toBe('text');
        expect(input.getAttribute('inputmode')).toBe('text');
        expect(input.getAttribute('role')).toBeNull();
        expect(input.getAttribute('data-slot')).toBe('duration-field-input');
    });

    it('writes its value as h:mm', () => {
        const { input } = mountField({ value: 45 });
        expect(input.value).toBe('0:45');
    });

    it('normalises on blur', () => {
        const { input, heard } = mountField({ value: null });
        type(input, '90m');
        expect(heard.values).toEqual([]);
        blur(input);
        expect(input.value).toBe('1:30');
        expect(heard.values).toEqual([90]);
        expect(heard.refusals).toEqual([]);
    });

    it('normalises on Enter', () => {
        const { input, heard } = mountField();
        type(input, '1,5');
        act(() => {
            fireEvent.keyDown(input, { key: 'Enter' });
        });
        expect(input.value).toBe('1:30');
        expect(heard.values).toEqual([90]);
    });

    describe('in seconds', () => {
        it('reads and writes durations with their units, as whole seconds', () => {
            const { view, input, heard } = mountField({ unit: 'seconds', value: 30 });
            expect(input.value).toBe('30s');
            type(input, '90s');
            expect(unit(view.container).textContent).toBe('= 1m 30s');
            blur(input);
            expect(input.value).toBe('1m 30s');
            expect(heard).toEqual({ values: [90], refusals: [] });
        });

        it('draws no unit beside the text at rest, and names it for assistive technology', () => {
            const { view, input } = mountField({ unit: 'seconds', defaultValue: 300 });
            expect(view.container.querySelector('[data-slot="duration-field-unit"]') !== null).toBe(
                false,
            );
            const described = document.getElementById(input.getAttribute('aria-describedby')!)!;
            expect(described.textContent).toBe('hours, minutes and seconds');
            type(input, '5m');
            expect(view.container.querySelector('[data-slot="duration-field-unit"]') !== null).toBe(
                false,
            );
        });

        it('refuses a number without a unit, and past min and max in its own words', () => {
            const { input, heard } = mountField({ unit: 'seconds', min: 10, max: 86_400 });
            for (const text of ['30', '5s', '2d']) {
                type(input, text);
                blur(input);
                expect(input.value).toBe(text);
            }
            expect(heard.values).toEqual([]);
            expect(heard.refusals.filter(Boolean)).toEqual([
                'Type a duration such as 30s, 1m 30s or 5m.',
                'At least 10s.',
                'At most 1d.',
            ]);
        });

        it('rounds up to a step in seconds and says the step with its unit', () => {
            const { view, input, heard } = mountField({ unit: 'seconds', step: 90 });
            type(input, '2m');
            blur(input);
            expect(input.value).toBe('3m');
            expect(heard.values).toEqual([180]);
            expect(status(view.container)?.textContent).toBe(
                'Rounded up to a multiple of 1m 30s (typed 2m).',
            );
        });

        it('posts whole seconds', () => {
            const { view, input } = mountField({ unit: 'seconds', name: 'interval' });
            type(input, '1m 30s');
            blur(input);
            expect(
                view.container.querySelector<HTMLInputElement>('input[type="hidden"]')!.value,
            ).toBe('90');
        });

        it('writes the same number again when the unit changes, but not over typed text', () => {
            const { input, heard, rerender } = mountField({ value: 90 });
            expect(input.value).toBe('1:30');
            rerender({ unit: 'seconds' });
            expect(input.value).toBe('1m 30s');
            type(input, '2m');
            rerender({ unit: 'minutes' });
            expect(input.value).toBe('2m');
            expect(heard.values).toEqual([]);
        });

        it('names its unit in the development warning', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { input } = mountField({ unit: 'seconds', value: 1.5 });
            expect(input.value).toBe('');
            expect(warn.mock.calls.flat().join(' ')).toContain('not a whole number of seconds');
            warn.mockRestore();
        });
    });

    it('shows the unit at rest', () => {
        const { view } = mountField({ value: 90 });
        expect(unit(view.container).textContent).toBe('h');
        expect(unit(view.container).getAttribute('aria-hidden')).toBe('true');
    });

    it('shows the reading while typing', () => {
        const { view, input } = mountField();
        type(input, '90m');
        expect(unit(view.container).textContent).toBe('= 1:30 h');
        expect(unit(view.container).getAttribute('aria-hidden')).toBe('true');
        type(input, '1:30');
        expect(unit(view.container).textContent).toBe('h');
        type(input, '1h 75');
        expect(unit(view.container).textContent).toBe('h');
        blur(input);
        expect(unit(view.container).textContent).toBe('h');
    });

    it('keeps refused text: unreadable', () => {
        const { view, input, heard } = mountField({ defaultValue: 30 });
        type(input, '1h 75');
        blur(input);
        expect(input.value).toBe('1h 75');
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual(['Type a duration such as 1:30, 1,5 or 90m.']);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(box(view.container).getAttribute('aria-invalid')).toBe('true');
        type(input, '1h 7');
        expect(heard.refusals).toEqual(['Type a duration such as 1:30, 1,5 or 90m.', null]);
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('keeps refused text: over max and under min', () => {
        const { input, heard } = mountField({ defaultValue: 30, max: 720, min: 15 });
        type(input, '14:00');
        blur(input);
        expect(input.value).toBe('14:00');
        expect(heard.refusals).toEqual(['At most 12:00 h.']);
        type(input, '0:10');
        blur(input);
        expect(heard.refusals).toEqual(['At most 12:00 h.', null, 'At least 0:15 h.']);
        expect(heard.values).toEqual([]);
    });

    it('says the rounding', () => {
        const { view, input, heard } = mountField({ step: 15 });
        type(input, '0:38');
        blur(input);
        expect(input.value).toBe('0:45');
        expect(heard.values).toEqual([45]);
        const line = status(view.container)!;
        expect(line.textContent).toBe('Rounded up to a multiple of 15 min (typed 0:38).');
        expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(line.id);
        type(input, '0:4');
        expect(status(view.container)).toBeNull();
    });

    it('draws no status when the step leaves the reading as it is', () => {
        const { view, input } = mountField({ step: 15 });
        type(input, '0:45');
        blur(input);
        expect(status(view.container)).toBeNull();
    });

    it('empties to null', () => {
        const { input, heard } = mountField({ defaultValue: 90 });
        type(input, '  ');
        blur(input);
        expect(input.value).toBe('');
        expect(heard.values).toEqual([null]);
    });

    it('keeps its own value when uncontrolled', () => {
        const { input, heard } = mountField();
        type(input, '2');
        blur(input);
        expect(input.value).toBe('2:00');
        expect(heard.values).toEqual([120]);
    });

    it('follows a new value from the parent while not focused', () => {
        const { view, input } = mountField({ value: 30 });
        view.rerender(
            <StrictMode>
                <DurationField value={75} />
            </StrictMode>,
        );
        expect(input.value).toBe('1:15');
        view.rerender(
            <StrictMode>
                <DurationField value={null} />
            </StrictMode>,
        );
        expect(input.value).toBe('');
    });

    it('names the unit, appended to a form field label', () => {
        const { container } = render(
            <FormField label="Labour time">
                {(field) => <DurationField {...field.attrs} value={90} />}
            </FormField>,
        );
        const input = screen.getByRole('textbox', { name: 'Labour time hours and minutes' });
        expect(input).toBe(container.querySelector('input'));
        expect(input.getAttribute('aria-describedby')).toBeNull();
    });

    it('names the unit in the description without a labelledby', () => {
        const { input } = mountField({ 'aria-label': 'Labour time' });
        const described = input.getAttribute('aria-describedby')!.split(' ');
        const words = described.map((id) => document.getElementById(id)?.textContent).join(' ');
        expect(words).toBe('hours and minutes');
        expect(input.getAttribute('aria-labelledby')).toBeNull();
    });

    it('binds a form field’s attrs', () => {
        const { container } = render(
            <FormField label="Labour time" hint="Up to twelve hours." error="Too long.">
                {(field) => <DurationField {...field.attrs} value={90} />}
            </FormField>,
        );
        const input = container.querySelector('input')!;
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(container.querySelector('[data-slot="input"]')!.getAttribute('aria-invalid')).toBe(
            'true',
        );
        const described = input.getAttribute('aria-describedby')!.split(' ');
        expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
            'Up to twelve hours.',
            'Too long.',
        ]);
        expect(input.id).toBe(container.querySelector('label')!.getAttribute('for'));
    });

    it('takes a disabled state and fades the box', () => {
        const { view, input } = mountField({ disabled: true });
        expect(input.disabled).toBe(true);
        expect(box(view.container).className).toContain('has-[input:disabled]:opacity-50');
    });

    it('lands className and style on the root and other props on the input', () => {
        const { view, input } = mountField({
            className: 'max-w-40',
            style: { margin: '1px' },
            id: 'labour',
            name: 'labour',
        });
        const root = view.container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-slot')).toBe('duration-field');
        expect(root.className).toContain('max-w-40');
        expect(root.style.margin).toBe('1px');
        expect(input.id).toBe('labour');
        expect(input.name).toBe('');
        expect(
            (view.container.querySelector('input[type="hidden"]') as HTMLInputElement).name,
        ).toBe('labour');
        expect(input.className).not.toContain('max-w-40');
    });

    it('runs a consumer handler before its own', () => {
        const seen: (number | null)[][] = [];
        const heard: (number | null)[] = [];
        const { container } = render(
            <DurationField
                onValueChange={(value) => heard.push(value)}
                onBlur={() => seen.push([...heard])}
            />,
        );
        const input = container.querySelector('input')!;
        type(input, '1:30');
        blur(input);
        expect(seen).toEqual([[]]);
        expect(heard).toEqual([90]);
    });

    it('takes its wording from the label contract', () => {
        function Host() {
            const [value, setValue] = useState<number | null>(30);
            return <DurationField value={value} onValueChange={setValue} />;
        }
        const { container } = render(
            <UiLabelsProvider
                labels={{
                    durationFieldUnitShort: 'Std.',
                    durationFieldReading: '= {duration} Std.',
                }}
            >
                <Host />
            </UiLabelsProvider>,
        );
        expect(unit(container).textContent).toBe('Std.');
        type(container.querySelector('input')!, '1,5');
        expect(unit(container).textContent).toBe('= 1:30 Std.');
    });

    it('draws the field box in tabular figures, the text at the end', () => {
        const { view, input } = mountField();
        expect(box(view.container).className).toContain('tabular-nums');
        expect(box(view.container).className).toContain('focus-within:ring-2');
        expect(input.className).toContain('text-end');
    });

    it('never commits on a blur or an Enter with nothing typed', () => {
        const { view, input, heard, rerender } = mountField({ value: 38, step: 15, max: 30 });
        act(() => {
            fireEvent.focus(input);
            fireEvent.keyDown(input, { key: 'Enter' });
            fireEvent.blur(input);
        });
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual([]);
        expect(input.value).toBe('0:38');
        expect(status(view.container)).toBeNull();
        expect(input.getAttribute('aria-invalid')).toBeNull();
        rerender({ readOnly: true });
        act(() => {
            fireEvent.focus(input);
            fireEvent.blur(input);
        });
        expect(heard.values).toEqual([]);
    });

    it('shows a new value from the parent while focused and not typed in', () => {
        const { input, heard, rerender } = mountField({ value: 30 });
        act(() => {
            fireEvent.focus(input);
        });
        rerender({ value: 75 });
        expect(input.value).toBe('1:15');
        blur(input);
        expect(heard.values).toEqual([]);
    });

    it('drops typed text for a reset from the parent, with focus in it, and writes nothing', () => {
        vi.useFakeTimers();
        try {
            const { view, input, heard, rerender } = mountField({ value: 30 });
            type(input, '1,5');
            rerender({ value: 75 });
            expect(input.value).toBe('1:15');
            act(() => {
                vi.advanceTimersByTime(800);
            });
            expect(view.container.querySelector('[role="status"]')!.textContent).toBe('');
            blur(input);
            expect(heard.values).toEqual([]);
            expect(input.value).toBe('1:15');
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps typed text over an echo of its own last write', () => {
        const { input, heard, rerender } = mountField({ value: 30 });
        type(input, '2');
        blur(input);
        expect(heard.values).toEqual([120]);
        type(input, '3');
        rerender({ value: 120 });
        expect(input.value).toBe('3');
        blur(input);
        expect(heard.values).toEqual([120, 180]);
    });

    it('drops typed text for a reset to its own earlier write once the parent gave another', () => {
        const { input, heard, rerender } = mountField({ value: 30 });
        type(input, '2');
        blur(input);
        expect(heard.values).toEqual([120]);
        rerender({ value: 75 });
        expect(input.value).toBe('1:15');
        type(input, '3');
        rerender({ value: 120 });
        expect(input.value).toBe('2:00');
        blur(input);
        expect(heard.values).toEqual([120]);
        expect(input.value).toBe('2:00');
    });

    it('posts through a form named by the form attribute', () => {
        const view = render(
            <>
                <form id="elsewhere" />
                <DurationField value={45} name="outside" form="elsewhere" />
            </>,
        );
        const form = view.container.querySelector('form')!;
        const hidden = view.container.querySelector<HTMLInputElement>('input[type="hidden"]')!;
        const input = view.container.querySelector<HTMLInputElement>('input:not([type="hidden"])')!;
        expect(hidden.form).toBe(form);
        expect(input.form).toBe(form);
        expect(new FormData(form).get('outside')).toBe('45');
    });

    it('clears a refusal when the parent gives a new value, and on unmount', () => {
        const { view, input, heard, rerender } = mountField({ value: 30 });
        type(input, 'soon');
        blur(input);
        expect(heard.refusals).toHaveLength(1);
        rerender({ value: 120 });
        expect(input.value).toBe('2:00');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(box(view.container).getAttribute('aria-invalid')).toBeNull();
        expect(heard.refusals).toHaveLength(2);
        expect(heard.refusals.at(-1)).toBeNull();
        type(input, 'soon');
        blur(input);
        view.unmount();
        expect(heard.refusals).toHaveLength(4);
        expect(heard.refusals.at(-1)).toBeNull();
    });

    it('posts the minutes and blocks a submit while it refuses', () => {
        const submitted: (string | null)[] = [];
        function Host() {
            const [value, setValue] = useState<number | null>(90);
            return (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        submitted.push(new FormData(event.currentTarget).get('labour') as string);
                    }}
                >
                    <DurationField name="labour" value={value} onValueChange={setValue} />
                </form>
            );
        }
        const { container } = render(<Host />);
        const form = container.querySelector('form')!;
        const input = container.querySelector('input:not([type="hidden"])') as HTMLInputElement;
        act(() => form.requestSubmit());
        expect(submitted).toEqual(['90']);
        type(input, 'soon');
        act(() => {
            fireEvent.keyDown(input, { key: 'Enter' });
        });
        expect(input.validity.valid).toBe(false);
        expect(form.checkValidity()).toBe(false);
        act(() => form.requestSubmit());
        expect(submitted).toEqual(['90']);
        type(input, '1:45');
        act(() => {
            fireEvent.keyDown(input, { key: 'Enter' });
        });
        expect(input.validity.valid).toBe(true);
        act(() => form.requestSubmit());
        expect(submitted).toEqual(['90', '105']);
        type(input, '');
        blur(input);
        act(() => form.requestSubmit());
        expect(submitted.at(-1)).toBe('');
    });

    it('draws an unusable value as empty and warns, never throws', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            for (const value of [90.5, -5]) {
                expect(mountField({ value }).input.value).toBe('');
                cleanup();
            }
            expect(warn.mock.calls.flat().join(' ')).toContain('value');
        } finally {
            warn.mockRestore();
        }
    });

    it('says a rounding and a reading through one live region', () => {
        vi.useFakeTimers();
        try {
            const { view, input } = mountField({ step: 15 });
            const regions = view.container.querySelectorAll('[role="status"]');
            expect(regions).toHaveLength(1);
            const region = regions[0]!;
            expect(region.getAttribute('aria-live')).toBe('polite');
            expect(region.textContent).toBe('');
            type(input, '1,5');
            expect(region.textContent).toBe('');
            act(() => {
                vi.advanceTimersByTime(800);
            });
            expect(region.textContent).toBe('= 1:30 h');
            type(input, '0:38');
            expect(region.textContent).toBe('');
            blur(input);
            expect(region.textContent).toBe('Rounded up to a multiple of 15 min (typed 0:38).');
            act(() => {
                vi.advanceTimersByTime(800);
            });
            expect(region.textContent).toBe('Rounded up to a multiple of 15 min (typed 0:38).');
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('DurationField types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no inputMode or autoComplete, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof DurationField>[0]>[] = [
            // @ts-expect-error — the input writes its own `inputMode`
            { inputMode: 'text' },
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
        ];
        expect(written).toHaveLength(2);
    });
});
