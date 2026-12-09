import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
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

const box = (container: HTMLElement) =>
    container.querySelector('[data-slot="input"]') as HTMLElement;
const order = (container: HTMLElement) =>
    Array.from(box(container).children).map(
        (child) => child.getAttribute('data-slot') ?? child.className,
    );

describe('MoneyField', () => {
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
        expect(input.name).toBe('price');
        expect(input.disabled).toBe(true);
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
