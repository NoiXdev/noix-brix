import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PinFieldView } from './PinFieldView';

afterEach(cleanup);

describe('the PIN field page', () => {
    it('renders its sections and records a completed code', () => {
        const { container } = render(<PinFieldView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Interactive and read-only, side by side');
        expect(text).toContain('Disabled');
        expect(text).toContain('A PIN in a form');
        expect(text).toContain('Last completed code: none yet');
        // Three read-only rows, the disabled one, and the four drawn boxes of the stored PIN.
        expect(container.querySelectorAll('[data-pin-box]').length).toBe(6 * 3 + 6 + 4);

        // The first field holds "48"; four more digits complete it.
        const group = container.querySelector<HTMLElement>('[role="group"]')!;
        const firstBox = group.querySelectorAll('input')[2]!;
        fireEvent.paste(firstBox, { clipboardData: { getData: () => '1357' } });
        expect(container.textContent).toContain('Last completed code: 481357');
    });

    it('takes the stored PIN in one input and fills a one-time code from the first box', () => {
        const { container } = render(<PinFieldView />);
        expect(container.textContent).toContain('A stored PIN, and a one-time code');
        const lock = container.querySelector<HTMLInputElement>(
            'input[autocomplete="current-password"]',
        )!;
        expect(lock.getAttribute('maxlength')).toBe('4');
        expect(container.querySelector(`label[for="${lock.id}"]`)?.textContent).toBe(
            'Bench lock PIN',
        );
        fireEvent.input(lock, { target: { value: '4821' } });
        expect(container.textContent).toContain('Lock PIN entered: ••••');
        const first = container.querySelector<HTMLInputElement>(
            'input[autocomplete="one-time-code"]',
        )!;
        fireEvent.input(first, { target: { value: '730214' } });
        expect(first.value).toBe('7');
    });

    it('draws a PIN field inside a form field with one label, named by the field', () => {
        const { container } = render(<PinFieldView />);
        const label = [...container.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Workshop PIN'),
        )!;
        const first = document.getElementById(label.htmlFor)!;
        expect(first.getAttribute('aria-invalid')).toBe('true');
        expect(first.closest('[role="group"]')!.getAttribute('aria-labelledby')).toBe(label.id);
        expect((container.textContent ?? '').split('Workshop PIN').length - 1).toBe(1);
    });
});
