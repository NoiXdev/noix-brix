import { cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageHeader } from './PageHeader';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('PageHeader', () => {
    it('renders a real h1 by default', () => {
        const { container } = render(<PageHeader title="#1042 Brake service" />);
        const heading = container.querySelector('h1')!;
        expect(heading.textContent).toBe('#1042 Brake service');
        expect([...heading.classList]).toEqual(
            expect.arrayContaining([
                'sm:text-[22px]',
                'font-heading',
                'font-bold',
                'text-foreground',
            ]),
        );
    });

    it('renders the level it is given', () => {
        const { container } = render(<PageHeader title="Brake service" titleAs="h2" />);
        expect(container.querySelector('h1')).toBeNull();
        expect(container.querySelector('h2')!.textContent).toBe('Brake service');
    });

    it('takes a node as the title', () => {
        const { container } = render(
            <PageHeader
                title={
                    <>
                        <span>#1042</span> Brake service
                    </>
                }
            />,
        );
        expect(container.querySelector('h1')!.textContent).toBe('#1042 Brake service');
    });

    it('keeps the badges out of the heading', () => {
        const { container } = render(
            <PageHeader
                title="#1042 Brake service"
                badges={<span data-testid="badge">On the bench</span>}
            />,
        );
        const heading = container.querySelector('h1')!;
        expect(heading.textContent).toBe('#1042 Brake service');
        const badge = container.querySelector('[data-testid="badge"]')!;
        expect(heading.contains(badge)).toBe(false);
        expect(heading.parentElement).toBe(badge.parentElement);
    });

    it('draws a leading node before the title block, outside the heading', () => {
        const { container } = render(
            <PageHeader
                title="Mara Linden"
                backTo="/customers"
                backLabel="Customers"
                leading={
                    <span data-testid="disc" aria-hidden="true">
                        ML
                    </span>
                }
                badges={<span data-testid="badge">Regular</span>}
            />,
        );
        const disc = container.querySelector('[data-testid="disc"]')!;
        const heading = container.querySelector('h1')!;
        expect(heading.contains(disc)).toBe(false);
        expect(heading.textContent).toBe('Mara Linden');
        const slot = container.querySelector('[data-slot="page-header-leading"]')!;
        const row = slot.parentElement!;
        expect(row.className).toContain('items-center');
        expect(row.children[0]).toBe(slot);
        expect(row.contains(container.querySelector('[data-testid="badge"]'))).toBe(true);
        expect(row.contains(container.querySelector('[data-slot="page-header-back"]'))).toBe(false);
    });

    it('draws no leading wrapper without the node', () => {
        const { container } = render(<PageHeader title="Mara Linden" />);
        expect(container.querySelector('[data-slot="page-header-leading"]')).toBeNull();
        const identity = container.querySelector('[data-slot="page-identity"]')!;
        expect(identity.firstElementChild!.className).toContain('flex-wrap');
    });

    it('pins the identity markup without leading', () => {
        const { container } = render(
            <PageHeader
                title="Mara Linden"
                backTo="/customers"
                backLabel="Customers"
                description="Customer since 2019"
                badges={<span data-testid="badge">Regular</span>}
            />,
        );
        expect(
            container.querySelector('[data-slot="page-identity"]')!.outerHTML,
        ).toMatchInlineSnapshot(
            `"<div data-slot="page-identity" class="min-w-0 grow shrink basis-full sm:basis-[280px]"><a href="/customers" data-slot="page-header-back" class="text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m15 18-6-6 6-6"></path></svg>Customers</a><div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5"><h1 class="text-foreground font-heading text-[19px] leading-tight font-bold [overflow-wrap:anywhere] sm:text-[22px] [[data-brix-page-density=compact]_[data-brix-page-shape]_&amp;]:mt-px [[data-brix-page-density=compact]_[data-brix-page-shape]_&amp;]:text-base [[data-brix-page-density=dense]_[data-brix-page-shape]_&amp;]:mt-0 [[data-brix-page-density=dense]_[data-brix-page-shape]_&amp;]:text-[0.9375rem]"><bdi>Mara Linden</bdi></h1><span data-testid="badge">Regular</span></div><p class="text-muted-foreground mt-1 max-w-[70ch] text-[13.5px]">Customer since 2019</p></div>"`,
        );
    });

    it('draws every kind of description beside the disc, in the title block', () => {
        const blockFor = (description: ReactNode) => {
            const { container, unmount } = render(
                <PageHeader
                    title="Mara Linden"
                    description={description}
                    leading={<span data-testid="disc">ML</span>}
                />,
            );
            const disc = container.querySelector('[data-testid="disc"]')!;
            const row = disc.parentElement!.parentElement!;
            expect(row.getAttribute('data-slot')).toBe('page-header-leading-row');
            const block = row.children[1] as HTMLElement;
            const out = {
                p: block.querySelector('p')?.textContent ?? null,
                node: block.querySelector('[data-slot="page-description"]')?.textContent ?? null,
                count: block.children.length,
            };
            unmount();
            return out;
        };
        expect(blockFor('Customer since 2019')).toEqual({
            p: 'Customer since 2019',
            node: null,
            count: 2,
        });
        expect(blockFor('')).toEqual({ p: null, node: null, count: 1 });
        expect(blockFor(<span>Three bikes</span>)).toEqual({
            p: null,
            node: 'Three bikes',
            count: 2,
        });
        expect(blockFor(undefined)).toEqual({ p: null, node: null, count: 1 });
    });

    it('keeps the density hooks', () => {
        const { container } = render(
            <PageHeader
                title="#1042 Brake service"
                backTo="/jobs"
                backLabel="Jobs"
                actions={<button type="button">Print</button>}
            />,
        );
        const head = container.querySelector('[data-slot="page-head"]')!;
        const identity = head.querySelector('[data-slot="page-identity"]')!;
        expect(identity.parentElement).toBe(head);
        expect(identity.querySelector('h1')).not.toBeNull();
        const actions = [...head.children].filter((child) => !child.hasAttribute('data-slot'));
        expect(actions).toHaveLength(1);
        expect(actions[0]!.tagName).toBe('DIV');
        expect(actions[0]!.querySelector(':scope > button')?.textContent).toBe('Print');
        expect(identity.firstElementChild?.tagName).toBe('A');
    });

    it('draws the back link with its words and a caret', () => {
        const { container } = render(
            <PageHeader title="#1042 Brake service" backTo="/jobs" backLabel="Jobs" />,
        );
        const link = container.querySelector('a')!;
        expect(link.getAttribute('href')).toBe('/jobs');
        expect(link.textContent).toBe('Jobs');
        expect(link.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        expect([...link.classList]).toEqual(
            expect.arrayContaining(['focus-visible:ring-2', 'focus-visible:ring-offset-2']),
        );
    });

    it('follows the back link through the door', () => {
        const onNavigate = vi.fn((_to: string, event: { preventDefault: () => void }) =>
            event.preventDefault(),
        );
        const { container } = render(
            <PageHeader title="Brake" backTo="/jobs" backLabel="Jobs" onNavigate={onNavigate} />,
        );
        const link = container.querySelector('a')!;
        fireEvent.click(link, { button: 0, ctrlKey: true });
        expect(onNavigate).not.toHaveBeenCalled();
        fireEvent.click(link, { button: 0 });
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs');
    });

    it('takes a back node in place of the drawn link', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                backTo="/jobs"
                backLabel="Jobs"
                back={<a href="/customers">Customers</a>}
            />,
        );
        expect(container.querySelectorAll('a')).toHaveLength(1);
        expect(container.querySelector('a')!.textContent).toBe('Customers');
    });

    it("keeps today's nothing without backTo", () => {
        const { container } = render(<PageHeader title="Brake service" />);
        expect(container.querySelector('a')).toBeNull();
        const identity = container.querySelector('[data-slot="page-identity"]')!;
        expect(identity.firstElementChild?.querySelector('h1')).not.toBeNull();
        expect(container.querySelector('[data-slot="page-header-tabs"]')).toBeNull();
        expect(container.querySelector('[data-slot="page-head"]')!.children).toHaveLength(1);
    });

    it('draws the description and the tabs under the head', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                description="Mara Linden · city bike"
                tabs={<nav>Work</nav>}
            />,
        );
        expect(container.querySelector('p')!.textContent).toBe('Mara Linden · city bike');
        const root = container.querySelector('[data-slot="page-header"]')!;
        expect([...root.children].map((child) => child.getAttribute('data-slot'))).toEqual([
            'page-head',
            'page-header-tabs',
        ]);
        expect([...root.querySelector('[data-slot="page-header-tabs"]')!.classList]).toEqual(
            expect.arrayContaining(['px-3.5', 'sm:px-[18px]']),
        );
    });

    it('warns in development about a back link with no words', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(<PageHeader title="Brake service" backTo="/jobs" />);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('backLabel'));
    });
    it('draws the phone form the page draws: 19px, 14px of padding, actions under the identity', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                actions={<button type="button">Mark ready</button>}
            />,
        );
        expect([...container.querySelector('h1')!.classList]).toEqual(
            expect.arrayContaining(['text-[19px]', 'sm:text-[22px]']),
        );
        expect([...container.querySelector('[data-slot="page-head"]')!.classList]).toEqual(
            expect.arrayContaining(['p-3.5', 'sm:px-[18px]', 'sm:py-4']),
        );
        expect([...container.querySelector('[data-slot="page-identity"]')!.classList]).toEqual(
            expect.arrayContaining(['basis-full', 'sm:basis-[280px]', 'grow', 'shrink']),
        );
    });

    it('wraps a long unbroken title and isolates it', () => {
        const { container } = render(<PageHeader title="invoice-2026-12-10-final.pdf" />);
        const heading = container.querySelector('h1')!;
        expect(heading.classList).toContain('[overflow-wrap:anywhere]');
        expect(heading.querySelector('bdi')!.textContent).toBe('invoice-2026-12-10-final.pdf');
    });

    it('takes the page density at any heading level, and its tabs with it', () => {
        const { container } = render(
            <PageHeader title="Brake service" titleAs="h2" tabs={<nav>Work</nav>} />,
        );
        expect([...container.querySelector('h2')!.classList]).toEqual(
            expect.arrayContaining([
                '[[data-brix-page-density=compact]_[data-brix-page-shape]_&]:text-base',
                '[[data-brix-page-density=dense]_[data-brix-page-shape]_&]:text-[0.9375rem]',
            ]),
        );
        expect([...container.querySelector('[data-slot="page-header-tabs"]')!.classList]).toEqual(
            expect.arrayContaining([
                '[[data-brix-page-density=compact]_[data-brix-page-shape]_&]:px-3.5',
                '[[data-brix-page-density=dense]_[data-brix-page-shape]_&]:px-3',
            ]),
        );
    });

    it('warns in development about a header with no title', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(<PageHeader />);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('title'));
        warn.mockClear();
        render(<PageHeader title="Brake service" />);
        expect(warn).not.toHaveBeenCalled();
    });
});

