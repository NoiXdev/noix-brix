import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipView } from './TooltipView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('the tooltip page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<TooltipView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('A name, a shortcut and a truncated value');
        expect(text).toContain('Disabled, driven from outside, and with no wait');
        expect(text).toContain('A hint on the button beside a field');
        expect(text).toContain('Inside a dialog, and inside a scrolling panel');
        expect(text).toContain('Only when cut');
        expect(text).toContain('Explaining an unavailable action');
    });

    it('gives the cut title a tab stop and its name, and leaves the one that fits alone', () => {
        const proto = HTMLElement.prototype;
        const saved = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
        // jsdom lays nothing out: the long title reports more than its box.
        Object.defineProperty(proto, 'scrollWidth', {
            configurable: true,
            get(this: HTMLElement) {
                return this.textContent === 'Front wheel truing and spoke tension check' ? 240 : 0;
            },
        });
        try {
            render(<TooltipView />);
            const [fits, cut] = [
                ...document.querySelectorAll('[data-demo="only-when-cut"] span.truncate'),
            ];
            expect(fits!.hasAttribute('tabindex')).toBe(false);
            expect(fits!.hasAttribute('aria-labelledby')).toBe(false);
            expect(cut!.getAttribute('tabindex')).toBe('0');
            const name = document.getElementById(cut!.getAttribute('aria-labelledby')!);
            expect(name?.textContent).toBe('Front wheel truing and spoke tension check');
        } finally {
            if (saved) Object.defineProperty(proto, 'scrollWidth', saved);
            else Reflect.deleteProperty(proto, 'scrollWidth');
        }
    });

    it('keeps the unavailable action focusable and refuses the press', () => {
        const { getByRole, container } = render(<TooltipView />);
        const fit = getByRole('button', { name: 'Fit the new wheel' });
        expect(fit.getAttribute('aria-disabled')).toBe('true');
        expect(fit.hasAttribute('disabled')).toBe(false);
        fireEvent.click(fit);
        expect(container.textContent).toContain('The part is not on the shelf.');
    });

    it('draws no tooltip at rest, and four of them open when they are pinned', async () => {
        const { getByRole } = render(<TooltipView />);
        expect(document.querySelectorAll('[data-slot="tooltip"]')).toHaveLength(0);

        fireEvent.click(getByRole('button', { name: 'Show them open' }));
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
        const sides = [...document.querySelectorAll('[data-slot="tooltip"]')].map((el) =>
            el.getAttribute('data-side'),
        );
        expect(sides.sort()).toEqual(['bottom', 'left', 'right', 'top']);
    });
});
