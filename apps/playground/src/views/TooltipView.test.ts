import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TooltipView from './TooltipView.vue';

enableAutoUnmount(afterEach);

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
    vi.unstubAllGlobals();
});

describe('the tooltip page', () => {
    it('renders its four sections and the family it takes its facts from', async () => {
        const page = mount(TooltipView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('tooltip');
        const text = page.text();
        expect(text).toContain('A name, a shortcut and a truncated value');
        expect(text).toContain('Disabled, driven from outside, and with no wait');
        expect(text).toContain('A hint on the button beside a field');
        expect(text).toContain('Inside a dialog, and inside a scrolling panel');
        expect(text).toContain('Only when cut');
        expect(text).toContain('Explaining an unavailable action');
    });

    it('gives the cut title a tab stop and its name, and leaves the one that fits alone', async () => {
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
            mount(TooltipView, { attachTo: document.body });
            await flushPromises();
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

    it('keeps the unavailable action focusable and refuses the press', async () => {
        const page = mount(TooltipView, { attachTo: document.body });
        await flushPromises();
        const fit = page.findAll('button').find((b) => b.text() === 'Fit the new wheel')!;
        expect(fit.attributes('aria-disabled')).toBe('true');
        expect(fit.attributes('disabled')).toBeUndefined();
        await fit.trigger('click');
        expect(page.text()).toContain('The part is not on the shelf.');
    });

    it('draws no tooltip at rest, and four of them open when they are pinned', async () => {
        const page = mount(TooltipView, { attachTo: document.body });
        await flushPromises();
        expect(document.querySelectorAll('[data-slot="tooltip"]')).toHaveLength(0);

        const show = page.findAll('button').find((b) => b.text() === 'Show them open')!;
        await show.trigger('click');
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const sides = [...document.querySelectorAll('[data-slot="tooltip"]')].map((el) =>
            el.getAttribute('data-side'),
        );
        expect(sides.sort()).toEqual(['bottom', 'left', 'right', 'top']);
    });
});
