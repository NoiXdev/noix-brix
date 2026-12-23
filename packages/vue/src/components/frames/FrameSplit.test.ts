import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import FrameSplit from './FrameSplit.vue';

const BRAND = '[data-slot="frame-brand"]';
const FORM = '[data-slot="frame-form"]';
const ROOT = '[data-slot="frame-split"]';

describe('FrameSplit', () => {
    // The three cases in this group are claims about layout: proportion, stacking and scroll.
    // jsdom resolves no container query, no percentage basis and no overflow, so each of them
    // can only assert that the declaration sits on the right element. That is a class-name
    // assertion, not a measurement, and must not be read as one. What measures the layout is
    // the comparison against the approved record in docs/design/index.html (#split).
    describe('layout declarations', () => {
        it('renders the brand region at 55 and the form at 45 when both slots are filled', () => {
            // Reddened by: changing 55fr_45fr to any other pair, or moving the columns off
            // the grid that holds both regions.
            const wrapper = mount(FrameSplit, {
                slots: { brand: () => h('p', 'Brand'), form: () => h('p', 'Form') },
            });
            const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
            expect(grid.className).toMatch(/(^|\s)grid-cols-\[55fr_45fr\](\s|$)/);
            expect(grid.querySelector(BRAND)?.textContent).toBe('Brand');
            expect(grid.querySelector(FORM)?.textContent).toBe('Form');
            expect(grid.children[0]?.matches(BRAND)).toBe(true);
            expect(grid.children[1]?.matches(FORM)).toBe(true);
        });

        it("stacks on the frame's own width, not the window's", () => {
            // Reddened by: swapping the container variant for a viewport breakpoint
            // (max-sm:, max-xl:, max-[640px]:), dropping the name from the variant, or removing
            // the container declaration from the root.
            const wrapper = mount(FrameSplit, {
                slots: { brand: () => h('p', 'Brand'), form: () => h('p', 'Form') },
            });
            const root = wrapper.find(ROOT).element as HTMLElement;
            expect(root.className).toMatch(/(^|\s)@container\/frame-split(\s|$)/);
            const grid = root.firstElementChild as HTMLElement;
            expect(grid.className).toContain('@max-[640px]/frame-split:grid-cols-1');
            expect(grid.className).toContain('@max-[640px]/frame-split:grid-rows-[auto_1fr]');
            // Any viewport max- variant fails, arbitrary ones included; the container form
            // is spelled @max-, which this does not match.
            expect(grid.className).not.toMatch(/(^|[\s:])max-[^\s:]+:/);
            // The arbitrary spelling [@media(max-width:640px)]: puts a ( before max-, which the
            // pattern above misses; the container form contains no "max-width" at all. The same
            // guard runs over the root and the form region, where the stacked overrides live and
            // a viewport variant is likeliest to be added beside them.
            // Reddened by: adding [@media(max-width:640px)]:p-4 to the root, grid or form region.
            for (const el of [root, grid, wrapper.find(FORM).element as HTMLElement]) {
                expect(el.className).not.toMatch(/(^|[\s:])max-[^\s:]+:/);
                expect(el.className).not.toMatch(/max-width/);
            }
        });

        it('gives the form region its own scroll so a long form stays reachable', () => {
            // Reddened by: removing overflow-auto from the form region, or moving it to the
            // brand region or the root; removing min-h-0 or min-w-0 from the brand region.
            const wrapper = mount(FrameSplit, {
                slots: { brand: () => h('p', 'Brand'), form: () => h('p', 'Form') },
            });
            expect(wrapper.find(FORM).classes()).toContain('overflow-auto');
            // The brand region's pair is load-bearing (measured in Chrome 156): without min-w-0
            // the brand column takes its content's width and the 55/45 split collapses; without
            // min-h-0 the brand box grows to its content's height. The form region needs none,
            // because overflow-auto already suppresses a grid item's automatic minimum size.
            expect(wrapper.find(BRAND).classes()).toEqual(
                expect.arrayContaining(['min-h-0', 'min-w-0']),
            );
            expect(wrapper.find(BRAND).classes()).not.toContain('overflow-auto');
            expect(wrapper.find(ROOT).classes()).not.toContain('overflow-auto');
        });
    });

    // Same limitation as the group above: jsdom has no layout, no container query and no
    // overflow, so these cases assert that the declarations sit on the form region, not that a
    // long form is reachable. The measurement is the comparison against the approved record on
    // the playground's Frames page, in a real browser, at the overflow and stacked demonstrations.
    describe('form region reachability', () => {
        const mountForm = () => mount(FrameSplit, { slots: { form: () => h('p', 'Form') } });

        it('centres with safe alignment so a long form keeps its top reachable', () => {
            // Reddened by: plain items-center / justify-center, which clip half the overflow
            // above the top edge where scrolling cannot reach it.
            const classes = mountForm().find(FORM).classes();
            expect(classes).toContain('items-center-safe');
            expect(classes).toContain('justify-center-safe');
            expect(classes).not.toContain('items-center');
            expect(classes).not.toContain('justify-center');
        });

        it('starts at the top and tightens padding when stacked, and pads the region on desktop', () => {
            // Reddened by: removing the stacked items-start override or either padding step.
            const classes = mountForm().find(FORM).classes();
            expect(classes).toContain('@max-[640px]/frame-split:items-start');
            expect(classes).toContain('p-8');
            expect(classes).toContain('@max-[640px]/frame-split:p-6');
        });
    });

    it('runs each slot function at most three times per mount: two presence decisions and the render', () => {
        // Three is a measured ceiling, not a contract: the grid's column decision, the region's
        // v-if, and the real <slot> render. The test forbids growth and allows shrinking, so
        // memoising the two presence decisions stays possible. Re-derive the figure when the
        // template changes rather than defending it.
        // Reddened by: a further hasContent call for a third decision on the same slot.
        let brandCalls = 0;
        let formCalls = 0;
        mount(FrameSplit, {
            slots: {
                brand: () => (brandCalls++, h('p', 'Brand')),
                form: () => (formCalls++, h('p', 'Form')),
            },
        });
        expect(brandCalls).toBeLessThanOrEqual(3);
        expect(formCalls).toBeLessThanOrEqual(3);
    });

    it('runs each slot function at most three times per mount with brandFrom too', () => {
        // brandFrom adds no presence decision: the brand-only case is the class's not-only:
        // selector, not a further hasContent call.
        // Reddened by: a further hasContent call for another decision on either slot.
        let brandCalls = 0;
        let formCalls = 0;
        mount(FrameSplit, {
            props: { brandFrom: 'lg' },
            slots: {
                brand: () => (brandCalls++, h('p', 'Brand')),
                form: () => (formCalls++, h('p', 'Form')),
            },
        });
        expect(brandCalls).toBeLessThanOrEqual(3);
        expect(formCalls).toBeLessThanOrEqual(3);
    });

    it('renders a brand-only frame at full width', () => {
        // Reddened by: rendering the form region or keeping 55/45 with only a brand.
        const wrapper = mount(FrameSplit, { slots: { brand: () => h('p', 'Brand') } });
        const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
        expect(grid.className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
        expect(wrapper.find(FORM).exists()).toBe(false);
    });

    // A declaration check, not a measurement: jsdom paints and clips nothing. What shows the
    // frame clipping is the Frames page in a browser, where a filling taller than the frame is cut.
    it('clips the frame at its own edge, as the record does', () => {
        // Reddened by: removing overflow-hidden from the root.
        const wrapper = mount(FrameSplit, { slots: { form: () => h('p', 'Form') } });
        expect(wrapper.find(ROOT).classes()).toContain('overflow-hidden');
    });

    it('renders no brand element at all when the brand slot is absent', () => {
        // Reddened by: rendering the brand region unconditionally.
        const wrapper = mount(FrameSplit, { slots: { form: () => h('p', 'Form') } });
        expect(wrapper.find(BRAND).exists()).toBe(false);
        expect(wrapper.find(FORM).exists()).toBe(true);
    });

    it('treats a brand slot that renders nothing as absent', () => {
        // Reddened by: deciding presence from the slot's existence instead of its output.
        const wrapper = mount({
            components: { FrameSplit },
            data: () => ({ show: false }),
            template: `<FrameSplit><template #brand><p v-if="show">Brand</p></template><template #form><p>Form</p></template></FrameSplit>`,
        });
        expect(wrapper.find(BRAND).exists()).toBe(false);
        expect(wrapper.find(FORM).exists()).toBe(true);
    });

    it('treats a form slot that renders only whitespace as absent', () => {
        // Reddened by: counting a whitespace text node as content.
        const wrapper = mount(FrameSplit, {
            slots: { brand: () => h('p', 'Brand'), form: () => ['  ', '\n'] },
        });
        expect(wrapper.find(FORM).exists()).toBe(false);
        expect(wrapper.find(BRAND).exists()).toBe(true);
    });

    it('renders no form element at all when the form slot is absent', () => {
        // Reddened by: rendering the form region unconditionally.
        const wrapper = mount(FrameSplit, { slots: { brand: () => h('p', 'Brand') } });
        expect(wrapper.find(FORM).exists()).toBe(false);
        expect(wrapper.find(BRAND).exists()).toBe(true);
    });

    it('lets the remaining region take the whole frame when one slot is absent', () => {
        // Reddened by: keeping the 55/45 columns when only one region renders.
        const wrapper = mount(FrameSplit, { slots: { form: () => h('p', 'Form') } });
        const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
        expect(grid.className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
        expect(grid.className).not.toContain('55fr_45fr');
    });

    it('renders a coherent frame with both slots absent', () => {
        // Reddened by: a root that only exists when a slot is filled, or regions rendered
        // regardless of their slots.
        const wrapper = mount(FrameSplit);
        expect(wrapper.find(ROOT).exists()).toBe(true);
        expect(wrapper.find(BRAND).exists()).toBe(false);
        expect(wrapper.find(FORM).exists()).toBe(false);
    });

    it('merges a caller class onto the root', () => {
        // Reddened by: dropping props.class from the cn() call.
        const wrapper = mount(FrameSplit, { props: { class: 'h-[620px]' } });
        const classes = wrapper.find(ROOT).classes();
        expect(classes).toContain('h-[620px]');
        // The caller's class must win the conflict, not merely be present.
        expect(classes).not.toContain('h-full');
    });

    describe('brandFrom', () => {
        // Class-name assertions, as the layout group above: jsdom resolves no container query.
        // The width per name is core's BREAKPOINTS, written out literally for Tailwind to read.
        const WIDTHS = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const;
        const both = { brand: () => h('p', 'Brand'), form: () => h('p', 'Form') };

        for (const [name, width] of Object.entries(WIDTHS)) {
            it(`drops the brand below ${width}px of the frame with brandFrom="${name}"`, () => {
                // Fails if: brandFrom is not read, a name maps to another width, the query is
                // the window's rather than the frame's, or the brand is hidden in another way.
                const wrapper = mount(FrameSplit, {
                    props: { brandFrom: name as keyof typeof WIDTHS },
                    slots: both,
                });
                const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
                const brand = wrapper.find(BRAND).element as HTMLElement;
                expect(grid.className).toMatch(/(^|\s)grid-cols-\[55fr_45fr\](\s|$)/);
                expect(grid.className).toContain(`@max-[${width}px]/frame-split:grid-cols-1`);
                expect(brand.className).toContain(`@max-[${width}px]/frame-split:not-only:hidden`);
                expect(brand.className).toContain('min-h-0');
                expect(brand.className).toContain('min-w-0');
                // The brand stays in the markup: a server draws it and CSS alone hides it.
                expect(brand.textContent).toBe('Brand');
            });
        }

        it('does not stack at 640px once the brand is dropped below a width', () => {
            // Fails if: the 640px stacking rows stay on the grid, where the hidden brand would
            // leave the form in an auto-sized row that neither scrolls nor centres.
            const wrapper = mount(FrameSplit, { props: { brandFrom: 'lg' }, slots: both });
            const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
            expect(grid.className).not.toContain('grid-rows-[auto_1fr]');
            expect(grid.className).not.toContain('@max-[640px]/frame-split:grid-cols-1');
            expect(wrapper.find(BRAND).classes()).toContain(
                '@max-[1024px]/frame-split:not-only:hidden',
            );
        });

        it('keeps the brand of a brand-only frame at every width', () => {
            // Fails if: the hiding class loses its not-only: selector, which would leave an empty
            // frame below that width when no form is given, or the brand region is not drawn.
            const wrapper = mount(FrameSplit, {
                props: { brandFrom: 'lg' },
                slots: { brand: () => h('p', 'Brand') },
            });
            const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
            const brand = wrapper.find(BRAND).element as HTMLElement;
            expect(grid.children).toHaveLength(1);
            expect(grid.firstElementChild).toBe(brand);
            expect(brand.textContent).toBe('Brand');
            expect(grid.className).toContain('grid-cols-1');
            for (const token of brand.classList) {
                if (token.endsWith(':hidden')) expect(token).toContain(':not-only:');
            }
        });

        it('does not land brandFrom on the root as an attribute', () => {
            // Fails if: brandFrom falls through to the root element.
            const wrapper = mount(FrameSplit, { props: { brandFrom: 'md' }, slots: both });
            const root = wrapper.find(ROOT).element;
            expect(root.hasAttribute('brandfrom')).toBe(false);
            expect(root.hasAttribute('brand-from')).toBe(false);
        });

        it("keeps today's stacking without brandFrom", () => {
            // Fails if: an absent brandFrom adds any breakpoint class or drops the 640px band.
            const wrapper = mount(FrameSplit, { slots: both });
            const grid = wrapper.find(ROOT).element.firstElementChild as HTMLElement;
            expect(grid.className).toBe(
                'grid h-full grid-cols-[55fr_45fr] @max-[640px]/frame-split:grid-cols-1 @max-[640px]/frame-split:grid-rows-[auto_1fr]',
            );
            expect(wrapper.find(BRAND).element.className).toBe('min-h-0 min-w-0');
        });
    });
});
