import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, provide, ref } from 'vue';
import { NAV_COLLAPSED, NAV_COUNT_CAP } from '../nav/navRegistry';
import TreeNav from './TreeNav.vue';
import TreeNavSection from './TreeNavSection.vue';
import type { TreeNavRow } from './types';

const Glyph = defineComponent({ render: () => h('svg') });

const FRONT_DESK: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: '/mail/inbox', count: 12, icon: Glyph },
    { key: 'suppliers', label: 'Suppliers', to: '/mail/suppliers', icon: Glyph },
    {
        key: 'tyres',
        parentKey: 'suppliers',
        label: 'Tyres',
        to: '/mail/tyres',
        count: 3,
        countTone: 'danger',
    },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function draw(
    props: Record<string, unknown> = {},
    rail = false,
    rows: TreeNavRow[] = FRONT_DESK,
    cap?: number,
) {
    const shut = ref(false);
    const Host = defineComponent({
        setup() {
            provide(NAV_COLLAPSED, ref(rail));
            if (cap !== undefined) provide(NAV_COUNT_CAP, ref(cap));
            return () =>
                h(
                    TreeNavSection,
                    {
                        title: 'Front desk',
                        ...props,
                        shut: shut.value,
                        'onUpdate:shut': (next: boolean) => {
                            shut.value = next;
                        },
                    },
                    () => h(TreeNav, { rows }),
                );
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    return { wrapper, shut };
}

const q = (selector: string) => document.querySelector<HTMLElement>(selector);

describe('TreeNavSection', () => {
    // Fails if: the heading stops naming its tree, or the band loses the navigation section's look.
    it('draws a heading that names its tree, in a navigation section', () => {
        draw();
        const section = q('[data-slot="nav-section"]')!;
        expect(section).not.toBeNull();
        const head = q('[data-slot="tree-nav-section-head"]')!;
        expect(head.tagName).toBe('DIV');
        const title = q('[data-slot="tree-nav-section-title"]')!;
        expect(title.textContent).toBe('Front desk');
        expect(q('[data-slot="tree-nav"]')!.getAttribute('aria-labelledby')).toBe(title.id);
        expect(q('button')).toBeNull();
        expect(q('[data-slot="tree-nav-section-body"]')!.hidden).toBe(false);
    });

    // Fails if: the collapsible heading is not a disclosure, or a shut section unmounts its tree.
    it('shuts and opens its tree from a collapsible heading, and sums a shut one', async () => {
        const { shut } = draw({ collapsible: true });
        const head = q('[data-slot="tree-nav-section-head"]')!;
        expect(head.tagName).toBe('BUTTON');
        expect(head.getAttribute('aria-expanded')).toBe('true');
        const body = q('[data-slot="tree-nav-section-body"]')!;
        expect(head.getAttribute('aria-controls')).toBe(body.id);
        expect(head.className).toContain('focus-visible:ring-inset');
        expect(q('[data-slot="tree-nav-section-count"]')).toBeNull();
        head.click();
        await nextTick();
        expect(shut.value).toBe(true);
        expect(head.getAttribute('aria-expanded')).toBe('false');
        expect(body.hidden).toBe(true);
        expect(body.querySelector('[data-slot="tree-nav"]')).not.toBeNull();
        const sum = q('[data-slot="tree-nav-section-count"]')!;
        expect(sum.textContent).toBe('15');
        expect(sum.getAttribute('aria-hidden')).toBe('true');
        expect(sum.className).toContain('bg-destructive');
        expect(head.querySelector('.sr-only')!.textContent).toBe('In this section: 15');
        head.click();
        await nextTick();
        expect(body.hidden).toBe(false);
    });

    // Fails if: the rail draws the heading, or the tree has no name there.
    it('draws the band’s separator and a hidden title in the rail', () => {
        draw({ collapsible: true }, true);
        expect(q('[data-slot="tree-nav-section-head"]')).toBeNull();
        expect(q('[data-slot="nav-section-rail-sep"]')).not.toBeNull();
        expect(q('[data-slot="tree-nav"]')!.getAttribute('aria-label')).toBe('Front desk');
        expect(q('[data-slot="tree-nav-section-body"]')!.hidden).toBe(false);
    });

    // Fails if: a shut section's sum outgrows the cap every row pill keeps, or the full figure is lost.
    it('caps a shut section’s sum as the column caps a row, and says the full sum', async () => {
        const many: TreeNavRow[] = [
            { key: 'inbox', label: 'Inbox', count: 1200 },
            { key: 'drafts', label: 'Drafts', count: 40 },
        ];
        draw({ collapsible: true }, false, many);
        q('[data-slot="tree-nav-section-head"]')!.click();
        await nextTick();
        expect(q('[data-slot="tree-nav-section-count"]')!.textContent).toBe('99+');
        expect(
            q('[data-slot="tree-nav-section-head"]')!.querySelector('.sr-only')!.textContent,
        ).toBe('In this section: 1240');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        draw({ collapsible: true }, false, many, 999);
        q('[data-slot="tree-nav-section-head"]')!.click();
        await nextTick();
        expect(q('[data-slot="tree-nav-section-count"]')!.textContent).toBe('999+');
    });
});
