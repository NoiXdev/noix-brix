import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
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
    const input = view.container.querySelector('input') as HTMLInputElement;
    return { view, heard, input };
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
        expect(line.textContent).toBe('Rounded up to the next 15 minutes (typed 0:38).');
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
        expect(input.name).toBe('labour');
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
});
