import { createRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavMenuButton } from './NavMenuButton';

afterEach(cleanup);

describe('NavMenuButton', () => {
    it('names the menu button with the waiting count', () => {
        const button = render(<NavMenuButton waiting={3} />).container.querySelector('button')!;
        expect(button.getAttribute('aria-label')).toBe('Menu, 3 waiting');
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
});
