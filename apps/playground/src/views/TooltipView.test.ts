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
