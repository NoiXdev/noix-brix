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
        expect(button.getAttribute('aria-label')).toBe('Menu, 3 waiting');
        expect(button.hasAttribute('aria-describedby')).toBe(false);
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
    it('appends what waits to a consumer’s name and keeps their description', () => {
        render(
            <>
                <span id="hint">Opens the menu</span>
                <NavMenuButton waiting={3} aria-label="Workshop menu" aria-describedby="hint" />
            </>,
        );
        const button = document.querySelector('button')!;
        expect(button.getAttribute('aria-label')).toBe('Workshop menu, 3 waiting');
        expect(description(button)).toBe('Opens the menu');
    });

    // Fails if: a consumer's data-slot replaces the button's own; the Vue button keeps it too.
    it('keeps the button’s own slot', () => {
        const button = render(<NavMenuButton data-slot="x" />).container.querySelector('button')!;
        expect(button.getAttribute('data-slot')).toBe('button');
    });
});

describe('NavMenuButton types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof NavMenuButton>[0]>[] = [
            // @ts-expect-error — the button is given `type="button"` after a consumer's props
            { type: 'submit' },
        ];
        expect(written).toHaveLength(1);
    });
});
