import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import { MoneyField } from './MoneyField';
import type { MoneyFieldProps } from './MoneyField';

afterEach(() => {
    cleanup();
    document.documentElement.lang = '';
});

interface Heard {
    values: (number | null)[];
    refusals: (string | null)[];
}

function mountField(props: Partial<MoneyFieldProps> = {}) {
    const heard: Heard = { values: [], refusals: [] };
    const view = render(
        <StrictMode>
            <MoneyField
                currency="EUR"
                locale="de-DE"
                onValueChange={(value) => heard.values.push(value)}
                onRefusalChange={(message) => heard.refusals.push(message)}
                {...props}
            />
        </StrictMode>,
    );
    const input = view.container.querySelector('input:not([type="hidden"])') as HTMLInputElement;
    /** Renders the field again with other props, as a parent's new value. */
    const rerender = (next: Partial<MoneyFieldProps>) =>
        view.rerender(
            <StrictMode>
                <MoneyField
                    currency="EUR"
                    locale="de-DE"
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

const box = (container: HTMLElement) =>
    container.querySelector('[data-slot="input"]') as HTMLElement;
const order = (container: HTMLElement) =>
    Array.from(box(container).children).map(
        (child) => child.getAttribute('data-slot') ?? child.className,
    );

describe('MoneyField', () => {
    it('keeps its one column within the space it is given', () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { container } = render(<MoneyField currency="EUR" aria-label="Deposit" />);
        expect((container.firstElementChild as HTMLElement).classList).toContain(
            'grid-cols-[minmax(0,1fr)]',
        );
    });

    it('is on the root barrel', () => {
        expect(barrel.MoneyField).toBe(MoneyField);
    });

    it('is a decimal text input', () => {
        const { input } = mountField();
        expect(input.getAttribute('type')).toBe('text');
        expect(input.getAttribute('inputmode')).toBe('decimal');
        expect(input.getAttribute('role')).toBeNull();
        expect(input.getAttribute('data-slot')).toBe('money-field-input');
    });

    it('right-aligns in tabular figures', () => {
        const { view, input } = mountField();
        expect(box(view.container).className).toContain('tabular-nums');
        expect(input.className).toContain('text-end');
    });

    it('formats on blur and not while typing', () => {
        const { input, heard } = mountField({ value: null });
        type(input, '1234.5');
        expect(input.value).toBe('1234.5');
        expect(heard.values).toEqual([]);
        blur(input);
        expect(input.value).toBe('1.234,50');
        expect(heard.values).toEqual([123450]);
    });

    it('formats on Enter', () => {
        const { input, heard } = mountField();
        type(input, '12,5');
        act(() => {
            fireEvent.keyDown(input, { key: 'Enter' });
        });
        expect(input.value).toBe('12,50');
        expect(heard.values).toEqual([1250]);
    });

    it('places the symbol where the locale does', () => {
        const de = mountField({ value: 1250 });
        expect(order(de.view.container)).toEqual([
            'money-field-input',
            'money-field-symbol',
            'sr-only',
        ]);
        const symbol = de.view.container.querySelector('[data-slot="money-field-symbol"]')!;
        expect(symbol.textContent).toBe('€');
        expect(symbol.getAttribute('aria-hidden')).toBe('true');
        cleanup();
        const gb = mountField({ value: 1250, locale: 'en-GB', currency: 'GBP' });
        expect(order(gb.view.container)).toEqual([
            'money-field-symbol',
            'money-field-input',
            'sr-only',
        ]);
        expect(gb.input.value).toBe('12.50');
    });

    it('takes the locale from the document when none is given', () => {
        document.documentElement.lang = 'en-GB';
        const { input } = mountField({ value: 123450, locale: undefined });
        expect(input.value).toBe('1,234.50');
    });

    it('keeps refused text: unreadable', () => {
        const { view, input, heard } = mountField({ defaultValue: 500 });
        type(input, '12,3,4');
        blur(input);
        expect(input.value).toBe('12,3,4');
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.']);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(box(view.container).getAttribute('aria-invalid')).toBe('true');
        type(input, '12,3');
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.', null]);
    });

    it('keeps refused text: a negative without allowNegative', () => {
        const { input, heard } = mountField({ defaultValue: 500 });
        type(input, '-5,00');
        blur(input);
        expect(input.value).toBe('-5,00');
        expect(heard.refusals).toEqual(['The amount cannot be negative.']);
        expect(heard.values).toEqual([]);
    });

    it('keeps refused text: over max and under min', () => {
        const { input, heard } = mountField({ defaultValue: 500, max: 50000, min: 100 });
        type(input, '600');
        blur(input);
        expect(input.value).toBe('600');
        expect(heard.refusals).toEqual(['At most 500,00 €.']);
        type(input, '0,50');
        blur(input);
        expect(heard.refusals).toEqual(['At most 500,00 €.', null, 'At least 1,00 €.']);
        expect(heard.values).toEqual([]);
    });

    it('takes a credit with allowNegative and writes a true minus sign', () => {
        const { input, heard } = mountField({ allowNegative: true });
        type(input, '-12');
        blur(input);
        expect(input.value).toBe('−12,00');
        expect(heard.values).toEqual([-1200]);
    });

    it('takes the minor digits from the currency', () => {
        const { input, heard } = mountField({ currency: 'JPY', locale: 'ja-JP' });
        type(input, '1500');
        blur(input);
        expect(input.value).toBe('1,500');
        expect(heard.values).toEqual([1500]);
    });

    it('names the currency', () => {
        render(
            <FormField label="Price">
                {(field) => (
                    <MoneyField {...field.attrs} currency="EUR" locale="de-DE" value={1250} />
                )}
            </FormField>,
        );
        expect(screen.getByRole('textbox', { name: 'Price Euro' })).toBeTruthy();
    });

    it('names the currency in the description without a labelledby', () => {
        const { input } = mountField({ 'aria-label': 'Price' });
        const described = input.getAttribute('aria-describedby')!.split(' ');
        expect(described.map((id) => document.getElementById(id)?.textContent).join(' ')).toBe(
            'Euro',
        );
    });

    it('empties to null', () => {
        const { input, heard } = mountField({ defaultValue: 1250 });
        type(input, ' ');
        blur(input);
        expect(input.value).toBe('');
        expect(heard.values).toEqual([null]);
    });

    it('binds a form field’s attrs', () => {
        const { container } = render(
            <FormField label="Price" hint="Including tax." error="Too high.">
                {(field) => (
                    <MoneyField {...field.attrs} currency="EUR" locale="de-DE" value={1250} />
                )}
            </FormField>,
        );
        const input = container.querySelector('input')!;
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(box(container).getAttribute('aria-invalid')).toBe('true');
        const described = input.getAttribute('aria-describedby')!.split(' ');
        expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
            'Including tax.',
            'Too high.',
        ]);
        expect(input.id).toBe(container.querySelector('label')!.getAttribute('for'));
    });

    it('lands className on the root and other props on the input', () => {
        const { view, input } = mountField({
            className: 'max-w-40',
            name: 'price',
            disabled: true,
        });
        const root = view.container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-slot')).toBe('money-field');
        expect(root.className).toContain('max-w-40');
        expect(input.name).toBe('');
        const hidden = view.container.querySelector('input[type="hidden"]') as HTMLInputElement;
        expect(hidden.name).toBe('price');
        expect(input.disabled).toBe(true);
    });

    it('never commits on a blur or an Enter with nothing typed', () => {
        const { input, heard, rerender } = mountField({ value: 100000, max: 50000 });
        act(() => {
            fireEvent.focus(input);
            fireEvent.keyDown(input, { key: 'Enter' });
            fireEvent.blur(input);
        });
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual([]);
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(input.value).toBe('1.000,00');
        rerender({ readOnly: true });
        act(() => {
            fireEvent.focus(input);
            fireEvent.blur(input);
        });
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual([]);
    });

    it('shows a new value from the parent while focused and not typed in', () => {
        const { input, heard, rerender } = mountField({ value: 100000 });
        act(() => {
            fireEvent.focus(input);
        });
        rerender({ value: 250000 });
        expect(input.value).toBe('2.500,00');
        blur(input);
        expect(heard.values).toEqual([]);
    });

    it('drops typed text for a reset from the parent, with focus in it, and writes nothing', () => {
        const { input, heard, rerender } = mountField({ value: 100000 });
        type(input, '12');
        rerender({ value: 250000 });
        expect(input.value).toBe('2.500,00');
        blur(input);
        expect(heard.values).toEqual([]);
        expect(input.value).toBe('2.500,00');
    });

    it('keeps typed text over an echo of its own last write', () => {
        const { input, heard, rerender } = mountField({ value: 100000 });
        type(input, '12');
        blur(input);
        expect(heard.values).toEqual([1200]);
        type(input, '13');
        rerender({ value: 1200 });
        expect(input.value).toBe('13');
        blur(input);
        expect(heard.values).toEqual([1200, 1300]);
    });

    it('drops typed text for a reset to its own earlier write once the parent gave another', () => {
        const { input, heard, rerender } = mountField({ value: 100000 });
        type(input, '12');
        blur(input);
        expect(heard.values).toEqual([1200]);
        rerender({ value: 250000 });
        expect(input.value).toBe('2.500,00');
        type(input, '13');
        rerender({ value: 1200 });
        expect(input.value).toBe('12,00');
        blur(input);
        expect(heard.values).toEqual([1200]);
        expect(input.value).toBe('12,00');
    });

    it('posts through a form named by the form attribute', () => {
        const view = render(
            <>
                <form id="elsewhere" />
                <MoneyField
                    currency="EUR"
                    locale="de-DE"
                    value={2990}
                    name="outside"
                    form="elsewhere"
                />
            </>,
        );
        const form = view.container.querySelector('form')!;
        const hidden = view.container.querySelector<HTMLInputElement>('input[type="hidden"]')!;
        const input = view.container.querySelector<HTMLInputElement>('input:not([type="hidden"])')!;
        expect(hidden.form).toBe(form);
        expect(input.form).toBe(form);
        expect(new FormData(form).get('outside')).toBe('2990');
    });

    it('clears a refusal when the parent gives a new value, and on unmount', () => {
        const { view, input, heard, rerender } = mountField({ value: 500 });
        type(input, 'abc');
        blur(input);
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.']);
        rerender({ value: 7700 });
        expect(input.value).toBe('77,00');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(box(view.container).getAttribute('aria-invalid')).toBeNull();
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.', null]);
        type(input, 'abc');
        blur(input);
        view.unmount();
        expect(heard.refusals).toEqual([
            'Type an amount such as 12,50.',
            null,
            'Type an amount such as 12,50.',
            null,
        ]);
    });

    it('posts the minor units and blocks a submit while it refuses', () => {
        const submitted: (string | null)[] = [];
        function Host() {
            const [value, setValue] = useState<number | null>(2990);
            return (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        submitted.push(new FormData(event.currentTarget).get('price') as string);
                    }}
                >
                    <MoneyField
                        currency="EUR"
                        locale="de-DE"
                        name="price"
                        value={value}
                        onValueChange={setValue}
                    />
                </form>
            );
        }
        const { container } = render(<Host />);
        const form = container.querySelector('form')!;
        const input = container.querySelector('input:not([type="hidden"])') as HTMLInputElement;
        expect(input.name).toBe('');
        act(() => form.requestSubmit());
        expect(submitted).toEqual(['2990']);
        type(input, '35,0O');
        act(() => {
            fireEvent.keyDown(input, { key: 'Enter' });
        });
        expect(input.validity.valid).toBe(false);
        expect(input.validationMessage).toBe('Type an amount such as 12,50.');
        expect(form.checkValidity()).toBe(false);
        act(() => form.requestSubmit());
        expect(submitted).toEqual(['2990']);
        type(input, '35');
        act(() => {
            fireEvent.keyDown(input, { key: 'Enter' });
        });
        expect(input.validity.valid).toBe(true);
        act(() => form.requestSubmit());
        expect(submitted).toEqual(['2990', '3500']);
        type(input, '');
        blur(input);
        act(() => form.requestSubmit());
        expect(submitted.at(-1)).toBe('');
    });

    it('draws an unusable value as empty and warns, never throws', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            expect(mountField({ value: 19.99 * 100 }).input.value).toBe('');
            expect(warn.mock.calls.flat().join(' ')).toContain('value');
            expect(mountField({ value: 1250, currency: '' }).input.value).toBe('');
            expect(warn.mock.calls.flat().join(' ')).toContain('currency');
            expect(mountField({ value: 1250, currency: 'EURO' }).input.value).toBe('');
        } finally {
            warn.mockRestore();
        }
    });

    it('carries the minor digits the standard gives, or the backend stores', () => {
        expect(mountField({ value: 1500000, currency: 'HUF' }).input.value).toBe('15.000,00');
        const stored = mountField({ defaultValue: 15000, currency: 'HUF', fractionDigits: 0 });
        expect(stored.input.value).toBe('15.000');
        type(stored.input, '20000');
        blur(stored.input);
        expect(stored.heard.values).toEqual([20000]);
    });

    it('reads its own text in a locale with digits of its own', () => {
        for (const locale of ['ar-EG', 'fa', 'bn', 'my']) {
            const { input, heard } = mountField({ value: 123450, locale });
            const shown = input.value;
            type(input, shown);
            blur(input);
            expect(heard.refusals, locale).toEqual([]);
            expect(input.value, locale).toBe(shown);
            cleanup();
        }
    });

    it('takes a disabled state and fades the box', () => {
        const { view, input } = mountField({ value: 1250, disabled: true });
        expect(input.disabled).toBe(true);
        expect(box(view.container).className).toContain('has-[input:disabled]:opacity-50');
    });

    it('follows a new value from the parent while not focused', () => {
        const { input, rerender } = mountField({ value: 1250 });
        rerender({ value: 9900 });
        expect(input.value).toBe('99,00');
    });

    it('runs a consumer handler before its own', () => {
        const seen: (number | null)[][] = [];
        const heard: (number | null)[] = [];
        const { container } = render(
            <MoneyField
                currency="EUR"
                locale="de-DE"
                onValueChange={(value) => heard.push(value)}
                onBlur={() => seen.push([...heard])}
            />,
        );
        const input = container.querySelector('input')!;
        type(input, '5');
        blur(input);
        expect(seen).toEqual([[]]);
        expect(heard).toEqual([500]);
    });
});

describe('MoneyField types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no inputMode or autoComplete, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof MoneyField>[0]>[] = [
            // @ts-expect-error — the input writes its own `inputMode`
            { inputMode: 'text' },
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
        ];
        expect(written).toHaveLength(2);
    });
});
