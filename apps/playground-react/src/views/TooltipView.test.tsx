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
