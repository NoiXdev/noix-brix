import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { Comment, h } from 'vue';
import FrameCentred from './FrameCentred.vue';

const ROOT = '[data-slot="frame-centred"]';
const BAR = '[data-slot="frame-bar"]';
const COLUMN = '[data-slot="frame-content"]';
const FOOTER = '[data-slot="frame-footer"]';

const full = () =>
    mount(FrameCentred, {
        slots: {
            bar: () => h('p', 'Bar'),
            default: () => h('p', 'Content'),
            footer: () => h('p', 'Footer'),
        },
    });

const el = (wrapper: VueWrapper, selector: string) => wrapper.find(selector).element as HTMLElement;

describe('FrameCentred', () => {
    // Class-name assertions, not measurements: jsdom resolves no sticky, stacking or width.
    it('renders the bar, the column and the footer in order, each with its content', () => {
        // Reddened by: dropping a slot outlet, or reordering the regions.
        const wrapper = full();
        const root = el(wrapper, ROOT);
        expect(root.firstElementChild?.matches(BAR)).toBe(true);
        expect(el(wrapper, BAR).textContent).toBe('Bar');
        expect(el(wrapper, COLUMN).textContent).toBe('Content');
        expect(el(wrapper, FOOTER).textContent).toBe('Footer');
        expect(el(wrapper, BAR).nextElementSibling).toBe(el(wrapper, COLUMN));
        expect(el(wrapper, COLUMN).nextElementSibling).toBe(el(wrapper, FOOTER));
    });

    it('renders no footer element at all when the footer slot is absent', () => {
        // Review Focus 4. Reddened by: rendering the footer wrapper unconditionally.
        const wrapper = mount(FrameCentred, {
            slots: { bar: () => h('p', 'Bar'), default: () => h('p', 'Content') },
        });
        expect(wrapper.find(FOOTER).exists()).toBe(false);
        expect(wrapper.find(BAR).exists()).toBe(true);
        expect(wrapper.find(COLUMN).text()).toBe('Content');
    });

    it('renders no column element at all when the default slot is absent', () => {
        // Reddened by: rendering the column wrapper unconditionally, which leaves an empty
        // padded gap between the bar and the footer.
        const wrapper = mount(FrameCentred, {
            slots: { bar: () => h('p', 'Bar'), footer: () => h('p', 'Footer') },
        });
        expect(wrapper.find(COLUMN).exists()).toBe(false);
        expect(wrapper.find(BAR).exists()).toBe(true);
        expect(wrapper.find(FOOTER).exists()).toBe(true);
    });

    it('renders no bar element at all when the bar slot is absent', () => {
        // Review Focus 1. Reddened by: rendering the bar wrapper unconditionally.
        const wrapper = mount(FrameCentred, {
            slots: { default: () => h('p', 'Content'), footer: () => h('p', 'Footer') },
        });
        expect(wrapper.find(BAR).exists()).toBe(false);
        expect(wrapper.find(FOOTER).exists()).toBe(true);
    });

    it('treats a footer slot that renders nothing as absent', () => {
        // Review Focus 4. "Renders nothing" means vnodes that are only comments or whitespace,
        // which is what a false v-if inside the slot yields. A component that renders nothing
        // is NOT covered: hasContent judges vnodes before any component has rendered.
        // Reddened by: replacing hasContent(slots.footer) with a bare slots.footer check.
        const wrapper = mount(FrameCentred, {
            slots: {
                bar: () => h('p', 'Bar'),
                default: () => h('p', 'Content'),
                footer: () => [h(Comment), ' '],
            },
        });
        expect(wrapper.find(FOOTER).exists()).toBe(false);
    });

    it('treats a bar slot that renders nothing as absent', () => {
        // Review Focus 1. Reddened by: replacing hasContent(slots.bar) with a bare check.
        const wrapper = mount(FrameCentred, {
            slots: { bar: () => [h(Comment), ' '], default: () => h('p', 'Content') },
        });
        expect(wrapper.find(BAR).exists()).toBe(false);
    });

    it('lets the document scroll: the frame clips nothing and owns no scroll', () => {
        // Reddened by: adding overflow-hidden/overflow-y-auto or a height to any region.
        const wrapper = full();
        for (const selector of [ROOT, BAR, COLUMN, FOOTER]) {
            const cls = el(wrapper, selector).className;
            expect(cls).not.toMatch(/overflow-/);
            expect(cls).not.toMatch(/(^|[\s:])(h|min-h|max-h)-/);
        }
    });

    it('sticks the bar to the top, on the chrome rung of the stacking scale', () => {
        // Reddened by: dropping sticky or top-0, or moving the bar off z-30. The scale test
        // accepts any rung on the scale, so this is the only check on the rung itself.
        const bar = el(full(), BAR);
        expect(bar.className).toMatch(/(^|\s)sticky(\s|$)/);
        expect(bar.className).toMatch(/(^|\s)top-0(\s|$)/);
        expect(bar.className).toMatch(/(^|\s)z-30(\s|$)/);
    });

    it('centres the column with its padding, at the default step when no width is named', () => {
        // Reddened by: dropping mx-auto or w-full, changing 18/20/24, or changing which step
        // the `width` prop defaults to.
        //
        // The 560px half of this assertion only means something BECAUSE the step case below
        // exists: on its own it passes both for a column that reads the step map and for one
        // with 560px written into the class string, since the default step happens to be 560px.
        // The step case is what separates those two, so the two cases are a pair — deleting it
        // leaves this one unable to fail for the reason it names.
        const column = el(full(), COLUMN);
        expect(column.className).toMatch(/(^|\s)max-w-\[560px\](\s|$)/);
        expect(column.className).toMatch(/(^|\s)mx-auto(\s|$)/);
        expect(column.className).toMatch(/(^|\s)w-full(\s|$)/);
        expect(column.className).toMatch(/(^|\s)pt-\[18px\](\s|$)/);
        expect(column.className).toMatch(/(^|\s)px-5(\s|$)/);
        expect(column.className).toMatch(/(^|\s)pb-6(\s|$)/);
    });

    it('takes the page step, the column of a public page', () => {
        const wrapper = mount(FrameCentred, {
            props: { width: 'page' },
            slots: { default: () => h('p', 'Content') },
        });
        const className = el(wrapper, COLUMN).className;
        expect(className.match(/max-w-\[\d+px\]/g)).toEqual(['max-w-[1024px]']);
        expect(className).toContain('mx-auto');
    });

    it.each([
        ['narrow', '480px'],
        ['default', '560px'],
        ['wide', '672px'],
        ['page', '1024px'],
    ] as const)('caps the column at the %s step, %s', (width, figure) => {
        // The owner approved these three figures on 2026-12-03 against
        // `docs/design/wave-3-centred-widths.html`; 560px also comes from the first record.
        // Reddened by: changing any figure in COLUMN_WIDTHS, dropping a step, or binding the
        // column's class without reading props.width.
        const wrapper = mount(FrameCentred, {
            props: { width },
            slots: { default: () => h('p', 'Content') },
        });
        const className = el(wrapper, COLUMN).className;
        expect(className).toMatch(new RegExp(`(^|\\s)max-w-\\[${figure}\\](\\s|$)`));
        // One step at a time: a merge that left two max-w classes on the element would let the
        // cascade, not the prop, decide the width.
        expect(className.match(/max-w-\[\d+px\]/g)).toHaveLength(1);
    });

    it('gives the footer the record’s top border, ground, padding and type size', () => {
        // Reddened by: changing 9px/14px/11px, or the border or ground role; dropping flex,
        // changing the 14px gap (gap-3.5), or dropping text-muted-foreground.
        const footer = el(full(), FOOTER);
        expect(footer.className).toMatch(/(^|\s)border-t(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)border-border(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)bg-card(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)py-\[9px\](\s|$)/);
        expect(footer.className).toMatch(/(^|\s)px-3\.5(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)text-\[11px\](\s|$)/);
        expect(footer.className).toMatch(/(^|\s)flex(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)gap-3\.5(\s|$)/);
        expect(footer.className).toMatch(/(^|\s)text-muted-foreground(\s|$)/);
    });

    it('uses logical padding and no physical inline edge', () => {
        // Review Focus 5. Reddened by: adding pl-/pr-/ml-/mr-/left-/right-/border-l/border-r
        // or a text-left/text-right to any region. The footer's border-t is a block edge.
        const wrapper = full();
        for (const selector of [ROOT, BAR, COLUMN, FOOTER]) {
            expect(el(wrapper, selector).className).not.toMatch(
                /(^|[\s:])(-?)(pl|pr|ml|mr|left|right|border-l|border-r|text-left|text-right)(-|\s|$)/,
            );
        }
    });

    it('merges a consumer class onto the root', () => {
        // Reddened by: dropping props.class from the root's cn().
        const wrapper = mount(FrameCentred, {
            props: { class: 'bg-muted' },
            slots: { default: () => h('p', 'Content') },
        });
        expect(el(wrapper, ROOT).className).toMatch(/(^|\s)bg-muted(\s|$)/);
    });
});
