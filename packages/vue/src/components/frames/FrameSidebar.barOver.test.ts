import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import FrameSidebar from './FrameSidebar.vue';

const ROOT = '[data-slot="frame-sidebar"]';
const COLUMN = '[data-slot="frame-column"]';
const BAR = '[data-slot="frame-bar"]';
const NAV = '[data-slot="frame-nav"]';
const CONTENT = '[data-slot="frame-content"]';

type Slot = 'bar' | 'nav' | 'default' | 'footer';
const ALL: Slot[] = ['bar', 'nav', 'default', 'footer'];
const NAMES = { bar: 'Bar', nav: 'Nav', default: 'Content', footer: 'Footer' } as const;

const frame = (props: Record<string, unknown> = {}, given: Slot[] = ALL) =>
    mount(FrameSidebar, {
        props,
        slots: Object.fromEntries(given.map((name) => [name, () => h('p', NAMES[name])])),
    });
type Frame = ReturnType<typeof frame>;

const el = (wrapper: Frame, selector: string) => wrapper.get(selector).element as HTMLElement;
const classes = (wrapper: Frame, selector: string) => [...el(wrapper, selector).classList];
const slots = (element: Element) =>
    [...element.children].map((child) => child.getAttribute('data-slot'));

afterEach(() => vi.unstubAllGlobals());

