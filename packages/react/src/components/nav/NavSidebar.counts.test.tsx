import { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { NavItem } from './NavItem';
import { NavSection } from './NavSection';
import { NavSidebar } from './NavSidebar';
import type { NavNode } from './navNode';

installDomShims();

function Icon() {
    return <svg data-testid="icon" />;
}

const PLAIN: NavNode[] = [
    { label: 'Today', to: '/today', icon: <Icon /> },
    {
        section: 'Shelf',
        children: [
            { label: 'Parts', to: '/parts', icon: <Icon /> },
            { label: 'Price list', icon: <Icon /> },
        ],
    },
];

afterEach(cleanup);

describe('NavSidebar without the new props', () => {
    // Fails if: a column, a rail or a drawer that passes no count and no brand draws anything
    // other than it did before counts existed.
    it('keeps today’s rows without counts', () => {
        expect(
            render(<NavSidebar items={PLAIN} current="/today" />).container.innerHTML,
        ).toMatchInlineSnapshot(
            `"<nav data-slot="nav-sidebar" class="flex w-54 shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3"><a href="/today" data-slot="nav-item" aria-current="page" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer bg-sidebar-accent text-primary-on-wash font-[650] before:absolute before:-start-2 before:inset-y-1.5 before:w-[3px] before:rounded-e-[3px] before:bg-accent-base before:content-[&quot;&quot;]"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-100"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Today</span></a><div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px"><div data-slot="nav-section-header" class="flex items-center gap-1.5 px-2 pt-[11px] pb-1"><span data-slot="nav-section-title" class="min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Shelf</span></div><a href="/parts" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Parts</span></a><div data-slot="nav-item" class="relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px]"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Price list</span></div></div></nav>"`,
        );
        cleanup();
        expect(
            render(<NavSidebar items={PLAIN} collapsed />).container.innerHTML,
        ).toMatchInlineSnapshot(
            `"<nav data-slot="nav-sidebar" data-rail="" class="flex shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar pt-2 pb-3 w-14 items-center px-1.5 [&amp;&gt;[data-slot=nav-section]:not([data-slot=nav-section]~[data-slot=nav-section])&gt;[data-slot=nav-section-rail-sep]]:hidden"><a href="/today" data-slot="nav-item" aria-label="Today" title="Today" class="relative flex min-w-0 items-center gap-[9px] rounded-md font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-[13px] cursor-pointer h-[34px] w-[38px] justify-center px-0 before:-start-1.5"><span data-slot="nav-icon" class="inline-flex shrink-0 items-center justify-center opacity-[0.72] size-4 [&amp;&gt;svg]:size-4"><svg data-testid="icon"></svg></span></a><div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px"><div data-slot="nav-section-rail-sep" aria-hidden="true" class="my-1.5 h-px w-[22px] flex-none justify-self-center bg-sidebar-border"></div><span class="sr-only">Shelf</span><a href="/parts" data-slot="nav-item" aria-label="Parts" title="Parts" class="relative flex min-w-0 items-center gap-[9px] rounded-md font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-[13px] cursor-pointer h-[34px] w-[38px] justify-center px-0 before:-start-1.5"><span data-slot="nav-icon" class="inline-flex shrink-0 items-center justify-center opacity-[0.72] size-4 [&amp;&gt;svg]:size-4"><svg data-testid="icon"></svg></span></a><div data-slot="nav-item" title="Price list" class="relative flex min-w-0 cursor-default items-center gap-[9px] rounded-md font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-[13px] h-[34px] w-[38px] justify-center px-0 before:-start-1.5"><span data-slot="nav-icon" class="inline-flex shrink-0 items-center justify-center opacity-[0.72] size-4 [&amp;&gt;svg]:size-4"><svg data-testid="icon"></svg></span><span class="sr-only">Price list</span></div></div></nav>"`,
        );
    });

    it('keeps today’s drawer without brand', () => {
        render(<NavSidebar drawer open items={PLAIN} aria-label="Main" />);
        const panel = document.querySelector<HTMLElement>('[role="dialog"]')!;
        expect(panel.className).toMatchInlineSnapshot(
            `"fixed z-50 bg-popover text-popover-foreground ring-foreground/10 shadow-xl ring-1 focus:outline-none inset-y-0 start-0 max-h-none rounded-none starting:-translate-x-full rtl:starting:translate-x-full transition-transform duration-200 ease-out motion-reduce:transition-none grid grid-rows-[minmax(0,1fr)_auto] max-w-[85vw] w-54 gap-0 p-0"`,
        );
        expect(panel.querySelector('nav')!.outerHTML).toMatchInlineSnapshot(
            `"<nav aria-label="Main" data-slot="nav-sidebar" class="flex shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3 min-h-full w-full max-w-full"><a href="/today" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Today</span></a><div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px"><div data-slot="nav-section-header" class="flex items-center gap-1.5 px-2 pt-[11px] pb-1"><span data-slot="nav-section-title" class="min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Shelf</span></div><a href="/parts" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Parts</span></a><div data-slot="nav-item" class="relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px]"><span data-slot="nav-icon" class="inline-flex size-[15px] shrink-0 items-center justify-center [&amp;&gt;svg]:size-[15px] opacity-[0.72]"><svg data-testid="icon"></svg></span><span class="min-w-0 flex-1 truncate text-start">Price list</span></div></div></nav>"`,
        );
    });

    it('keeps a markup row without a count', () => {
        expect(
            render(
                <NavSidebar>
                    <NavSection title="Bench">
                        <NavItem to="/jobs" current>
                            Jobs
                        </NavItem>
                        <NavItem>Notes</NavItem>
                    </NavSection>
                </NavSidebar>,
            ).container.innerHTML,
        ).toMatchInlineSnapshot(
            `"<nav data-slot="nav-sidebar" class="flex w-54 shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3"><div data-slot="nav-section" class="grid shrink-0 grid-cols-[minmax(0,1fr)] gap-px"><div data-slot="nav-section-header" class="flex items-center gap-1.5 px-2 pt-[11px] pb-1"><span data-slot="nav-section-title" class="min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Bench</span></div><a href="/jobs" data-slot="nav-item" aria-current="page" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer bg-sidebar-accent text-primary-on-wash font-[650] before:absolute before:-start-2 before:inset-y-1.5 before:w-[3px] before:rounded-e-[3px] before:bg-accent-base before:content-[&quot;&quot;]"><span class="min-w-0 flex-1 truncate text-start">Jobs</span></a><div data-slot="nav-item" class="relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px]"><span class="min-w-0 flex-1 truncate text-start">Notes</span></div></div></nav>"`,
        );
    });
});

const COUNTED: NavNode[] = [
    { label: 'Today', to: '/today', icon: <Icon /> },
    { label: 'Jobs', to: '/jobs', icon: <Icon />, count: 12 },
    { label: 'Messages', to: '/messages', icon: <Icon />, count: 3, countTone: 'danger' },
    {
        section: 'Shelf',
        children: [
            {
                label: 'Parts',
                to: '/parts',
                icon: <Icon />,
                count: 120,
                countTone: 'danger',
                countLabel: '120 to reorder',
            },
            { label: 'Price list', to: '/prices', icon: <Icon />, count: 0 },
            { label: 'Opening hours', to: '/hours', icon: <Icon />, count: Number.NaN },
        ],
    },
];

const row = (root: ParentNode, name: string) =>
    [...root.querySelectorAll<HTMLElement>('[data-slot="nav-item"]')].find((item) =>
        item.textContent?.includes(name),
    )!;
const classes = (element: Element | null) => (element?.getAttribute('class') ?? '').split(/\s+/);

describe('NavSidebar counts', () => {
    it('draws a neutral and a danger count', () => {
        const { container } = render(<NavSidebar items={COUNTED} />);
        const jobs = row(container, 'Jobs').querySelector('[aria-hidden="true"]')!;
        expect(jobs.textContent).toBe('12');
        expect(classes(jobs)).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground', 'rounded-full', 'ms-auto']),
        );
        const messages = row(container, 'Messages').querySelector('[aria-hidden="true"]');
        expect(classes(messages)).toEqual(
            expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']),
        );
    });

    it('reads a capped count in full', () => {
        const { container } = render(<NavSidebar items={COUNTED} countCap={99} />);
        const parts = row(container, 'Parts');
        expect(parts.querySelector('[aria-hidden="true"]')!.textContent).toBe('99+');
        expect(parts.querySelector('.sr-only')!.textContent).toBe('120 to reorder');
        expect(row(container, 'Jobs').querySelector('.sr-only')!.textContent).toBe('12');
    });

    it('draws nothing for zero or NaN', () => {
        const { container } = render(<NavSidebar items={COUNTED} />);
        for (const name of ['Price list', 'Opening hours']) {
            const item = row(container, name);
            expect(item.querySelector('[aria-hidden="true"]')).toBeNull();
            expect(item.querySelector('.sr-only')).toBeNull();
        }
    });

    it('draws a number up to nine and a dot above nine in the rail', () => {
        const { container } = render(<NavSidebar items={COUNTED} collapsed />);
        const mark = (label: string) =>
            container.querySelector(
                `[data-slot="nav-item"][title="${label}"] [aria-hidden="true"]`,
            );
        expect(mark('Messages')!.textContent).toBe('3');
        expect(classes(mark('Messages'))).toEqual(
            expect.arrayContaining([
                'bg-destructive',
                'text-destructive-foreground',
                'ring-sidebar',
            ]),
        );
        expect(mark('Parts')!.textContent).toBe('');
        expect(classes(mark('Parts'))).toEqual(
            expect.arrayContaining(['size-2', 'bg-destructive', 'ring-sidebar']),
        );
        expect(classes(mark('Jobs'))).toContain('bg-muted-foreground');
    });

    it("puts the count in a rail row's name", () => {
        const { container } = render(<NavSidebar items={COUNTED} collapsed />);
        const name = (label: string) =>
            container.querySelector(`[title="${label}"]`)!.getAttribute('aria-label');
        expect(name('Parts')).toBe('Parts, 120 to reorder');
        expect(name('Messages')).toBe('Messages, 3');
        expect(name('Today')).toBe('Today');
    });

    it('reports what is waiting', () => {
        const objects = vi.fn();
        render(<NavSidebar items={COUNTED} onWaitingChange={objects} />);
        expect(objects.mock.calls).toEqual([[135]]);
        cleanup();

        const markup = vi.fn();
        function Menu() {
            const [extra, setExtra] = useState(3);
            return (
                <>
                    <button type="button" data-testid="more" onClick={() => setExtra(5)} />
                    <NavSidebar onWaitingChange={markup}>
                        <NavItem to="/jobs" count={12}>
                            Jobs
                        </NavItem>
                        <NavItem to="/messages" count={extra} countTone="danger">
                            Messages
                        </NavItem>
                        <NavItem to="/today">Today</NavItem>
                    </NavSidebar>
                </>
            );
        }
        render(<Menu />);
        expect(markup.mock.calls).toEqual([[15]]);
        act(() => document.querySelector<HTMLButtonElement>('[data-testid="more"]')!.click());
        expect(markup.mock.calls).toEqual([[15], [17]]);
    });

    it('says nothing from a shut markup drawer', () => {
        const waiting = vi.fn();
        render(
            <NavSidebar drawer open={false} onWaitingChange={waiting}>
                <NavItem to="/jobs" count={4}>
                    Jobs
                </NavItem>
            </NavSidebar>,
        );
        expect(waiting).not.toHaveBeenCalled();
    });
});

