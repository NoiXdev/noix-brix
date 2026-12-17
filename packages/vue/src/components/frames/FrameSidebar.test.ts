import { flushPromises, mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyContentWidth } from '@noix-dev/brix-core';
import { Comment, defineComponent, h, nextTick, onMounted, ref } from 'vue';
import FrameSidebar from './FrameSidebar.vue';

const ROOT = '[data-slot="frame-sidebar"]';
const BAR = '[data-slot="frame-bar"]';
const NAV = '[data-slot="frame-nav"]';
const CONTENT = '[data-slot="frame-content"]';
const FOOTER = '[data-slot="frame-footer"]';

const full = () =>
    mount(FrameSidebar, {
        slots: {
            bar: () => h('p', 'Bar'),
            nav: () => h('p', 'Nav'),
            default: () => h('p', 'Content'),
            footer: () => h('p', 'Footer'),
        },
    });

const el = (wrapper: ReturnType<typeof full>, selector: string) =>
    wrapper.find(selector).element as HTMLElement;

describe('FrameSidebar', () => {
    // Class-name assertions, not measurements: jsdom resolves no flex, overflow or percentage
    // basis. What measures the layout is the browser reading recorded in docs/design/README.md,
    // section "what the shipped `FrameSidebar` is measured to do".
    it('renders the three regions in order, each with its content', () => {
        // Reddened by: dropping a slot outlet, or reordering the regions.
        const wrapper = full();
        const root = el(wrapper, ROOT);
        expect(root.firstElementChild?.matches(BAR)).toBe(true);
        expect(el(wrapper, BAR).textContent).toBe('Bar');
        expect(el(wrapper, NAV).textContent).toBe('Nav');
        expect(el(wrapper, CONTENT).textContent).toBe('Content');
        expect(el(wrapper, NAV).nextElementSibling).toBe(el(wrapper, CONTENT));
    });

    it('renders the footer as the last child of the root, outside the body row', () => {
        // Reddened by: moving the footer inside the body row, or ahead of it.
        const wrapper = full();
        const root = el(wrapper, ROOT);
        const body = el(wrapper, NAV).parentElement as HTMLElement;
        expect(el(wrapper, FOOTER).textContent).toBe('Footer');
        expect(root.lastElementChild).toBe(el(wrapper, FOOTER));
        expect(el(wrapper, FOOTER).parentElement).toBe(root);
        expect(body.contains(el(wrapper, FOOTER))).toBe(false);
        expect(body.nextElementSibling).toBe(el(wrapper, FOOTER));
    });

    it('renders no footer element at all when the footer slot is absent', () => {
        // Reddened by: rendering the footer wrapper unconditionally.
        const wrapper = mount(FrameSidebar, {
            slots: { bar: () => h('p', 'Bar'), default: () => h('p', 'Content') },
        });
        expect(wrapper.find(FOOTER).exists()).toBe(false);
        expect(wrapper.find(CONTENT).exists()).toBe(true);
    });

    it('treats a footer slot that renders nothing as absent', () => {
        // Reddened by: replacing hasContent(slots.footer) with a bare slots.footer check.
        const wrapper = mount(FrameSidebar, {
            slots: { default: () => h('p', 'Content'), footer: () => [h(Comment), ' '] },
        });
        expect(wrapper.find(FOOTER).exists()).toBe(false);
    });

    it('gives the footer the record’s top border, ground, padding and type, and keeps it', () => {
        // Reddened by: changing 9px/14px/11px, the border or ground role, the 14px gap
        // (gap-3.5), flex, text-muted-foreground, or dropping shrink-0.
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
        expect(footer.className).toMatch(/(^|\s)shrink-0(\s|$)/);
    });

    it('renders no content element at all when the default slot is absent', () => {
        // Reddened by: rendering the content wrapper unconditionally.
        const wrapper = mount(FrameSidebar, {
            slots: { bar: () => h('p', 'Bar'), nav: () => h('p', 'Nav') },
        });
        expect(wrapper.find(CONTENT).exists()).toBe(false);
        expect(wrapper.find(NAV).exists()).toBe(true);
    });

    it('renders no bar element at all when the bar slot is absent', () => {
        // Reddened by: rendering the bar wrapper unconditionally.
        const wrapper = mount(FrameSidebar, {
            slots: { nav: () => h('p', 'Nav'), default: () => h('p', 'Content') },
        });
        expect(wrapper.find(BAR).exists()).toBe(false);
        expect(wrapper.find(NAV).exists()).toBe(true);
    });

    it('renders no nav element at all when the nav slot is absent', () => {
        // Reddened by: rendering the nav wrapper unconditionally.
        const wrapper = mount(FrameSidebar, {
            slots: { bar: () => h('p', 'Bar'), default: () => h('p', 'Content') },
        });
        expect(wrapper.find(NAV).exists()).toBe(false);
        expect(wrapper.find(BAR).exists()).toBe(true);
        expect(wrapper.find(CONTENT).text()).toBe('Content');
    });

    it('treats a bar slot that renders nothing as absent', () => {
        // "Renders nothing" means a slot whose vnodes are only comments or whitespace, which
        // is what a false v-if inside the slot yields. A component that renders nothing is NOT
        // covered: hasContent judges vnodes before any component has rendered.
        // Reddened by: replacing hasContent(slots.bar) with a bare slots.bar check.
        const wrapper = mount(FrameSidebar, {
            slots: {
                bar: () => [h(Comment), ' '],
                nav: () => h('p', 'Nav'),
                default: () => h('p', 'Content'),
            },
        });
        expect(wrapper.find(BAR).exists()).toBe(false);
    });

    it('gives the content region the only scroll, and clips the frame', () => {
        const wrapper = full();
        const root = el(wrapper, ROOT);
        const content = el(wrapper, CONTENT);
        expect(root.className).toMatch(/(^|\s)overflow-hidden(\s|$)/);
        expect(content.className).toMatch(/(^|\s)overflow-y-auto(\s|$)/);
        expect(el(wrapper, BAR).className).not.toMatch(/overflow-y-auto/);
        // The column owns its scroll (navSidebarClass), so the frame must not add one here.
        expect(el(wrapper, NAV).className).not.toMatch(/overflow-y-auto/);
    });

    it('lets the body shrink below its content so the content region can scroll', () => {
        // Reddened by: removing min-h-0 from the body, a flex item of a column root.
        const wrapper = full();
        const body = el(wrapper, NAV).parentElement as HTMLElement;
        expect(body).not.toBe(el(wrapper, ROOT));
        expect(body.className).toMatch(/(^|\s)min-h-0(\s|$)/);
        expect(body.className).toMatch(/(^|\s)flex-1(\s|$)/);
        expect(body.contains(el(wrapper, CONTENT))).toBe(true);
    });

    it('lays the nav region out as a grid so its column gets a definite height', () => {
        // Reddened by: removing grid from the nav region (a long column then keeps its natural
        // height, spills past the region and never scrolls), or turning it back into flex,
        // which lays several root nodes of the slot side by side.
        const className = el(full(), NAV).className;
        expect(className).toMatch(/(^|\s)grid(\s|$)/);
        expect(className).not.toMatch(/(^|[\s:])(inline-)?flex(\s|$)/);
    });

    it('lets the content region take the width the nav leaves', () => {
        // Reddened by: removing flex-1 from the content region, which then hugs its content.
        expect(el(full(), CONTENT).className).toMatch(/(^|\s)flex-1(\s|$)/);
    });

    it('keeps the bar and the nav from shrinking', () => {
        // Reddened by: removing shrink-0 from either region.
        const wrapper = full();
        expect(el(wrapper, BAR).className).toMatch(/(^|\s)shrink-0(\s|$)/);
        expect(el(wrapper, NAV).className).toMatch(/(^|\s)shrink-0(\s|$)/);
    });

    it('declares no width on the nav region, because the column owns it', () => {
        // Reddened by: adding w-*, min-w-*, max-w-*, basis-* or size-* to the nav region.
        const nav = el(full(), NAV);
        expect(nav.className).not.toMatch(/(^|[\s:])(w|min-w|max-w|basis|size)-/);
    });

    it("takes the height it is given rather than the viewport's", () => {
        const root = el(full(), ROOT);
        expect(root.className).toMatch(/(^|\s)h-full(\s|$)/);
        expect(root.className).not.toMatch(/h-dvh|h-screen/);
    });

    it('carries the record padding on the content region only', () => {
        // Reddened by: changing any of 18/20/24, or moving the padding to the body.
        const wrapper = full();
        const content = el(wrapper, CONTENT);
        expect(content.className).toMatch(/(^|\s)pt-\[18px\](\s|$)/);
        expect(content.className).toMatch(/(^|\s)px-5(\s|$)/);
        expect(content.className).toMatch(/(^|\s)pb-6(\s|$)/);
        expect(el(wrapper, NAV).className).not.toMatch(/(^|\s)p[xytb]?-/);
    });

    it('uses logical padding and no physical edge', () => {
        // Reddened by: adding pl-/pr-/ml-/mr-/left-/right-/border-l/border-r to any region.
        const wrapper = full();
        for (const selector of [ROOT, BAR, NAV, CONTENT]) {
            expect(el(wrapper, selector).className).not.toMatch(
                /(^|[\s:])(-?)(pl|pr|ml|mr|left|right|border-l|border-r|text-left|text-right)(-|\s|$)/,
            );
        }
    });

    it('merges a consumer class onto the root', () => {
        // Reddened by: ignoring the class prop, or letting it replace the base classes.
        const wrapper = mount(FrameSidebar, {
            props: { class: 'bg-surface' },
            slots: { default: () => h('p', 'Content') },
        });
        const root = wrapper.find(ROOT).element as HTMLElement;
        expect(root.className).toMatch(/(^|\s)bg-surface(\s|$)/);
        expect(root.className).toMatch(/(^|\s)h-full(\s|$)/);
    });
    describe('scroll mode, the scroll reset and the content width', () => {
        afterEach(() => vi.unstubAllGlobals());
        const classes = (wrapper: ReturnType<typeof full>, selector: string) => [
            ...el(wrapper, selector).classList,
        ];
        const withProps = (props: Record<string, unknown>) =>
            mount(FrameSidebar, {
                props,
                slots: {
                    bar: () => h('p', 'Bar'),
                    nav: () => h('p', 'Nav'),
                    default: () => h('p', 'Content'),
                    footer: () => h('p', 'Footer'),
                },
            });

        it("keeps today's frame without the new props", () => {
            const wrapper = full();
            expect(classes(wrapper, ROOT)).toEqual([
                'flex',
                'h-full',
                'flex-col',
                'overflow-hidden',
            ]);
            expect(el(wrapper, ROOT).hasAttribute('data-scroll')).toBe(false);
            expect(el(wrapper, ROOT).getAttribute('style')).toBeNull();
            expect(classes(wrapper, BAR)).toEqual(['shrink-0']);
            expect(classes(wrapper, NAV)).toEqual(['grid', 'shrink-0']);
            expect(classes(wrapper, CONTENT)).toContain('overflow-y-auto');
            expect(wrapper.find('[data-slot="frame-content-box"]').exists()).toBe(false);
            expect(el(wrapper, CONTENT).firstElementChild?.tagName).toBe('P');
        });

        it('scrolls the document in document mode', () => {
            const wrapper = withProps({ scroll: 'document' });
            expect(el(wrapper, ROOT).getAttribute('data-scroll')).toBe('document');
            expect(classes(wrapper, ROOT)).toEqual(['flex', 'min-h-svh', 'flex-col']);
            expect(classes(wrapper, CONTENT)).not.toContain('overflow-y-auto');
            expect(classes(wrapper, CONTENT)).toContain('min-w-0');
            expect(classes(wrapper, BAR)).toEqual(['sticky', 'top-0', 'z-30', 'shrink-0']);
            expect(classes(wrapper, NAV)).toEqual(
                expect.arrayContaining([
                    'sticky',
                    'top-[var(--brix-frame-bar-height,0px)]',
                    'h-[calc(100svh-var(--brix-frame-bar-height,0px))]',
                    'self-start',
                ]),
            );
            // Without an observer nothing is written, and the fallback in the classes is 0px.
            expect(el(wrapper, ROOT).style.getPropertyValue('--brix-frame-bar-height')).toBe('');
        });

        it('writes the bar height', async () => {
            const observed: Element[] = [];
            let report: ResizeObserverCallback = () => {};
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    constructor(callback: ResizeObserverCallback) {
                        report = callback;
                    }
                    observe(target: Element) {
                        observed.push(target);
                    }
                    disconnect() {}
                    unobserve() {}
                },
            );
            const wrapper = withProps({ scroll: 'document' });
            await flushPromises();
            expect(observed).toEqual([el(wrapper, BAR)]);
            report(
                [{ borderBoxSize: [{ blockSize: 52 }], contentRect: { height: 52 } }] as never,
                {} as ResizeObserver,
            );
            await flushPromises();
            expect(el(wrapper, ROOT).style.getPropertyValue('--brix-frame-bar-height')).toBe(
                '52px',
            );
        });

        it('resets the region when scrollKey changes', async () => {
            const wrapper = withProps({ scrollKey: '/jobs' });
            const region = el(wrapper, CONTENT);
            region.scrollTop = 400;
            await wrapper.setProps({ scrollKey: '/jobs' });
            expect(region.scrollTop).toBe(400);
            await wrapper.setProps({ scrollKey: '/jobs/w-1042' });
            expect(region.scrollTop).toBe(0);
        });

        it('ignores scrollKey in document mode', async () => {
            const wrapper = withProps({ scroll: 'document', scrollKey: '/jobs' });
            const region = el(wrapper, CONTENT);
            region.scrollTop = 400;
            await wrapper.setProps({ scrollKey: '/jobs/w-1042' });
            expect(region.scrollTop).toBe(400);
        });

        it('exposes the region', () => {
            const wrapper = full();
            const vm = wrapper.vm as unknown as {
                content: HTMLElement | null;
                scrollToTop(): void;
            };
            expect(vm.content).toBe(el(wrapper, CONTENT));
            el(wrapper, CONTENT).scrollTop = 400;
            vm.scrollToTop();
            expect(el(wrapper, CONTENT).scrollTop).toBe(0);
        });

        it.each([
            ['page', 'max-w-[1024px]'],
            ['boxed', 'max-w-[1152px]'],
        ] as const)('boxes the content at %s', (contentWidth, figure) => {
            const wrapper = withProps({ contentWidth });
            const box = wrapper.get('[data-slot="frame-content-box"]');
            expect(box.element.parentElement).toBe(el(wrapper, CONTENT));
            expect(box.classes()).toEqual(['mx-auto', 'w-full', figure]);
            expect(box.text()).toBe('Content');
            expect(classes(wrapper, CONTENT)).toContain('overflow-y-auto');
        });
    });

    describe('the content width preference', () => {
        const BOX = '[data-slot="frame-content-box"]';
        afterEach(() => {
            applyContentWidth('full', 'brix-test.contentWidth');
            localStorage.clear();
        });
        const withWidth = (contentWidth?: 'full' | 'page' | 'boxed' | 'preference') =>
            mount(FrameSidebar, {
                props: contentWidth === undefined ? {} : { contentWidth },
                slots: {
                    bar: () => h('p', 'Bar'),
                    nav: () => h('p', 'Nav'),
                    default: () => h('p', 'Content'),
                    footer: () => h('p', 'Footer'),
                },
            });

        // BASE's markup, byte for byte (`git show 0cde144a:` of this component, mounted the same
        // way): a frame that does not ask to follow the preference draws no box at all.
        const BASE_MARKUP =
            '<div data-slot="frame-sidebar" class="flex h-full flex-col overflow-hidden">\n' +
            '  <div data-slot="frame-bar" class="shrink-0">\n' +
            '    <p>Bar</p>\n' +
            '  </div>\n' +
            '  <div class="flex min-h-0 flex-1">\n' +
            '    <div data-slot="frame-nav" class="grid shrink-0">\n' +
            '      <p>Nav</p>\n' +
            '    </div>\n' +
            '    <div data-slot="frame-content" class="flex-1 overflow-y-auto px-5 pt-[18px] pb-6">\n' +
            '      <p>Content</p>\n' +
            '    </div>\n' +
            '  </div>\n' +
            '  <div data-slot="frame-footer" class="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground">\n' +
            '    <p>Footer</p>\n' +
            '  </div>\n' +
            '</div>';

        it.each([undefined, 'full'] as const)(
            'draws BASE markup with %s, whatever the root says',
            (contentWidth) => {
                expect(withWidth(contentWidth).html()).toBe(BASE_MARKUP);
                applyContentWidth('boxed', 'brix-test.contentWidth');
                expect(withWidth(contentWidth).html()).toBe(BASE_MARKUP);
            },
        );

        const FOLLOWS = [
            'mx-auto',
            'grid',
            'min-h-full',
            'w-full',
            'grid-cols-1',
            'in-data-[brix-content-width=boxed]:max-w-[1152px]',
        ];

        it('draws one box that follows the preference in CSS, set or not', () => {
            const wrapper = withWidth('preference');
            expect(document.documentElement.hasAttribute('data-brix-content-width')).toBe(false);
            expect(wrapper.get(BOX).classes()).toEqual(FOLLOWS);
            expect(wrapper.get(BOX).element.parentElement).toBe(el(wrapper, CONTENT));
            applyContentWidth('boxed', 'brix-test.contentWidth');
            expect(withWidth('preference').get(BOX).classes()).toEqual(FOLLOWS);
        });

        it("caps the box only under an ancestor that carries the reader's boxed", async () => {
            const compiler = await compile('@tailwind utilities;', { base: '/' });
            const css = compiler.build(FOLLOWS);
            expect(css).toMatch(
                /:where\(\[data-brix-content-width="boxed"\]\) \S+ \{\s*max-width: 1152px;\s*\}/,
            );
            // Nothing else in the string draws a width: unset, the box is the region's width.
            expect(css.match(/max-width/g)).toHaveLength(1);
        });

        it('gives the box the height the region gives, so an h-full slot root fills it', async () => {
            // A one-column grid at least as tall as the region: its one auto row stretches to
            // that height, and a grid item's percentage height resolves against its row.
            const compiler = await compile('@tailwind utilities;', { base: '/' });
            const css = compiler.build(FOLLOWS);
            expect(css).toMatch(/\.min-h-full \{\s*min-height: 100%;\s*\}/);
            expect(css).toMatch(/\.grid \{\s*display: grid;\s*\}/);
            expect(css).toMatch(
                /\.grid-cols-1 \{\s*grid-template-columns: repeat\(1, minmax\(0, 1fr\)\);/,
            );
        });

        it('remounts nothing when the preference flips', async () => {
            let mounts = 0;
            const Field = defineComponent({
                setup() {
                    const note = ref('');
                    onMounted(() => mounts++);
                    return () =>
                        h('input', {
                            'aria-label': 'Note',
                            value: note.value,
                            onInput: (event: Event) =>
                                (note.value = (event.target as HTMLInputElement).value),
                        });
                },
            });
            const wrapper = mount(FrameSidebar, {
                attachTo: document.body,
                props: { contentWidth: 'preference' },
                slots: { default: () => h(Field) },
            });
            const box = wrapper.get(BOX).element;
            const input = wrapper.get('input').element as HTMLInputElement;
            input.value = 'Front brake pads worn';
            input.dispatchEvent(new Event('input'));
            input.focus();

            for (const width of ['boxed', 'full', 'boxed'] as const) {
                applyContentWidth(width, 'brix-test.contentWidth');
                await nextTick();
                expect(wrapper.get(BOX).element).toBe(box);
            }
            expect(mounts).toBe(1);
            expect(wrapper.get('input').element).toBe(input);
            expect(input.value).toBe('Front brake pads worn');
            expect(document.activeElement).toBe(input);
            wrapper.unmount();
        });

        it('keeps a given width over the preference', () => {
            applyContentWidth('boxed', 'brix-test.contentWidth');
            expect(withWidth('full').find(BOX).exists()).toBe(false);
            expect(withWidth('page').get(BOX).classes()).toEqual([
                'mx-auto',
                'w-full',
                'max-w-[1024px]',
            ]);
        });
    });

    describe('fill, for a pane frame', () => {
        const FILLED = [
            'grid',
            'min-h-0',
            'min-w-0',
            'flex-1',
            'grid-cols-1',
            'grid-rows-[minmax(0,1fr)]',
        ];
        const framed = (props: Record<string, unknown>) =>
            mount(FrameSidebar, {
                props,
                slots: {
                    bar: () => h('p', 'Bar'),
                    nav: () => h('p', 'Nav'),
                    default: () => h('section', { class: 'h-full' }, 'Panes'),
                    footer: () => h('p', 'Footer'),
                },
            });
        afterEach(() => {
            applyContentWidth('full', 'brix-test.contentWidth');
            localStorage.clear();
        });

        // Reddened by: `fill` defaulting on, or reaching the region when it is false.
        it('changes nothing when it is false', () => {
            const without = framed({}).html();
            expect(framed({ fill: false }).html()).toBe(without);
            expect(framed({ fill: false, barOver: 'content' }).html()).toBe(
                framed({ barOver: 'content' }).html(),
            );
        });

        // Reddened by: leaving the padding or the scroll on the region, or keeping the box.
        it('draws the region with no padding, no scroll and no box, as a one-column grid', () => {
            for (const contentWidth of ['full', 'page', 'boxed', 'preference'] as const) {
                const wrapper = framed({ fill: true, contentWidth });
                expect(wrapper.get(CONTENT).classes()).toEqual(FILLED);
                expect(wrapper.find('[data-slot="frame-content-box"]').exists()).toBe(false);
                expect(el(wrapper, CONTENT).firstElementChild?.tagName).toBe('SECTION');
            }
            applyContentWidth('boxed', 'brix-test.contentWidth');
            expect(
                framed({ fill: true, contentWidth: 'preference' }).get(CONTENT).classes(),
            ).toEqual(FILLED);
        });

        // Reddened by: dropping fill from the arrangement with the bar over the content column.
        it('fills the region beside a bar over the content column too', () => {
            const wrapper = framed({ fill: true, barOver: 'content' });
            expect(wrapper.get(CONTENT).classes()).toEqual(FILLED);
            expect(el(wrapper, CONTENT).parentElement?.getAttribute('data-slot')).toBe(
                'frame-column',
            );
        });

        // Reddened by: fill reaching document mode, where there is no region to fill.
        it('changes nothing with scroll="document"', () => {
            expect(framed({ fill: true, scroll: 'document' }).html()).toBe(
                framed({ scroll: 'document' }).html(),
            );
            expect(framed({ fill: true, scroll: 'document', barOver: 'content' }).html()).toBe(
                framed({ scroll: 'document', barOver: 'content' }).html(),
            );
        });

        // Reddened by: a row that sizes to its content, so a tall pane frame would grow the
        // region past the body and its panes would never scroll.
        it('gives the child one row exactly as tall as the region', async () => {
            const compiler = await compile('@tailwind utilities;', { base: '/' });
            const css = compiler.build(FILLED);
            expect(css).toMatch(/grid-template-rows: minmax\(0,1fr\);/);
            expect(css).not.toMatch(/overflow|padding/);
        });

        // Reddened by: the region keeping a scroll position the scroll key would have to reset.
        it('leaves scrollToTop harmless on a region that does not scroll', async () => {
            const wrapper = framed({ fill: true, scrollKey: '/jobs' });
            const vm = wrapper.vm as unknown as { scrollToTop(): void; content: HTMLElement };
            expect(vm.content).toBe(el(wrapper, CONTENT));
            await wrapper.setProps({ scrollKey: '/jobs/1043' });
            vm.scrollToTop();
            expect(el(wrapper, CONTENT).scrollTop).toBe(0);
        });
    });
});