describe('FrameSidebar, where the bar goes', () => {
    // Fails if: a frame without `barOver`, or with `barOver="frame"`, draws anything other than
    // today's markup, in either scroll mode.
    it("keeps today's markup without the prop and with `frame`", () => {
        expect(frame().html()).toMatchInlineSnapshot(`
          "<div data-slot="frame-sidebar" class="flex h-full flex-col overflow-hidden">
            <div data-slot="frame-bar" class="shrink-0">
              <p>Bar</p>
            </div>
            <div class="flex min-h-0 flex-1">
              <div data-slot="frame-nav" class="grid shrink-0">
                <p>Nav</p>
              </div>
              <div data-slot="frame-content" class="flex-1 overflow-y-auto px-5 pt-[18px] pb-6">
                <p>Content</p>
              </div>
            </div>
            <div data-slot="frame-footer" class="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground">
              <p>Footer</p>
            </div>
          </div>"
        `);
        expect(frame({ scroll: 'document' }).html()).toMatchInlineSnapshot(`
          "<div data-slot="frame-sidebar" data-scroll="document" class="flex min-h-svh flex-col">
            <div data-slot="frame-bar" class="sticky top-0 z-30 shrink-0">
              <p>Bar</p>
            </div>
            <div class="flex min-h-0 flex-1">
              <div data-slot="frame-nav" class="sticky top-[var(--brix-frame-bar-height,0px)] grid h-[calc(100svh-var(--brix-frame-bar-height,0px))] shrink-0 self-start">
                <p>Nav</p>
              </div>
              <div data-slot="frame-content" class="min-w-0 flex-1 px-5 pt-[18px] pb-6">
                <p>Content</p>
              </div>
            </div>
            <div data-slot="frame-footer" class="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground">
              <p>Footer</p>
            </div>
          </div>"
        `);
        expect(frame({ barOver: 'frame' }).html()).toBe(frame().html());
        expect(frame({ barOver: 'frame', scroll: 'document' }).html()).toBe(
            frame({ scroll: 'document' }).html(),
        );
    });

    // Fails if: in `content` mode the bar is not the content column's first row, the navigation
    // region does not run the frame's full height beside it, or the footer leaves the column.
    it('puts the bar and the footer in the content column, beside the navigation', () => {
        const wrapper = frame({ barOver: 'content' });
        const root = el(wrapper, ROOT);
        expect(root.getAttribute('data-bar')).toBe('content');
        expect(root.hasAttribute('data-scroll')).toBe(false);
        expect(classes(wrapper, ROOT)).toEqual(['flex', 'h-full', 'overflow-hidden']);
        expect(slots(root)).toEqual(['frame-nav', 'frame-column']);
        expect(slots(el(wrapper, COLUMN))).toEqual(['frame-bar', 'frame-content', 'frame-footer']);
        expect(classes(wrapper, COLUMN)).toEqual(['flex', 'min-w-0', 'flex-1', 'flex-col']);
        expect(classes(wrapper, NAV)).toEqual(['grid', 'shrink-0']);
        expect(classes(wrapper, BAR)).toEqual(['shrink-0']);
        expect(classes(wrapper, CONTENT)).toEqual([
            'flex-1',
            'overflow-y-auto',
            'px-5',
            'pt-[18px]',
            'pb-6',
        ]);
        expect(el(wrapper, BAR).textContent).toBe('Bar');
        expect(el(wrapper, NAV).textContent).toBe('Nav');
    });

    // Fails if: in the window's scroll the navigation region does not stick at the top at the
    // viewport's full height, or the bar does not stick at the top of the content column.
    it('sticks the navigation at full height and the bar over the column when the window scrolls', () => {
        const wrapper = frame({ barOver: 'content', scroll: 'document' });
        const root = el(wrapper, ROOT);
        expect(root.getAttribute('data-bar')).toBe('content');
        expect(root.getAttribute('data-scroll')).toBe('document');
        expect(classes(wrapper, ROOT)).toEqual(['flex', 'min-h-svh']);
        expect(slots(root)).toEqual(['frame-nav', 'frame-column']);
        expect(slots(el(wrapper, COLUMN))).toEqual(['frame-bar', 'frame-content', 'frame-footer']);
        expect(classes(wrapper, NAV)).toEqual([
            'sticky',
            'top-0',
            'grid',
            'h-svh',
            'shrink-0',
            'self-start',
        ]);
        expect(classes(wrapper, BAR)).toEqual(['sticky', 'top-0', 'z-30', 'shrink-0']);
        expect(classes(wrapper, CONTENT)).toEqual([
            'min-w-0',
            'flex-1',
            'px-5',
            'pt-[18px]',
            'pb-6',
        ]);
    });

    // Fails if: with no navigation, as at phone width with a drawer, the bar is not full width.
    it('lays out as one column without navigation', () => {
        const wrapper = frame({ barOver: 'content' }, ['bar', 'default']);
        expect(slots(el(wrapper, ROOT))).toEqual(['frame-column']);
        expect(slots(el(wrapper, COLUMN))).toEqual(['frame-bar', 'frame-content']);
    });

    // Fails if: the bar's height is not measured in `content` mode while the region scrolls,
    // which the column's head reads.
    it('writes the bar height in both scroll modes', async () => {
        let report: ResizeObserverCallback = () => {};
        const observed: Element[] = [];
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
        for (const scroll of ['region', 'document']) {
            observed.length = 0;
            const wrapper = frame({ barOver: 'content', scroll });
            await flushPromises();
            expect(observed).toEqual([el(wrapper, BAR)]);
            report(
                [{ borderBoxSize: [{ blockSize: 46 }], contentRect: { height: 46 } }] as never,
                {} as ResizeObserver,
            );
            await flushPromises();
            expect(el(wrapper, ROOT).style.getPropertyValue('--brix-frame-bar-height')).toBe(
                '46px',
            );
            wrapper.unmount();
        }
    });

    // Fails if: `scrollKey` or the content widths stop working in `content` mode.
    it('keeps the scroll reset and the content widths', async () => {
        const wrapper = frame({ barOver: 'content', scrollKey: '/jobs', contentWidth: 'page' });
        const region = el(wrapper, CONTENT);
        region.scrollTop = 400;
        await wrapper.setProps({ scrollKey: '/customers' });
        expect(region.scrollTop).toBe(0);
        expect(wrapper.get('[data-slot="frame-content-box"]').classes()).toContain(
            'max-w-[1024px]',
        );
        (wrapper.vm as unknown as { scrollToTop: () => void }).scrollToTop();
        expect((wrapper.vm as unknown as { content: HTMLElement | null }).content).toBe(region);
    });
});