describe('NavSidebar, the complete drawer', () => {
    const brand = <span data-testid="brand">Spoke &amp; Chain</span>;

    it('focuses the close button of a complete drawer', () => {
        const open = vi.fn();
        render(
            <NavSidebar
                drawer
                open
                items={PLAIN}
                aria-label="Main"
                brand={brand}
                onOpenChange={open}
            />,
        );
        const close = document.querySelector<HTMLButtonElement>(
            '[data-slot="nav-sidebar-head"] button',
        )!;
        expect(close.getAttribute('aria-label')).toBe('Close menu');
        expect(close.getAttribute('type')).toBe('button');
        expect(document.activeElement).toBe(close);
        expect(
            document.querySelector('[data-slot="nav-sidebar-head"] [data-testid="brand"]'),
        ).not.toBeNull();
        act(() => close.click());
        expect(open).toHaveBeenCalledWith(false);
    });

    it('widens only a drawer with a brand', () => {
        render(<NavSidebar drawer open items={PLAIN} aria-label="Main" brand={brand} />);
        const list = classes(document.querySelector('[role="dialog"]'));
        expect(list).toEqual(expect.arrayContaining(['w-[min(85vw,288px)]', 'max-w-none']));
        expect(list).not.toContain('w-54');
        expect(list).not.toContain('max-w-[85vw]');
    });

    it('puts the header and the footer beside the nav, not in it', () => {
        render(
            <NavSidebar
                drawer
                open
                items={PLAIN}
                aria-label="Main"
                brand={brand}
                footer={<b data-testid="footer" />}
            />,
        );
        const column = document.querySelector('[data-slot="nav-sidebar-column"]')!;
        const children = [...column.children].map((child) => child.getAttribute('data-slot'));
        expect(children).toEqual(['nav-sidebar-head', 'nav-sidebar', 'nav-sidebar-footer']);
        expect(column.querySelector('nav')!.getAttribute('aria-label')).toBe('Main');
    });

    it('draws no header outside a drawer', () => {
        const { container } = render(<NavSidebar items={PLAIN} brand={brand} />);
        expect(container.querySelector('[data-testid="brand"]')).toBeNull();
        expect(container.querySelector('[data-slot="nav-sidebar-column"]')).toBeNull();
    });
});
