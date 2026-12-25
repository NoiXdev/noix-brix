import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FrameSidebar } from '../frames/FrameSidebar';
import { NavTabBar } from './NavTabBar';
import type { NavNode } from './navNode';

afterEach(cleanup);

const glyph = <svg data-glyph="" />;

const BAR: NavNode[] = [
    { label: 'Bench', to: '/bench', icon: glyph, count: 12 },
    { label: 'Parts', to: '/parts', icon: glyph },
    { label: 'Bookings', to: '/bookings', icon: glyph, count: 3, countTone: 'danger' },
    { label: 'Customers', to: '/customers', icon: glyph },
];
const MORE: NavNode[] = [
    {
        section: 'Workshop',
        children: [
            { label: 'Vans', to: '/vans' },
            { label: 'Invoices', to: '/invoices', count: 5 },
        ],
    },
    { section: 'Account', children: [{ label: 'Settings', to: '/settings' }] },
];

const TAB = '[data-slot="nav-tab"]';
const MORE_ENTRY = '[data-slot="nav-tab-more"]';
const SHEET = '[data-slot="nav-tab-sheet"]';

const classes = (element: Element): string[] => (element.getAttribute('class') ?? '').split(' ');
const tabs = (root: ParentNode = document): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(TAB),
];
const more = (): HTMLElement => document.querySelector<HTMLElement>(MORE_ENTRY)!;

function description(element: Element): string {
    return (element.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? `#${id}`)
        .join(' ');
}

