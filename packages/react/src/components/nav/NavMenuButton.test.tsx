import { createRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavMenuButton } from './NavMenuButton';

afterEach(cleanup);

function description(button: Element): string {
    return (button.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? `#${id}`)
        .join(' ');
}

describe('NavMenuButton', () => {
    it('names the menu button with the waiting count', () => {
        const button = render(<NavMenuButton waiting={3} />).container.querySelector('button')!;
        expect(button.getAttribute('aria-label')).toBe('Menu');
        expect(description(button)).toBe('3 waiting');
        expect(button.getAttribute('type')).toBe('button');
        const dot = button.querySelector('span[aria-hidden="true"]')!;
        expect(dot.getAttribute('class')!.split(' ')).toEqual(
            expect.arrayContaining(['bg-destructive', 'ring-background', 'size-2']),
        );
    });

    it('is named Menu and draws no dot when nothing waits', () => {
        for (const waiting of [undefined, 0, -1, Number.NaN]) {
            const button = render(<NavMenuButton waiting={waiting} />).container.querySelector(
                'button',
            )!;
            expect(button.getAttribute('aria-label')).toBe('Menu');
            expect(button.getAttribute('aria-describedby')).toBeNull();
            expect(button.querySelector('span[aria-hidden="true"]')).toBeNull();
            cleanup();
        }
    });

    it('hands props, listeners and the ref to the button', () => {
        const click = vi.fn();
        const ref = createRef<HTMLButtonElement>();
        const { container } = render(
            <NavMenuButton ref={ref} aria-expanded={false} onClick={click} />,
        );
        const button = container.querySelector('button')!;
        fireEvent.click(button);
        expect(click).toHaveBeenCalledTimes(1);
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(ref.current).toBe(button);
    });

    // Fails if: a consumer's name replaces what waits, or the component's name replaces the
    // consumer's; the Vue button behaves the same.
    it('keeps a consumer’s name and description beside what waits', () => {
        render(
            <>
                <span id="hint">Opens the menu</span>
                <NavMenuButton waiting={3} aria-label="Workshop menu" aria-describedby="hint" />
            </>,
        );
        const button = document.querySelector('button')!;
        expect(button.getAttribute('aria-label')).toBe('Workshop menu');
        expect(description(button)).toBe('Opens the menu 3 waiting');
    });
});
