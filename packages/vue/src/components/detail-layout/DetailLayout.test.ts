import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import DetailLayout from './DetailLayout.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

/** `matchMedia` answering every width query with `wide`. */
function stubMedia(wide: boolean): void {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches: wide,
            media,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
}

const slots = {
    nav: () => h('nav', { 'aria-label': 'On this page' }, 'Contact'),
    default: () => h('section', 'Mara Linden'),
};

describe('DetailLayout', () => {
    it('keeps the nav before the main in the DOM', () => {
        for (const wide of [true, false]) {
            stubMedia(wide);
            const wrapper = mount(DetailLayout, { slots });
            const children = [...wrapper.element.children].map((child) =>
                child.getAttribute('data-slot'),
            );
            expect(children).toEqual(['detail-layout-nav', 'detail-layout-main']);
            wrapper.unmount();
        }
    });

    it('renders one branch', () => {
        stubMedia(true);
        const wide = mount(DetailLayout, { slots });
        expect(wide.classes()).toEqual(
            expect.arrayContaining(['grid', 'grid-cols-[200px_minmax(0,1fr)]', 'gap-7']),
        );
        expect(wide.findAll('[data-slot="detail-layout-nav"]')).toHaveLength(1);
        wide.unmount();

        stubMedia(false);
        const narrow = mount(DetailLayout, { slots });
        expect(narrow.classes()).toEqual(['grid', 'grid-cols-[minmax(0,1fr)]', 'gap-4']);
        expect(narrow.findAll('[data-slot="detail-layout-nav"]')).toHaveLength(1);
    });

    it('sticks the nav column only when wide', () => {
        stubMedia(true);
        const wide = mount(DetailLayout, { slots });
        expect(wide.get('[data-slot="detail-layout-nav"]').classes()).toContain('sticky');
        expect(wide.get('[data-slot="detail-layout-nav"]').classes()).toContain(
            'top-[calc(var(--brix-frame-bar-height,0px)+8px)]',
        );
        wide.unmount();

        stubMedia(false);
        const narrow = mount(DetailLayout, { slots });
        expect(narrow.get('[data-slot="detail-layout-nav"]').classes()).not.toContain('sticky');
    });

    it('stacks below the breakpoint it is given', () => {
        const matchMedia = vi.fn((media: string) => ({
            matches: false,
            media,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        }));
        vi.stubGlobal('matchMedia', matchMedia);
        mount(DetailLayout, { props: { stackBelow: 'md' }, slots });
        expect(matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
    });

    it('draws no nav column without a nav, and takes a class on the root', () => {
        stubMedia(true);
        const wrapper = mount(DetailLayout, {
            attrs: { class: 'px-4' },
            slots: { default: () => 'Mara Linden' },
        });
        expect(wrapper.find('[data-slot="detail-layout-nav"]').exists()).toBe(false);
        expect(wrapper.attributes('data-slot')).toBe('detail-layout');
        expect(wrapper.classes()).toContain('px-4');
        expect(wrapper.get('[data-slot="detail-layout-main"]').classes()).toEqual(['min-w-0']);
    });
    it('draws no nav column for a slot that renders nothing', () => {
        stubMedia(true);
        const wrapper = mount(DetailLayout, {
            slots: { nav: () => [], default: () => h('section', 'Mara Linden') },
        });
        expect(wrapper.find('[data-slot="detail-layout-nav"]').exists()).toBe(false);
    });

    it('keeps the stacked column from growing past the page', () => {
        stubMedia(false);
        const wrapper = mount(DetailLayout, { slots });
        expect(wrapper.classes()).toContain('grid-cols-[minmax(0,1fr)]');
        expect(wrapper.get('[data-slot="detail-layout-nav"]').classes()).toContain('min-w-0');
    });
});
