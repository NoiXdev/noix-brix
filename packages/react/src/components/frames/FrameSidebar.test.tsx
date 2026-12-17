import { applyContentWidth } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FrameSidebar } from './FrameSidebar';

afterEach(cleanup);

const ROOT = '[data-slot="frame-sidebar"]';
const BAR = '[data-slot="frame-bar"]';
const NAV = '[data-slot="frame-nav"]';
const CONTENT = '[data-slot="frame-content"]';
const FOOTER = '[data-slot="frame-footer"]';

const full = () =>
    render(
        <FrameSidebar bar={<p>Bar</p>} nav={<p>Nav</p>} footer={<p>Footer</p>}>
            <p>Content</p>
        </FrameSidebar>,
    );

const el = (container: HTMLElement, selector: string) =>
    container.querySelector<HTMLElement>(selector)!;

// Review Focus 2: what a region may be handed that draws nothing.
const EMPTY = [
    ['null', null],
    ['false', false],
    ['an empty string', ''],
    ['whitespace', ' \n '],
    ['an empty fragment', <></>],
    ['an array of nothing', [null, false, '']],
] as const;

describe('FrameSidebar', () => {
    // Class-name assertions, not measurements: jsdom resolves no flex, overflow or percentage
    // basis. What measures the layout is the browser reading recorded in docs/design/README.md,
    // section "what the shipped `FrameSidebar` is measured to do".
    it('renders the three regions in order, each with its content', () => {
        // Fails if: a region's outlet is dropped, or the regions are reordered.
        const { container } = full();
        const root = el(container, ROOT);
        expect(root.firstElementChild?.matches(BAR)).toBe(true);
        expect(el(container, BAR).textContent).toBe('Bar');
        expect(el(container, NAV).textContent).toBe('Nav');
        expect(el(container, CONTENT).textContent).toBe('Content');
        expect(el(container, NAV).nextElementSibling).toBe(el(container, CONTENT));
    });

    it('renders the footer as the last child of the root, outside the body row', () => {
        // Fails if: the footer moves inside the body row, or ahead of it.
        const { container } = full();
        const root = el(container, ROOT);
        const body = el(container, NAV).parentElement as HTMLElement;
        expect(el(container, FOOTER).textContent).toBe('Footer');
        expect(root.lastElementChild).toBe(el(container, FOOTER));
        expect(el(container, FOOTER).parentElement).toBe(root);
        expect(body.contains(el(container, FOOTER))).toBe(false);
        expect(body.nextElementSibling).toBe(el(container, FOOTER));
    });

    it('renders no footer element at all when the footer prop is absent', () => {
        // Fails if: the footer wrapper is rendered unconditionally.
        const { container } = render(
            <FrameSidebar bar={<p>Bar</p>}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(FOOTER)).toBeNull();
        expect(container.querySelector(CONTENT)).not.toBeNull();
    });

    it.each(EMPTY)('treats a footer that is %s as absent', (_name, empty) => {
        // Review Focus 2. Fails if: hasContent(footer) is replaced with a bare check.
        const { container } = render(
            <FrameSidebar footer={empty}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(FOOTER)).toBeNull();
    });

    it('gives the footer the record’s top border, ground, padding and type, and keeps it', () => {
        // Fails if: 9px/14px/11px change, the border or ground role changes, the 14px gap
        // (gap-3.5) changes, flex or text-muted-foreground is dropped, or shrink-0 is dropped.
        const footer = el(full().container, FOOTER);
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

    it('renders no content element at all when there are no children', () => {
        // Fails if: the content wrapper is rendered unconditionally.
        const { container } = render(<FrameSidebar bar={<p>Bar</p>} nav={<p>Nav</p>} />);
        expect(container.querySelector(CONTENT)).toBeNull();
        expect(container.querySelector(NAV)).not.toBeNull();
    });

    it.each(EMPTY)('treats children that are %s as absent', (_name, empty) => {
        // Review Focus 2, for the content region.
        const { container } = render(<FrameSidebar nav={<p>Nav</p>}>{empty}</FrameSidebar>);
        expect(container.querySelector(CONTENT)).toBeNull();
        expect(container.querySelector(NAV)).not.toBeNull();
    });

    it('renders no bar element at all when the bar prop is absent', () => {
        // Fails if: the bar wrapper is rendered unconditionally.
        const { container } = render(
            <FrameSidebar nav={<p>Nav</p>}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(BAR)).toBeNull();
        expect(container.querySelector(NAV)).not.toBeNull();
    });

    it('renders no nav element at all when the nav prop is absent', () => {
        // Fails if: the nav wrapper is rendered unconditionally.
        const { container } = render(
            <FrameSidebar bar={<p>Bar</p>}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(NAV)).toBeNull();
        expect(container.querySelector(BAR)).not.toBeNull();
        expect(el(container, CONTENT).textContent).toBe('Content');
    });

    it.each(EMPTY)('treats a bar that is %s as absent', (_name, empty) => {
        // Review Focus 2. "Renders nothing" means what React draws as nothing. A component
        // that renders nothing is NOT covered: hasContent judges elements before any component
        // has rendered.
        // Fails if: hasContent(bar) is replaced with a bare check.
        const { container } = render(
            <FrameSidebar bar={empty} nav={<p>Nav</p>}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(BAR)).toBeNull();
    });

    it.each(EMPTY)('treats a nav that is %s as absent', (_name, empty) => {
        // Review Focus 2, for the column. Fails if: hasContent(nav) is replaced with a bare
        // check, which leaves an empty `grid shrink-0` box beside the content.
        const { container } = render(
            <FrameSidebar bar={<p>Bar</p>} nav={empty}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(NAV)).toBeNull();
        expect(container.querySelector(CONTENT)).not.toBeNull();
    });

    it('treats a region that is a false condition as absent, the way a caller writes it', () => {
        // Review Focus 2. The shape a caller reaches for: `nav={show && <Nav />}`.
        const show = false as boolean;
        const { container } = render(
            <FrameSidebar bar={show && <p>Bar</p>} nav={show && <p>Nav</p>} footer={show && 'F'}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(BAR)).toBeNull();
        expect(container.querySelector(NAV)).toBeNull();
        expect(container.querySelector(FOOTER)).toBeNull();
    });

    it('counts a component that renders nothing as content, as the Vue frame does', () => {
        // Pins the documented limitation, kept from the Vue frame.
        const Empty = () => null;
        const { container } = render(
            <FrameSidebar nav={<Empty />}>
                <p>Content</p>
            </FrameSidebar>,
        );
        expect(container.querySelector(NAV)).not.toBeNull();
    });

    it('gives the content region the only scroll, and clips the frame', () => {
        const { container } = full();
        const root = el(container, ROOT);
        const content = el(container, CONTENT);
        expect(root.className).toMatch(/(^|\s)overflow-hidden(\s|$)/);
        expect(content.className).toMatch(/(^|\s)overflow-y-auto(\s|$)/);
        expect(el(container, BAR).className).not.toMatch(/overflow-y-auto/);
        // The column owns its scroll (navSidebarClass), so the frame must not add one here.
        expect(el(container, NAV).className).not.toMatch(/overflow-y-auto/);
    });

    it('lets the body shrink below its content so the content region can scroll', () => {
        // Fails if: min-h-0 is removed from the body, a flex item of a column root.
        const { container } = full();
        const body = el(container, NAV).parentElement as HTMLElement;
        expect(body).not.toBe(el(container, ROOT));
        expect(body.className).toMatch(/(^|\s)min-h-0(\s|$)/);
        expect(body.className).toMatch(/(^|\s)flex-1(\s|$)/);
        expect(body.contains(el(container, CONTENT))).toBe(true);
    });

    it('lays the nav region out as a grid so its column gets a definite height', () => {
        // Fails if: grid is removed from the nav region (a long column then keeps its natural
        // height, spills past the region and never scrolls), or it is turned back into flex,
        // which lays several root nodes of the prop side by side.
        const className = el(full().container, NAV).className;
        expect(className).toMatch(/(^|\s)grid(\s|$)/);
        expect(className).not.toMatch(/(^|[\s:])(inline-)?flex(\s|$)/);
    });

    it('lets the content region take the width the nav leaves', () => {
        // Fails if: flex-1 is removed from the content region, which then hugs its content.
        expect(el(full().container, CONTENT).className).toMatch(/(^|\s)flex-1(\s|$)/);
    });

    it('keeps the bar and the nav from shrinking', () => {
        // Fails if: shrink-0 is removed from either region.
        const { container } = full();
        expect(el(container, BAR).className).toMatch(/(^|\s)shrink-0(\s|$)/);
        expect(el(container, NAV).className).toMatch(/(^|\s)shrink-0(\s|$)/);
    });

    it('declares no width on the nav region, because the column owns it', () => {
        // Fails if: w-*, min-w-*, max-w-*, basis-* or size-* is added to the nav region.
        const nav = el(full().container, NAV);
        expect(nav.className).not.toMatch(/(^|[\s:])(w|min-w|max-w|basis|size)-/);
    });

    it("takes the height it is given rather than the viewport's", () => {
        const root = el(full().container, ROOT);
        expect(root.className).toMatch(/(^|\s)h-full(\s|$)/);
        expect(root.className).not.toMatch(/h-dvh|h-screen/);
    });

    it('carries the record padding on the content region only', () => {
        // Fails if: any of 18/20/24 changes, or the padding moves to the body.
        const { container } = full();
        const content = el(container, CONTENT);
        expect(content.className).toMatch(/(^|\s)pt-\[18px\](\s|$)/);
        expect(content.className).toMatch(/(^|\s)px-5(\s|$)/);
        expect(content.className).toMatch(/(^|\s)pb-6(\s|$)/);
        expect(el(container, NAV).className).not.toMatch(/(^|\s)p[xytb]?-/);
    });

    it('uses logical padding and no physical edge', () => {
        // Fails if: pl-/pr-/ml-/mr-/left-/right-/border-l/border-r is added to any region.
        const { container } = full();
        for (const selector of [ROOT, BAR, NAV, CONTENT]) {
            expect(el(container, selector).className).not.toMatch(
                /(^|[\s:])(-?)(pl|pr|ml|mr|left|right|border-l|border-r|text-left|text-right)(-|\s|$)/,
            );
        }
    });

    it('merges a consumer class onto the root', () => {
        // Fails if: the className is ignored, or replaces the base classes.
        const { container } = render(
            <FrameSidebar className="bg-surface">
                <p>Content</p>
            </FrameSidebar>,
        );
        const root = el(container, ROOT);
        expect(root.className).toMatch(/(^|\s)bg-surface(\s|$)/);
        expect(root.className).toMatch(/(^|\s)h-full(\s|$)/);
    });

    it('lets a consumer class win a conflict through tailwind-merge', () => {
        // Fails if: the consumer's className is placed before the base classes, or not merged.
        const { container } = render(
            <FrameSidebar className="h-[400px]">
                <p>Content</p>
            </FrameSidebar>,
        );
        const root = el(container, ROOT);
        expect(root.className).toMatch(/(^|\s)h-\[400px\](\s|$)/);
        expect(root.className).not.toMatch(/(^|\s)h-full(\s|$)/);
    });

    it('lands a data attribute on the root and does not let a consumer overwrite the data-slot', () => {
        // Fails if: the rest props are dropped, or spread after the component's own data-slot.
        const { container } = render(
            <FrameSidebar data-testid="host" data-slot="mine">
                <p>Content</p>
            </FrameSidebar>,
        );
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-testid')).toBe('host');
        expect(root.getAttribute('data-slot')).toBe('frame-sidebar');
    });
    describe('scroll mode, the scroll reset and the content width', () => {
        afterEach(() => vi.unstubAllGlobals());
        const classes = (container: HTMLElement, selector: string) => [
            ...el(container, selector).classList,
        ];
        const frame = (props: Partial<ComponentProps<typeof FrameSidebar>> = {}) => (
            <FrameSidebar bar={<p>Bar</p>} nav={<p>Nav</p>} footer={<p>Footer</p>} {...props}>
                <p>Content</p>
            </FrameSidebar>
        );

        it("keeps today's frame without the new props", () => {
            const { container } = render(frame());
            expect(classes(container, ROOT)).toEqual([
                'flex',
                'h-full',
                'flex-col',
                'overflow-hidden',
            ]);
            expect(el(container, ROOT).hasAttribute('data-scroll')).toBe(false);
            expect(el(container, ROOT).getAttribute('style')).toBeNull();
            expect(classes(container, BAR)).toEqual(['shrink-0']);
            expect(classes(container, NAV)).toEqual(['grid', 'shrink-0']);
            expect(classes(container, CONTENT)).toContain('overflow-y-auto');
            expect(container.querySelector('[data-slot="frame-content-box"]')).toBeNull();
            expect(el(container, CONTENT).firstElementChild?.tagName).toBe('P');
        });

        it('scrolls the document in document mode', () => {
            const { container } = render(frame({ scroll: 'document' }));
            expect(el(container, ROOT).getAttribute('data-scroll')).toBe('document');
            expect(classes(container, ROOT)).toEqual(['flex', 'min-h-svh', 'flex-col']);
            expect(classes(container, CONTENT)).not.toContain('overflow-y-auto');
            expect(classes(container, CONTENT)).toContain('min-w-0');
            expect(classes(container, BAR)).toEqual(['sticky', 'top-0', 'z-30', 'shrink-0']);
            expect(classes(container, NAV)).toEqual(
                expect.arrayContaining([
                    'sticky',
                    'top-[var(--brix-frame-bar-height,0px)]',
                    'h-[calc(100svh-var(--brix-frame-bar-height,0px))]',
                    'self-start',
                ]),
            );
            expect(el(container, ROOT).style.getPropertyValue('--brix-frame-bar-height')).toBe('');
        });

        it('writes the bar height', () => {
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
            const { container } = render(frame({ scroll: 'document', style: { color: 'red' } }));
            expect(observed).toEqual([el(container, BAR)]);
            act(() =>
                report(
                    [{ borderBoxSize: [{ blockSize: 52 }], contentRect: { height: 52 } }] as never,
                    {} as ResizeObserver,
                ),
            );
            const root = el(container, ROOT);
            expect(root.style.getPropertyValue('--brix-frame-bar-height')).toBe('52px');
            expect(root.style.color).toBe('red');
        });

        it('resets the region when scrollKey changes', () => {
            const { container, rerender } = render(frame({ scrollKey: '/jobs' }));
            const region = el(container, CONTENT);
            region.scrollTop = 400;
            rerender(frame({ scrollKey: '/jobs' }));
            expect(region.scrollTop).toBe(400);
            rerender(frame({ scrollKey: '/jobs/w-1042' }));
            expect(region.scrollTop).toBe(0);
        });

        it('ignores scrollKey in document mode', () => {
            const { container, rerender } = render(
                frame({ scroll: 'document', scrollKey: '/jobs' }),
            );
            const region = el(container, CONTENT);
            region.scrollTop = 400;
            rerender(frame({ scroll: 'document', scrollKey: '/jobs/w-1042' }));
            expect(region.scrollTop).toBe(400);
        });

        it('exposes the region', () => {
            const contentRef = createRef<HTMLDivElement>();
            const { container } = render(frame({ contentRef }));
            expect(contentRef.current).toBe(el(container, CONTENT));
        });

        it('calls a callback contentRef once, not again on every render', () => {
            const contentRef = vi.fn();
            const { container, rerender } = render(frame({ contentRef, bar: 'Bar one' }));
            rerender(frame({ contentRef, bar: 'Bar two' }));
            rerender(frame({ contentRef, bar: 'Bar three' }));
            expect(contentRef).toHaveBeenCalledTimes(1);
            expect(contentRef).toHaveBeenLastCalledWith(el(container, CONTENT));
        });

        it.each([
            ['page', 'max-w-[1024px]'],
            ['boxed', 'max-w-[1152px]'],
        ] as const)('boxes the content at %s', (contentWidth, figure) => {
            const { container } = render(frame({ contentWidth }));
            const box = container.querySelector('[data-slot="frame-content-box"]')!;
            expect(box.parentElement).toBe(el(container, CONTENT));
            expect([...box.classList]).toEqual(['mx-auto', 'w-full', figure]);
            expect(box.textContent).toBe('Content');
            expect(classes(container, CONTENT)).toContain('overflow-y-auto');
        });
    });

    describe('the content width preference', () => {
        const BOX = '[data-slot="frame-content-box"]';
        const frame = (props: Partial<ComponentProps<typeof FrameSidebar>> = {}) => (
            <FrameSidebar bar={<p>Bar</p>} nav={<p>Nav</p>} footer={<p>Footer</p>} {...props}>
                <p>Content</p>
            </FrameSidebar>
        );
        afterEach(() => {
            act(() => applyContentWidth('full', 'brix-test.contentWidth'));
            localStorage.clear();
        });

        // BASE's markup, byte for byte (`git show 0cde144a:` of this component, rendered the
        // same way): a frame that does not ask to follow the preference draws no box at all.
        const BASE_MARKUP =
            '<div data-slot="frame-sidebar" class="flex h-full flex-col overflow-hidden">' +
            '<div data-slot="frame-bar" class="shrink-0"><p>Bar</p></div>' +
            '<div class="flex min-h-0 flex-1">' +
            '<div data-slot="frame-nav" class="grid shrink-0"><p>Nav</p></div>' +
            '<div data-slot="frame-content" class="flex-1 overflow-y-auto px-5 pt-[18px] pb-6">' +
            '<p>Content</p></div></div>' +
            '<div data-slot="frame-footer" class="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground">' +
            '<p>Footer</p></div></div>';

        it.each([undefined, 'full'] as const)(
            'draws BASE markup with %s, whatever the root says',
            (contentWidth) => {
                expect(render(frame({ contentWidth })).container.innerHTML).toBe(BASE_MARKUP);
                cleanup();
                applyContentWidth('boxed', 'brix-test.contentWidth');
                expect(render(frame({ contentWidth })).container.innerHTML).toBe(BASE_MARKUP);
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
            const { container } = render(frame({ contentWidth: 'preference' }));
            expect(document.documentElement.hasAttribute('data-brix-content-width')).toBe(false);
            expect([...container.querySelector(BOX)!.classList]).toEqual(FOLLOWS);
            expect(container.querySelector(BOX)!.parentElement).toBe(el(container, CONTENT));
            cleanup();
            applyContentWidth('boxed', 'brix-test.contentWidth');
            const boxed = render(frame({ contentWidth: 'preference' })).container;
            expect([...boxed.querySelector(BOX)!.classList]).toEqual(FOLLOWS);
        });

        it('remounts nothing when the preference flips', () => {
            let mounts = 0;
            function Field() {
                const [note, setNote] = useState('');
                useEffect(() => {
                    mounts++;
                }, []);
                return (
                    <input
                        aria-label="Note"
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                    />
                );
            }
            const { container } = render(
                <FrameSidebar contentWidth="preference">
                    <Field />
                </FrameSidebar>,
            );
            const box = container.querySelector(BOX);
            const input = container.querySelector('input')!;
            act(() => {
                const setter = Object.getOwnPropertyDescriptor(
                    HTMLInputElement.prototype,
                    'value',
                )!;
                setter.set!.call(input, 'Front brake pads worn');
                input.dispatchEvent(new Event('input', { bubbles: true }));
            });
            input.focus();

            for (const width of ['boxed', 'full', 'boxed'] as const) {
                act(() => applyContentWidth(width, 'brix-test.contentWidth'));
                expect(container.querySelector(BOX)).toBe(box);
            }
            expect(mounts).toBe(1);
            expect(container.querySelector('input')).toBe(input);
            expect(input.value).toBe('Front brake pads worn');
            expect(document.activeElement).toBe(input);
        });

        it('keeps a given width over the preference', () => {
            applyContentWidth('boxed', 'brix-test.contentWidth');
            expect(render(frame({ contentWidth: 'full' })).container.querySelector(BOX)).toBeNull();
            const page = render(frame({ contentWidth: 'page' })).container.querySelector(BOX)!;
            expect([...page.classList]).toEqual(['mx-auto', 'w-full', 'max-w-[1024px]']);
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
        const framed = (props: Partial<ComponentProps<typeof FrameSidebar>> = {}) =>
            render(
                <FrameSidebar bar={<p>Bar</p>} nav={<p>Nav</p>} footer={<p>Footer</p>} {...props}>
                    <section className="h-full">Panes</section>
                </FrameSidebar>,
            ).container;
        const html = (props: Partial<ComponentProps<typeof FrameSidebar>> = {}) => {
            const markup = framed(props).innerHTML;
            cleanup();
            return markup;
        };
        afterEach(() => {
            act(() => applyContentWidth('full', 'brix-test.contentWidth'));
            localStorage.clear();
        });

        // Reddened by: `fill` defaulting on, or reaching the region when it is false.
        it('changes nothing when it is false', () => {
            expect(html({ fill: false })).toBe(html());
            expect(html({ fill: false, barOver: 'content' })).toBe(html({ barOver: 'content' }));
        });

        // Reddened by: leaving the padding or the scroll on the region, or keeping the box.
        it('draws the region with no padding, no scroll and no box, as a one-column grid', () => {
            for (const contentWidth of ['full', 'page', 'boxed', 'preference'] as const) {
                const container = framed({ fill: true, contentWidth });
                expect([...el(container, CONTENT).classList]).toEqual(FILLED);
                expect(container.querySelector('[data-slot="frame-content-box"]')).toBeNull();
                expect(el(container, CONTENT).firstElementChild?.tagName).toBe('SECTION');
                cleanup();
            }
            applyContentWidth('boxed', 'brix-test.contentWidth');
            const container = framed({ fill: true, contentWidth: 'preference' });
            expect([...el(container, CONTENT).classList]).toEqual(FILLED);
        });

        // Reddened by: dropping fill from the arrangement with the bar over the content column.
        it('fills the region beside a bar over the content column too', () => {
            const container = framed({ fill: true, barOver: 'content' });
            expect([...el(container, CONTENT).classList]).toEqual(FILLED);
            expect(el(container, CONTENT).parentElement?.getAttribute('data-slot')).toBe(
                'frame-column',
            );
        });

        // Reddened by: fill reaching document mode, where there is no region to fill.
        it('changes nothing with scroll="document"', () => {
            expect(html({ fill: true, scroll: 'document' })).toBe(html({ scroll: 'document' }));
            expect(html({ fill: true, scroll: 'document', barOver: 'content' })).toBe(
                html({ scroll: 'document', barOver: 'content' }),
            );
        });

        // Reddened by: the region keeping a scroll position the scroll key would have to reset.
        it('hands the region to contentRef and leaves it unscrolled when the key changes', () => {
            const contentRef = createRef<HTMLDivElement>();
            const { container, rerender } = render(
                <FrameSidebar fill scrollKey="/jobs" contentRef={contentRef}>
                    <section className="h-full">Panes</section>
                </FrameSidebar>,
            );
            expect(contentRef.current).toBe(el(container, CONTENT));
            rerender(
                <FrameSidebar fill scrollKey="/jobs/1043" contentRef={contentRef}>
                    <section className="h-full">Panes</section>
                </FrameSidebar>,
            );
            expect(el(container, CONTENT).scrollTop).toBe(0);
        });
    });
});