describe('NavTabBar', () => {
    // Fails if: the bar is a tab list (its entries go to pages, they switch no panel) or its
    // landmark has no name.
    it('is a named navigation landmark holding a list of links', () => {
        const { container } = render(<NavTabBar label="Workshop" items={BAR} />);
        const nav = container.querySelector('nav')!;
        expect(nav.getAttribute('aria-label')).toBe('Workshop');
        expect(nav.getAttribute('data-slot')).toBe('nav-tab-bar');
        expect(container.querySelector('[role="tablist"]')).toBeNull();
        expect(tabs().map((tab) => tab.tagName)).toEqual(['A', 'A', 'A', 'A']);
        expect(tabs().map((tab) => tab.getAttribute('href'))).toEqual([
            '/bench',
            '/parts',
            '/bookings',
            '/customers',
        ]);
        expect(container.querySelectorAll('li')).toHaveLength(4);
    });

    // Fails if: the current mark is the pill alone (1.04 against the bar), or lands on a second
    // entry.
    it('marks the current entry with aria-current, the ink, the pill and the bar', () => {
        render(<NavTabBar label="Workshop" items={BAR} current="/parts" />);
        const [bench, parts] = tabs();
        expect(parts!.getAttribute('aria-current')).toBe('page');
        expect(classes(parts!)).toEqual(
            expect.arrayContaining([
                'text-primary-on-wash',
                'before:bg-accent-base',
                'before:h-[3px]',
            ]),
        );
        expect(classes(parts!.querySelector('[data-slot="nav-tab-pill"]')!)).toContain(
            'bg-sidebar-accent',
        );
        expect(bench!.hasAttribute('aria-current')).toBe(false);
        const restPill = classes(bench!.querySelector('[data-slot="nav-tab-pill"]')!);
        expect(restPill).toContain('[&>svg]:opacity-[0.72]');
        expect(restPill).not.toContain('bg-sidebar-accent');
        expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    });

    // Fails if: the counts are read as the capped text, or the number is the only name.
    it('draws the column count at the glyph and says it through a hidden span', () => {
        render(
            <NavTabBar
                label="Workshop"
                countCap={99}
                items={[
                    { label: 'Bench', to: '/bench', count: 120 },
                    { label: 'Bookings', to: '/bookings', count: 3, countTone: 'danger' },
                    { label: 'Parts', to: '/parts', count: 4, countLabel: '4 on order' },
                ]}
            />,
        );
        const [bench, bookings, parts] = tabs();
        const pill = bench!.querySelector('[data-slot="nav-tab-count"]')!;
        expect(pill.getAttribute('aria-hidden')).toBe('true');
        expect(pill.textContent).toBe('99+');
        expect(classes(pill)).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground', 'ring-sidebar', 'absolute']),
        );
        expect(bench!.querySelector('.sr-only')!.textContent).toBe('120');
        expect(classes(bookings!.querySelector('[data-slot="nav-tab-count"]')!)).toEqual(
            expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']),
        );
        expect(parts!.querySelector('.sr-only')!.textContent).toBe('4 on order');
    });

    it('draws no More entry without more', () => {
        render(<NavTabBar label="Workshop" items={BAR} />);
        expect(document.querySelector(MORE_ENTRY)).toBeNull();
        cleanup();
        render(<NavTabBar label="Workshop" items={BAR} more={[]} />);
        expect(document.querySelector(MORE_ENTRY)).toBeNull();
    });

    // Fails if: More is not announced as opening a dialog, or what waits in the sheet is unsaid.
    it('draws More as a dialog button described by what waits in its sheet', () => {
        render(<NavTabBar label="Workshop" items={BAR} more={MORE} />);
        const button = more();
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-haspopup')).toBe('dialog');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.textContent).toContain('More');
        expect(description(button)).toBe('5 waiting');
        const dot = button.querySelector('[data-slot="nav-tab-more-dot"]')!;
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        expect(classes(dot)).toEqual(expect.arrayContaining(['bg-muted-foreground', 'size-2']));
    });

    it('draws More’s dot in the danger tone when any count in the sheet is', () => {
        render(
            <NavTabBar
                label="Workshop"
                items={BAR}
                more={[
                    { label: 'Vans', to: '/vans', count: 2 },
                    { label: 'Recalls', to: '/recalls', count: 1, countTone: 'danger' },
                ]}
            />,
        );
        expect(classes(more().querySelector('[data-slot="nav-tab-more-dot"]')!)).toContain(
            'bg-destructive',
        );
    });

    it('draws no dot and no description when the sheet holds no count', () => {
        render(<NavTabBar label="Workshop" items={BAR} more={[{ label: 'Vans', to: '/vans' }]} />);
        expect(more().hasAttribute('aria-describedby')).toBe(false);
        expect(more().querySelector('[data-slot="nav-tab-more-dot"]')).toBeNull();
    });

    // Fails if: the bar and the sheet are matched apart, so a prefix match marks two places.
    it('marks More when the current page is in its sheet, and no bar entry beside it', () => {
        render(
            <NavTabBar
                label="Workshop"
                items={BAR}
                more={MORE}
                current="/invoices/1042"
                match="prefix"
            />,
        );
        expect(more().getAttribute('data-current')).toBe('');
        expect(classes(more())).toContain('text-primary-on-wash');
        expect(document.querySelector(`${TAB}[aria-current]`)).toBeNull();
    });

    // Fails if: an entry without a destination is a dead anchor, or tells nobody it was pressed.
    it('draws an entry without to as a button that calls onSelect', () => {
        const node: NavNode = { label: 'Scan', icon: glyph };
        const onSelect = vi.fn();
        render(
            <NavTabBar label="Workshop" items={[...BAR.slice(0, 2), node]} onSelect={onSelect} />,
        );
        const scan = tabs()[2]!;
        expect(scan.tagName).toBe('BUTTON');
        expect(scan.getAttribute('type')).toBe('button');
        fireEvent.click(scan);
        expect(onSelect.mock.calls).toEqual([[node]]);
    });

    it('does not draw a section or a group in the bar', () => {
        render(
            <NavTabBar
                label="Workshop"
                items={[
                    ...BAR.slice(0, 2),
                    { label: 'Stock', children: [{ label: 'Bins', to: '/b' }] },
                ]}
            />,
        );
        expect(tabs()).toHaveLength(2);
    });

    it('hands a press on a bar link to onNavigate', () => {
        const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
            event.preventDefault(),
        );
        render(<NavTabBar label="Workshop" items={BAR} onNavigate={onNavigate} />);
        fireEvent.click(tabs()[1]!, { button: 0 });
        expect(onNavigate.mock.calls.map(([to]) => to)).toEqual(['/parts']);
    });

    // Fails if: hideFrom writes a class built from pieces, or null still hides the bar.
    it('hides the bar from md by default, from lg, or at no breakpoint', () => {
        const nav = () => classes(document.querySelector('nav')!);
        render(<NavTabBar label="Workshop" items={BAR} />);
        expect(nav()).toContain('md:hidden');
        cleanup();
        render(<NavTabBar label="Workshop" items={BAR} hideFrom="lg" />);
        expect(nav()).toContain('lg:hidden');
        expect(nav()).not.toContain('md:hidden');
        cleanup();
        render(<NavTabBar label="Workshop" items={BAR} hideFrom={null} />);
        expect(nav().filter((name) => name.endsWith(':hidden'))).toEqual([]);
    });

    // Fails if: a bar outside a frame sits in the flow at the end of the page, or a bar in the
    // frame's slot lies over the content region.
    it('is fixed at the foot of the viewport outside a frame and in the flow inside one', () => {
        render(<NavTabBar label="Workshop" items={BAR} />);
        const outside = classes(document.querySelector('nav')!);
        expect(outside).toEqual(expect.arrayContaining(['fixed', 'bottom-0', 'inset-x-0', 'z-30']));
        expect(outside).toEqual(
            expect.arrayContaining([
                'h-[calc(var(--brix-nav-tab-bar-height,3.5rem)+env(safe-area-inset-bottom))]',
                'pb-[env(safe-area-inset-bottom)]',
                'bg-sidebar',
                'border-sidebar-border',
            ]),
        );
        for (const barOver of ['frame', 'content'] as const) {
            cleanup();
            render(
                <FrameSidebar
                    barOver={barOver}
                    footer={<small>Spoke and Chain</small>}
                    tabBar={<NavTabBar label="Workshop" items={BAR} />}
                >
                    <p>Twelve jobs waiting.</p>
                </FrameSidebar>,
            );
            const region = document.querySelector('[data-slot="frame-tab-bar"]')!;
            expect(classes(region)).toEqual(['shrink-0']);
            expect(region.parentElement!.lastElementChild).toBe(region);
            expect(region.previousElementSibling!.getAttribute('data-slot')).toBe('frame-footer');
            const inside = classes(region.querySelector('nav')!);
            expect(inside).not.toContain('fixed');
            expect(inside).toContain('md:hidden');
        }
    });

    it('sticks the frame’s tab bar row to the foot in document scroll', () => {
        render(
            <FrameSidebar scroll="document" tabBar={<NavTabBar label="Workshop" items={BAR} />} />,
        );
        expect(classes(document.querySelector('[data-slot="frame-tab-bar"]')!)).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'z-30']),
        );
    });

    it('draws no tab bar row without the prop', () => {
        render(
            <FrameSidebar>
                <p>Bench</p>
            </FrameSidebar>,
        );
        expect(document.querySelector('[data-slot="frame-tab-bar"]')).toBeNull();
    });

    describe('the sheet', () => {
        function opened(props: Partial<Parameters<typeof NavTabBar>[0]> = {}) {
            const result = render(
                <NavTabBar label="Workshop" items={BAR} more={MORE} {...props} />,
            );
            act(() => more().focus());
            fireEvent.click(more());
            return result;
        }
        const sheet = () => document.querySelector<HTMLElement>(SHEET);
        const row = (name: string) =>
            [...sheet()!.querySelectorAll<HTMLElement>('[data-slot="nav-item"]')].find(
                (el) => el.firstChild?.textContent === name || el.textContent === name,
            )!;
        const stop = (_to: string, event: { preventDefault(): void }) => event.preventDefault();

        // Fails if: the sheet is the popover ground, unnamed, or draws its own close button.
        it('opens the rest of the navigation in a named sheet on the column’s ground', () => {
            opened();
            expect(more().getAttribute('aria-expanded')).toBe('true');
            const panel = sheet()!;
            expect(panel.getAttribute('role')).toBe('dialog');
            expect(panel.getAttribute('aria-label')).toBe('More');
            expect(classes(panel)).toContain('bg-sidebar');
            expect(panel.querySelector('[data-testid="dialog-close"]')).toBeNull();
            const column = panel.querySelector('[data-slot="nav-sidebar"]')!;
            expect(column.getAttribute('aria-label')).toBe('More');
            expect(classes(column)).toContain('[&_[data-slot=nav-item]]:min-h-11');
            expect(classes(column)).not.toContain('w-54');
            expect(
                [...panel.querySelectorAll('[data-slot="nav-item"]')].map((el) => el.textContent),
            ).toEqual(['Vans', 'Invoices55', 'Settings']);
        });

        it('marks the current row in the sheet', () => {
            opened({ current: '/vans' });
            expect(sheet()!.querySelector('[aria-current="page"]')!.textContent).toBe('Vans');
        });

        // Fails if: a followed row leaves the sheet open over the page it opened, or the focus is
        // lost instead of returning to More.
        it('closes on a followed row and gives the focus back to More', async () => {
            const onNavigate = vi.fn(stop);
            opened({ onNavigate });
            act(() => {
                fireEvent.click(row('Vans'), { button: 0 });
            });
            expect(onNavigate.mock.calls.map(([to]) => to)).toEqual(['/vans']);
            expect(more().getAttribute('aria-expanded')).toBe('false');
            await act(async () => {
                await new Promise((resolve) => setTimeout(resolve, 0));
            });
            expect(document.activeElement).toBe(more());
        });

        it('does not close on a modified press', () => {
            opened({ onNavigate: stop });
            act(() => {
                fireEvent.click(row('Vans'), { button: 0, metaKey: true });
            });
            expect(more().getAttribute('aria-expanded')).toBe('true');
        });

        it('closes on Escape', () => {
            opened();
            act(() => {
                fireEvent.keyDown(sheet()!, { key: 'Escape' });
            });
            expect(more().getAttribute('aria-expanded')).toBe('false');
        });

        it('pins the sheet footer below the rows', () => {
            opened({ sheetFooter: <b>Mara Linden</b> });
            expect(sheet()!.querySelector('[data-slot="nav-sidebar-footer"]')!.textContent).toBe(
                'Mara Linden',
            );
            expect(classes(sheet()!.querySelector('[data-slot="nav-sidebar-column"]')!)).toContain(
                'h-full',
            );
        });
    });
});
