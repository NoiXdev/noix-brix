import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MoneyFieldView } from './MoneyFieldView';

afterEach(cleanup);

describe('the money field page', () => {
    it('renders its sections', () => {
        const { container } = render(<MoneyFieldView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Refused');
        expect(text).toContain('A price in a form');
        expect(text).toContain('Price: 123450 minor units');
    });

    it('draws each locale, writes a typed amount and refuses a negative', () => {
        const { container } = render(<MoneyFieldView />);
        const [price, pound, credit] = Array.from(container.querySelectorAll('input'));
        expect(price!.value).toBe('1.234,50');
        expect(pound!.value).toBe('49.99');
        expect(credit!.value).toBe('−12,00');
        act(() => {
            fireEvent.focus(price!);
            fireEvent.change(price!, { target: { value: '99.5' } });
            fireEvent.blur(price!);
        });
        expect(price!.value).toBe('99,50');
        expect(container.textContent).toContain('Price: 9950 minor units');
        act(() => {
            fireEvent.focus(price!);
            fireEvent.change(price!, { target: { value: '-3' } });
            fireEvent.blur(price!);
        });
        expect(container.textContent).toContain('The amount cannot be negative.');
    });
});