describe('PageHeader description', () => {
    const DESCRIPTION = ['text-muted-foreground', 'mt-1', 'max-w-[70ch]', 'text-[13.5px]'];
    const identity = (container: HTMLElement) =>
        container.querySelector('[data-slot="page-identity"]')!;

    it("draws a string description in today's sentence", () => {
        const { container } = render(
            <PageHeader title="Brake service" description="Mara Linden · city bike" />,
        );
        const line = container.querySelector('p')!;
        expect(line.textContent).toBe('Mara Linden · city bike');
        expect([...line.classList]).toEqual(DESCRIPTION);
        expect(line.hasAttribute('data-slot')).toBe(false);
        expect(container.querySelector('[data-slot="page-description"]')).toBeNull();
    });

    it('draws a number in the sentence too', () => {
        const { container } = render(<PageHeader title="Brake service" description={0} />);
        expect(container.querySelector('p')!.textContent).toBe('0');
        expect([...container.querySelector('p')!.classList]).toEqual(DESCRIPTION);
    });

    it('draws a node in a plain block, without the sentence', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                description={
                    <dl data-testid="meta">
                        <dt>Owner</dt>
                        <dd>Mara Linden</dd>
                    </dl>
                }
            />,
        );
        const block = container.querySelector('[data-slot="page-description"]')!;
        expect(block.tagName).toBe('DIV');
        expect([...block.classList]).toEqual(['mt-1']);
        expect(block.querySelector('[data-testid="meta"]')).not.toBeNull();
        expect(container.querySelector('p')).toBeNull();
        expect(identity(container).lastElementChild).toBe(block);
    });

    it('draws nothing under the heading without a description', () => {
        const { container } = render(<PageHeader title="Brake service" />);
        expect(identity(container).children).toHaveLength(1);
    });

    it.each([
        ['null', null],
        ['false', false],
        ['an empty string', ''],
        ['undefined', undefined],
    ])('draws nothing for %s', (_name, description) => {
        const { container } = render(
            <PageHeader title="Brake service" description={description} />,
        );
        expect(identity(container).children).toHaveLength(1);
        expect(container.querySelector('[data-slot="page-description"]')).toBeNull();
    });

    // Fails if: a list with nothing to draw (`facts.map(...)` over no facts) draws an empty block
    // under the heading, where the Vue slot given nothing draws none.
    it.each([
        ['an empty list', []],
        ['a list of nothing drawable', [null, undefined, false, true, '']],
        ['nested lists of nothing drawable', [[], [null, ['']], [[false]]]],
    ])('draws nothing for %s', (_name, description) => {
        const { container } = render(
            <PageHeader title="Brake service" description={description} />,
        );
        expect(identity(container).children).toHaveLength(1);
        expect(container.querySelector('[data-slot="page-description"]')).toBeNull();
    });

    it.each([
        ['a list with one node', [null, <span key="owner">Mara Linden</span>]],
        ['a node deep in nested lists', [[], [null, [<span key="owner">Mara Linden</span>]]]],
        ['a number in a list', [false, 0]],
    ])('draws the block for %s', (_name, description) => {
        const { container } = render(
            <PageHeader title="Brake service" description={description} />,
        );
        const block = container.querySelector('[data-slot="page-description"]')!;
        expect(block).not.toBeNull();
        expect(identity(container).lastElementChild).toBe(block);
    });

    it('keeps the actions, badges and tabs where they were beside a node', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                description={<span>Mara Linden</span>}
                badges={<span data-testid="badge">On the bench</span>}
                actions={<button type="button">Mark done</button>}
                tabs={<nav>Work</nav>}
            />,
        );
        const heading = container.querySelector('h1')!;
        expect(heading.querySelector('[data-testid="badge"]')).toBeNull();
        expect(heading.parentElement!.querySelector('[data-testid="badge"]')).not.toBeNull();
        const head = container.querySelector('[data-slot="page-head"]')!;
        expect(head.children).toHaveLength(2);
        expect(head.children[1]!.textContent).toBe('Mark done');
        const root = container.querySelector('[data-slot="page-header"]')!;
        expect([...root.children].map((child) => child.getAttribute('data-slot'))).toEqual([
            'page-head',
            'page-header-tabs',
        ]);
        expect([...identity(container).children].map((c) => c.getAttribute('data-slot'))).toEqual([
            null,
            'page-description',
        ]);
    });
});
