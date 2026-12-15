import { act, cleanup, render } from '@testing-library/react';
import { createRef } from 'react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FrameSidebar } from './FrameSidebar';

const ROOT = '[data-slot="frame-sidebar"]';
const COLUMN = '[data-slot="frame-column"]';
const BAR = '[data-slot="frame-bar"]';
const NAV = '[data-slot="frame-nav"]';
const CONTENT = '[data-slot="frame-content"]';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

type Props = Partial<ComponentProps<typeof FrameSidebar>>;
const frame = (props: Props = {}) => (
    <FrameSidebar bar={<p>Bar</p>} nav={<p>Nav</p>} footer={<p>Footer</p>} {...props}>
        <p>Content</p>
    </FrameSidebar>
);
const html = (props: Props = {}) => {
    const out = render(frame(props)).container.innerHTML;
    cleanup();
    return out;
};

const el = (container: HTMLElement, selector: string) =>
    container.querySelector<HTMLElement>(selector)!;
const classes = (container: HTMLElement, selector: string) => [
    ...el(container, selector).classList,
];
const slots = (element: Element) =>
    [...element.children].map((child) => child.getAttribute('data-slot'));

describe('FrameSidebar, where the bar goes', () => {
    // Fails if: a frame without `barOver`, or with `barOver="frame"`, draws anything other than
    // today's markup, in either scroll mode.
    it("keeps today's markup without the prop and with `frame`", () => {
        expect(html()).toMatchInlineSnapshot(
            `"<div data-slot="frame-sidebar" class="flex h-full flex-col overflow-hidden"><div data-slot="frame-bar" class="shrink-0"><p>Bar</p></div><div class="flex min-h-0 flex-1"><div data-slot="frame-nav" class="grid shrink-0"><p>Nav</p></div><div data-slot="frame-content" class="flex-1 overflow-y-auto px-5 pt-[18px] pb-6"><p>Content</p></div></div><div data-slot="frame-footer" class="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground"><p>Footer</p></div></div>"`,
        );
        expect(html({ scroll: 'document' })).toMatchInlineSnapshot(
            `"<div data-slot="frame-sidebar" data-scroll="document" class="flex min-h-svh flex-col"><div data-slot="frame-bar" class="sticky top-0 z-30 shrink-0"><p>Bar</p></div><div class="flex min-h-0 flex-1"><div data-slot="frame-nav" class="sticky top-[var(--brix-frame-bar-height,0px)] grid h-[calc(100svh-var(--brix-frame-bar-height,0px))] shrink-0 self-start"><p>Nav</p></div><div data-slot="frame-content" class="min-w-0 flex-1 px-5 pt-[18px] pb-6"><p>Content</p></div></div><div data-slot="frame-footer" class="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground"><p>Footer</p></div></div>"`,
        );
        expect(html({ barOver: 'frame' })).toBe(html());
        expect(html({ barOver: 'frame', scroll: 'document' })).toBe(html({ scroll: 'document' }));
    });

    // Fails if: in `content` mode the bar is not the content column's first row, the navigation
    // region does not run the frame's full height beside it, or the footer leaves the column.
    it('puts the bar and the footer in the content column, beside the navigation', () => {
        const { container } = render(frame({ barOver: 'content' }));
        const root = el(container, ROOT);
        expect(root.getAttribute('data-bar')).toBe('content');
        expect(root.hasAttribute('data-scroll')).toBe(false);
        expect(classes(container, ROOT)).toEqual(['flex', 'h-full', 'overflow-hidden']);
        expect(slots(root)).toEqual(['frame-nav', 'frame-column']);
        expect(slots(el(container, COLUMN))).toEqual([
            'frame-bar',
            'frame-content',
            'frame-footer',
        ]);
        expect(classes(container, COLUMN)).toEqual(['flex', 'min-w-0', 'flex-1', 'flex-col']);
        expect(classes(container, NAV)).toEqual(['grid', 'shrink-0']);
        expect(classes(container, BAR)).toEqual(['shrink-0']);
        expect(classes(container, CONTENT)).toEqual([
            'flex-1',
            'overflow-y-auto',
            'px-5',
            'pt-[18px]',
            'pb-6',
        ]);
        expect(el(container, BAR).textContent).toBe('Bar');
        expect(el(container, NAV).textContent).toBe('Nav');
    });

    // Fails if: in the window's scroll the navigation region does not stick at the top at the
    // viewport's full height, or the bar does not stick at the top of the content column.
    it('sticks the navigation at full height and the bar over the column when the window scrolls', () => {
        const { container } = render(frame({ barOver: 'content', scroll: 'document' }));
        const root = el(container, ROOT);
        expect(root.getAttribute('data-bar')).toBe('content');
        expect(root.getAttribute('data-scroll')).toBe('document');
        expect(classes(container, ROOT)).toEqual(['flex', 'min-h-svh']);
        expect(slots(root)).toEqual(['frame-nav', 'frame-column']);
        expect(slots(el(container, COLUMN))).toEqual([
            'frame-bar',
            'frame-content',
            'frame-footer',
        ]);
        expect(classes(container, NAV)).toEqual([
            'sticky',
            'top-0',
            'grid',
            'h-svh',
            'shrink-0',
            'self-start',
        ]);
        expect(classes(container, BAR)).toEqual(['sticky', 'top-0', 'z-30', 'shrink-0']);
        expect(classes(container, CONTENT)).toEqual([
            'min-w-0',
            'flex-1',
            'px-5',
            'pt-[18px]',
            'pb-6',
        ]);
    });

    // Fails if: with no navigation, as at phone width with a drawer, the bar is not full width.
    it('lays out as one column without navigation', () => {
        const { container } = render(frame({ barOver: 'content', nav: null, footer: null }));
        expect(slots(el(container, ROOT))).toEqual(['frame-column']);
        expect(slots(el(container, COLUMN))).toEqual(['frame-bar', 'frame-content']);
    });

    // Fails if: the bar's height is not measured in `content` mode while the region scrolls,
    // which the column's head reads.
    it('writes the bar height in both scroll modes', () => {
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
        for (const scroll of ['region', 'document'] as const) {
            observed.length = 0;
            const { container } = render(
                frame({ barOver: 'content', scroll, style: { color: 'red' } }),
            );
            expect(observed).toEqual([el(container, BAR)]);
            act(() =>
                report(
                    [{ borderBoxSize: [{ blockSize: 46 }], contentRect: { height: 46 } }] as never,
                    {} as ResizeObserver,
                ),
            );
            const root = el(container, ROOT);
            expect(root.style.getPropertyValue('--brix-frame-bar-height')).toBe('46px');
            expect(root.style.color).toBe('red');
            cleanup();
        }
    });

    // Fails if: `scrollKey`, `contentRef` or the content widths stop working in `content` mode.
    it('keeps the scroll reset, the region ref and the content widths', () => {
        const contentRef = createRef<HTMLDivElement>();
        const props: Props = { barOver: 'content', contentWidth: 'page', contentRef };
        const { container, rerender } = render(frame({ ...props, scrollKey: '/jobs' }));
        const region = el(container, CONTENT);
        expect(contentRef.current).toBe(region);
        region.scrollTop = 400;
        rerender(frame({ ...props, scrollKey: '/customers' }));
        expect(region.scrollTop).toBe(0);
        expect(classes(container, '[data-slot="frame-content-box"]')).toContain('max-w-[1024px]');
    });
});
