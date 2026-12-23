import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumericKeypadView } from './NumericKeypadView';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

/** The pad a page section draws, by its name. */
const padNamed = (container: HTMLElement, name: string): HTMLElement =>
    container.querySelector(`[data-slot="numeric-keypad"][aria-label="${name}"]`) as HTMLElement;

function press(pad: HTMLElement, ...keys: string[]): void {
    for (const key of keys)
        fireEvent.click(pad.querySelector(`[data-key="${key}"]`) as HTMLElement);
}

describe('the numeric keypad page', () => {
    it('renders its sections', () => {
        const { container } = render(<NumericKeypadView />);
        for (const title of [
            'The pad alone',
            'A wider pad, and a pad on a card',
            'With a text field',
            'With a PIN field that only shows the value',
            'Not masked',
            'Choosing a PIN and repeating it',
        ])
            expect(container.textContent).toContain(title);
        expect(container.querySelectorAll('[data-slot="numeric-keypad"]').length).toBeGreaterThan(
            5,
        );
    });

    it('signs in at the bench with 2468, and refuses another PIN', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { container } = render(<NumericKeypadView />);
        const pad = padNamed(container, 'Mechanic PIN pad');
        press(pad, '1', '1', '1', '1', 'submit');
        expect(pad.getAttribute('aria-busy')).toBe('true');
        act(() => vi.advanceTimersByTime(800));
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Wrong PIN. Try again.',
        );
        press(pad, '2', '4', '6', '8', 'submit');
        act(() => vi.advanceTimersByTime(800));
        expect(container.textContent).toContain('Signed in.');
        expect(container.querySelector('[role="alert"]')).toBeNull();
    });

    it('refuses a job that is not on the bench through the field', () => {
        const { container } = render(<NumericKeypadView />);
        const field = container.querySelector<HTMLInputElement>('input[inputmode="none"]')!;
        const pad = container.querySelector<HTMLElement>(
            '[data-slot="numeric-keypad"][aria-labelledby]',
        )!;
        expect(pad.getAttribute('aria-labelledby')).toBe(
            container.querySelector(`label[for="${field.id}"]`)?.id,
        );
        press(pad, '1', '0', '9', '9', 'submit');
        expect(field.value).toBe('1099');
        expect(container.textContent).toContain('No job 1099 on the bench.');
        expect(field.getAttribute('aria-invalid')).toBe('true');
    });

    it('chooses a PIN, refuses a different repeat, and matches the same one', () => {
        const { container } = render(<NumericKeypadView />);
        const pad = padNamed(container, 'New PIN pad');
        press(pad, '4', '8', '2', '1', 'submit');
        expect(container.textContent).toContain('Repeat the PIN');
        expect(document.activeElement?.textContent).toBe('Repeat the PIN');
        press(pad, '1', '1', '1', '1', 'submit');
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'The PINs do not match. Enter the PIN again.',
        );
        press(pad, '4', '8', '2', '1', 'submit');
        expect(container.textContent).toContain('The PINs match');
    });
});
