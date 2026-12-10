import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { LinkDoorProvider } from '../../linkDoor';
import { Breadcrumbs } from './Breadcrumbs';
import type { BreadcrumbItem } from './trail';

installDomShims();

const TRAIL: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/' },
    { label: 'Customers', to: '/customers' },
    { label: 'Mara Linden', to: '/customers/1' },
    { label: 'Jobs', to: '/jobs' },
    { label: 'Job #1042' },
];

/** A `ResizeObserver` whose callbacks the suite fires itself. */
const observers: Array<() => void> = [];
const live: Observer[] = [];
class Observer {
    target: Element | undefined;
    disconnected = false;
    constructor(public callback: () => void) {
        observers.push(callback);
        live.push(this);
    }
    observe(el: Element): void {
        this.target = el;
    }
    unobserve(): void {}
    disconnect(): void {
        this.disconnected = true;
    }
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    observers.length = 0;
    live.length = 0;
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
});

type Props = Partial<ComponentProps<typeof Breadcrumbs>>;
const draw = (props: Props = {}) => <Breadcrumbs items={TRAIL} {...props} />;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function mountTrail(props: Props = {}) {
    const result = render(draw(props));
    await settle();
    return {
        ...result,
        async setProps(next: Props) {
            result.rerender(draw(next));
            await settle();
        },
    };
}

const nav = () => document.querySelector<HTMLElement>('nav')!;
const items = () => [...document.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-item"]')];
const links = () => [...document.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')];
const more = () => document.querySelector<HTMLElement>('[data-slot="breadcrumbs-more"]');
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const rows = () => [...(panel()?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
const tip = () => document.querySelector<HTMLElement>('[data-slot="tooltip"]');
const trail = () =>
    items().map((li) =>
        li.querySelector('[data-slot="breadcrumbs-more"]')
            ? '…'
            : li.querySelector('[data-slot="breadcrumbs-link"],[data-slot="breadcrumbs-current"]')!
                  .textContent,
    );

/** A menu trigger opens on the pointer down of a primary press. */
async function openMenu(): Promise<void> {
    fireEvent.pointerDown(more()!, { button: 0, pointerType: 'mouse' });
    await settle();
}

/** The width mocks: jsdom has no layout, so the suite says what each part measures. */
const width = { available: 1000, level: 100, more: 30 };
function mockLayout(cut: (el: HTMLElement) => boolean = () => false): void {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        get(this: HTMLElement) {
            if (this.getAttribute('data-slot') === 'breadcrumbs') return width.available;
            if (this.getAttribute('data-slot') === 'breadcrumbs-link') return cut(this) ? 50 : 100;
            return 0;
        },
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
        configurable: true,
        get(this: HTMLElement) {
            if (this.getAttribute('data-slot') === 'breadcrumbs-list') {
                return [...this.children].reduce(
                    (sum, li) =>
                        sum +
                        (li.querySelector('[data-slot="breadcrumbs-more"]')
                            ? width.more
                            : width.level),
                    0,
                );
            }
            if (this.getAttribute('data-slot') === 'breadcrumbs-link') return 100;
            return 0;
        },
    });
}

async function resize(available: number): Promise<void> {
    width.available = available;
    await act(async () => live.filter((o) => !o.disconnected).forEach((o) => o.callback()));
    await settle();
}

/**
 * A trail in a flex row beside a sibling that takes `sibling` pixels, modelled from the CSS: a nav
 * that takes the width of its box (`w-full`) is handed the room the sibling leaves, and one that
 * does not is content-sized there and shrink-wraps the trail it draws.
 */
const row = { width: 1000, sibling: 120 };
function mockRow(): void {
    mockLayout();
    const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth')!.get!;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        get(this: HTMLElement) {
            if (this.getAttribute('data-slot') === 'breadcrumbs') {
                const room = row.width - row.sibling;
                if (this.classList.contains('w-full')) return room;
                return Math.min(room, scroll.call(this.querySelector('ol')!) as number);
            }
            if (this.getAttribute('data-slot') === 'breadcrumbs-link') return 100;
            return 0;
        },
    });
}

async function resizeRow(next: number): Promise<void> {
    row.width = next;
    await act(async () => live.filter((o) => !o.disconnected).forEach((o) => o.callback()));
    await settle();
}

describe('Breadcrumbs', () => {
    // Fails if: the landmark, its name or the ordered list is lost.
    it('renders a nav named Breadcrumb holding an ordered list', async () => {
        await mountTrail();
        expect(nav().getAttribute('aria-label')).toBe('Breadcrumb');
        expect(document.querySelector('nav > ol')).not.toBeNull();
        expect(document.querySelectorAll('ol > li')).toHaveLength(5);
        expect(nav().getAttribute('data-slot')).toBe('breadcrumbs');
    });

    // Fails if: `label` stops naming the nav, or the label contract is bypassed.
    it('takes the nav name from the label prop, then from the label contract', async () => {
        const first = await mountTrail({ label: 'Pfad' });
        expect(nav().getAttribute('aria-label')).toBe('Pfad');
        first.unmount();
        render(
            <UiLabelsProvider labels={{ breadcrumbsLabel: 'Navigationspfad' }}>
                {draw()}
            </UiLabelsProvider>,
        );
        expect(nav().getAttribute('aria-label')).toBe('Navigationspfad');
    });

    // Fails if: the last entry becomes a link, or loses its mark.
    it('marks the last entry as the current page and not a link', async () => {
        await mountTrail();
        const last = items().at(-1)!;
        const current = last.querySelector('[data-slot="breadcrumbs-current"]')!;
        expect(current.getAttribute('aria-current')).toBe('page');
        expect(current.textContent).toBe('Job #1042');
        expect(last.querySelector('a')).toBeNull();
        expect(last.querySelector('[href]')).toBeNull();
        expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    });

    // Fails if: a trail of one grows a separator.
    it('a trail of one is a list of one with no separator', async () => {
        await mountTrail({ items: [{ label: 'Workshop', to: '/' }] });
        expect(items()).toHaveLength(1);
        expect(document.querySelector('[data-slot="breadcrumbs-separator"]')).toBeNull();
        expect(document.querySelector('[data-slot="breadcrumbs-current"]')!.textContent).toBe(
            'Workshop',
        );
    });

    // Fails if: an empty list draws an empty landmark.
    it('renders nothing for an empty trail', async () => {
        const { container } = await mountTrail({ items: [] });
        expect(container.innerHTML).toBe('');
    });

    // Fails if: a separator reaches assistive technology.
    it('hides every separator from assistive technology', async () => {
        await mountTrail();
        const separators = [...document.querySelectorAll('[data-slot="breadcrumbs-separator"]')];
        expect(separators).toHaveLength(4);
        for (const separator of separators) {
            expect(separator.getAttribute('aria-hidden')).toBe('true');
            expect(separator.querySelector('svg')).not.toBeNull();
        }
    });

    it('takes a separator from the node', async () => {
        await mountTrail({ separator: '/' });
        const separators = [...document.querySelectorAll('[data-slot="breadcrumbs-separator"]')];
        expect(separators.map((el) => el.textContent)).toEqual(['/', '/', '/', '/']);
        expect(separators.every((el) => el.getAttribute('aria-hidden') === 'true')).toBe(true);
        expect(document.querySelector('[data-slot="breadcrumbs-separator"] svg')).toBeNull();
    });

    // Fails if: a class string drifts from the one the other package keeps.
    it('draws the class strings of the record', async () => {
        await mountTrail();
        expect(nav().className).toBe('w-full min-w-0');
        expect(document.querySelector('ol')!.className).toBe(
            'm-0 flex min-w-0 list-none items-center gap-0.5 p-0 text-[13px]',
        );
        expect(items()[0]!.className).toBe('flex min-w-0 items-center gap-0.5 shrink-0');
        expect(items()[1]!.className).toBe('flex min-w-0 items-center gap-0.5');
        expect(links()[0]!.className).toContain('max-w-[16ch] truncate');
        expect(document.querySelector('[data-slot="breadcrumbs-current"]')!.className).toBe(
            'truncate px-[5px] py-0.5 font-semibold text-foreground',
        );
        expect(document.querySelector('[data-slot="breadcrumbs-separator"]')!.className).toBe(
            'inline-flex shrink-0 text-muted-foreground opacity-60',
        );
    });

    // Fails if: `className` or attributes land anywhere but the nav.
    it('class lands on the nav', async () => {
        const ref = createRef<HTMLElement>();
        await mountTrail({ className: 'bg-muted', id: 'trail', ref });
        expect(nav().className).toBe('w-full min-w-0 bg-muted');
        expect(nav().id).toBe('trail');
        expect(ref.current).toBe(nav());
    });

    // Fails if: the spread order lets a consumer mark a second page.
    it("the consumer's aria-current cannot mark a second page", async () => {
        await mountTrail({ 'aria-current': 'page' } as Props);
        expect(nav().hasAttribute('aria-current')).toBe(false);
        expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    });

    // Fails if: a crumb without a destination takes a tab stop or becomes a dead anchor.
    it('draws a crumb with no destination as text', async () => {
        await mountTrail({ items: [{ label: 'Archive' }, { label: 'Job #1042' }] });
        expect(links()[0]!.tagName).toBe('SPAN');
        expect(links()[0]!.hasAttribute('href')).toBe(false);
    });

    // Fails if: StrictMode's second effect run leaves two observers or a broken fold.
    it('survives StrictMode', async () => {
        render(
            <StrictMode>
                <Breadcrumbs items={TRAIL} maxItems={3} />
            </StrictMode>,
        );
        await settle();
        expect(trail()).toEqual(['Workshop', '…', 'Jobs', 'Job #1042']);
    });

    describe('onNavigate', () => {
        // Fails if: a plain press is not handed on, or a modified, targeted or cancelled one is.
        it('calls onNavigate for a plain primary press and not for a modified press, a target, or a prevented default', async () => {
            const onNavigate = vi.fn();
            await mountTrail({ onNavigate });
            const link = links()[1]!;
            fireEvent.click(link);
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/customers');
            expect(onNavigate.mock.calls[0]![1].type).toBe('click');

            for (const init of [
                { metaKey: true },
                { ctrlKey: true },
                { shiftKey: true },
                { altKey: true },
                { button: 1 },
            ]) {
                fireEvent.click(link, init);
            }
            link.setAttribute('target', '_blank');
            fireEvent.click(link);
            link.removeAttribute('target');
            expect(onNavigate).toHaveBeenCalledTimes(1);

            // A handler above the crumb that cancels runs after it (the DOM's order), so the
            // press a consumer cancels on the `nav` was already handed on; one cancelled before
            // it reaches the crumb is not.
            link.addEventListener('click', (event) => event.preventDefault(), { capture: true });
            fireEvent.click(link);
            expect(onNavigate).toHaveBeenCalledTimes(1);
        });

        it('calls onNavigate for a menu row, by the same rule', async () => {
            const onNavigate = vi.fn();
            await mountTrail({ onNavigate, maxItems: 3 });
            await openMenu();
            expect(rows()).toHaveLength(2);
            fireEvent.click(rows()[0]!, { metaKey: true });
            await settle();
            expect(onNavigate).not.toHaveBeenCalled();
            await openMenu();
            fireEvent.click(rows()[1]!);
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/customers/1');
        });

        // Fails if: a routed menu row, whose press onNavigate cancels as its contract says, leaves
        // the menu open with the focus inside it (the library skips its select on a cancelled click).
        it('closes the menu and returns focus to the more button after a routed menu row', async () => {
            const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            await mountTrail({ onNavigate, maxItems: 3 });
            await openMenu();
            expect(panel()).not.toBeNull();
            rows()[1]!.focus();
            fireEvent.click(rows()[1]!);
            await settle();
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/customers/1');
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(more());
        });

        // Fails if: a folded row is not routed through the link door, or a row the door's
        // navigate routed leaves the menu open.
        it('routes a menu row through the link door and closes the menu', async () => {
            const navigate = vi.fn((_to: unknown, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            render(
                <LinkDoorProvider door={{ navigate }}>{draw({ maxItems: 3 })}</LinkDoorProvider>,
            );
            await settle();
            await openMenu();
            fireEvent.click(rows()[1]!);
            await settle();
            expect(navigate).toHaveBeenCalledTimes(1);
            expect(navigate.mock.calls[0]![0]).toBe('/customers/1');
            expect(panel()).toBeNull();
        });

        // Fails if: a route object is dropped, or drawn as a link with no door to draw it.
        it('hands a route object to the door’s component, and draws text without a door', async () => {
            function BenchLink({ to, ...rest }: { to: unknown } & Record<string, unknown>) {
                const name = String((to as { name?: unknown }).name ?? to);
                return <a {...rest} href={`/bench/${name}`} data-bench-link="" />;
            }
            const items = [{ label: 'Jobs', to: { name: 'jobs' } }, { label: 'Brake service' }];
            render(
                <LinkDoorProvider door={{ component: BenchLink, prop: 'to' }}>
                    <Breadcrumbs items={items} />
                </LinkDoorProvider>,
            );
            await settle();
            expect(nav().querySelector('[data-bench-link]')?.getAttribute('href')).toBe(
                '/bench/jobs',
            );
            cleanup();
            render(<Breadcrumbs items={items} />);
            await settle();
            expect(nav().querySelector('a')).toBeNull();
        });

        // Fails if: the routed close also swallows the row a non-routed press closes by itself.
        it('closes the menu and returns focus after a row onNavigate does not cancel', async () => {
            await mountTrail({ onNavigate: vi.fn(), maxItems: 3 });
            await openMenu();
            rows()[1]!.focus();
            fireEvent.click(rows()[1]!);
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(more());
        });

        // Fails if: a press with no onNavigate is cancelled.
        it('leaves the anchor to the browser without onNavigate', async () => {
            await mountTrail();
            expect(fireEvent.click(links()[0]!)).toBe(true);
        });
    });

    describe('folding by maxItems', () => {
        // Fails if: the first, the last entries or the count of folded levels is wrong.
        it('folds the middle past maxItems and keeps the first and the last', async () => {
            await mountTrail({ maxItems: 3 });
            expect(trail()).toEqual(['Workshop', '…', 'Jobs', 'Job #1042']);
            expect(more()!.getAttribute('aria-label')).toBe('More levels: 2');
            expect(more()!.getAttribute('aria-haspopup')).toBe('menu');
            expect(more()!.getAttribute('aria-expanded')).toBe('false');
            expect(more()!.className).toContain('size-6');
            await openMenu();
            expect(rows().map((row) => row.textContent)).toEqual(['Customers', 'Mara Linden']);
            expect(rows().map((row) => row.tagName)).toEqual(['A', 'A']);
            expect(rows().map((row) => row.getAttribute('href'))).toEqual([
                '/customers',
                '/customers/1',
            ]);
            expect(more()!.getAttribute('aria-expanded')).toBe('true');
        });

        // Fails if: a value under 2 folds the current page, or a trail that fits folds.
        it('counts a maxItems under 2 as 2 and folds nothing that fits', async () => {
            const first = await mountTrail({ maxItems: 1 });
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            first.unmount();
            await mountTrail({ maxItems: 5 });
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
            expect(more()).toBeNull();
        });

        // Fails if: the "…" item loses its separator or its fixed width.
        it('gives the more item a separator and a fixed width', async () => {
            await mountTrail({ maxItems: 3 });
            const li = more()!.closest('li')!;
            expect(li.className).toContain('shrink-0');
            expect(li.querySelector('[data-slot="breadcrumbs-separator"]')).not.toBeNull();
        });

        // Fails if: the count stops coming from the label contract.
        it('names the more button from the label contract', async () => {
            render(
                <UiLabelsProvider labels={{ breadcrumbsMore: 'Weitere Ebenen: {count}' }}>
                    {draw({ maxItems: 3 })}
                </UiLabelsProvider>,
            );
            await settle();
            expect(more()!.getAttribute('aria-label')).toBe('Weitere Ebenen: 2');
        });

        // Fails if: a folded entry with no destination is drawn as a link.
        it('draws a folded entry with no destination as a plain row', async () => {
            await mountTrail({
                maxItems: 2,
                items: [
                    { label: 'A', to: '/a' },
                    { label: 'B' },
                    { label: 'C', to: '/c' },
                    { label: 'D' },
                ],
            });
            await openMenu();
            expect(rows().map((row) => row.tagName)).toEqual(['DIV', 'A']);
        });
    });

    describe('folding by width', () => {
        // Fails if: the width fold skips a stage, flips back early or folds the current page.
        it('folds by width and does not unfold until the full width is available again', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout();
            await mountTrail();
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);

            await resize(400);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            expect(more()!.getAttribute('aria-label')).toBe('More levels: 3');

            await resize(200);
            expect(trail()).toEqual(['…', 'Job #1042']);
            expect(more()!.getAttribute('aria-label')).toBe('More levels: 4');
            expect(document.querySelector('[data-slot="breadcrumbs-current"]')).not.toBeNull();

            await resize(494);
            expect(trail()).toEqual(['…', 'Job #1042']);
            await resize(300);
            expect(trail()).toEqual(['…', 'Job #1042']);

            await resize(495);
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
            expect(more()).toBeNull();
        });

        // Fails if: a trail over its room by the rounding of its parts folds. Each part's width is
        // a rounded figure and their sum can pass the rounded room by a pixel or two.
        it('folds nothing that fits within a pixel a level, and folds past it', async () => {
            Object.assign(width, { available: 497, level: 100, more: 30 });
            mockLayout();
            await mountTrail();
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
            await resize(494);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });

        // Fails if: the room is measured on a nav that is content-sized in a flex row, where it
        // shrink-wraps the folded trail and never reports the room coming back.
        it('in a flex row beside a sibling, folds when the row shrinks and unfolds when it grows back', async () => {
            Object.assign(width, { level: 100, more: 30 });
            Object.assign(row, { width: 1000, sibling: 120 });
            mockRow();
            await mountTrail();
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);

            await resizeRow(420);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);

            await resizeRow(600);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);

            await resizeRow(1000);
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
        });

        // Fails if: a changed list keeps the width the old one needed.
        it('measures again from the full trail when the items change', async () => {
            Object.assign(width, { available: 300, level: 100, more: 30 });
            mockLayout();
            const view = await mountTrail();
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            await view.setProps({
                items: [
                    { label: 'Workshop', to: '/' },
                    { label: 'Parts', to: '/parts' },
                    { label: 'Chains' },
                ],
            });
            expect(trail()).toEqual(['Workshop', 'Parts', 'Chains']);
        });

        // Fails if: a parent that passes a new array of the same trail on each render refolds it.
        it('keeps a fold when the same trail arrives in a new array', async () => {
            Object.assign(width, { available: 300, level: 100, more: 30 });
            mockLayout();
            const view = await mountTrail();
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            await view.setProps({ items: TRAIL.map((item) => ({ ...item })) });
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });

        // Fails if: nothing folds by width ought to be certain without the observer, and it throws.
        it('folds nothing by width without ResizeObserver', async () => {
            vi.stubGlobal('ResizeObserver', undefined);
            Object.assign(width, { available: 50, level: 100, more: 30 });
            mockLayout();
            await mountTrail();
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
        });

        // Fails if: the stronger of the two folds does not win.
        it('keeps the stronger of maxItems and the width', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout();
            await mountTrail({ maxItems: 4 });
            expect(trail()).toEqual(['Workshop', '…', 'Mara Linden', 'Jobs', 'Job #1042']);
            await resize(400);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });
        // Fails if: a trail that mounts empty never gets an observer, so it never folds by width.
        it('folds by width when it mounts empty and is filled later', async () => {
            Object.assign(width, { available: 300, level: 100, more: 30 });
            mockLayout();
            const view = await mountTrail({ items: [] });
            expect(live).toHaveLength(0);
            await view.setProps({ items: TRAIL });
            expect(live).toHaveLength(1);
            expect(live[0]!.target).toBe(nav());
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });

        // Fails if: an observer is left on a nav that is gone, or the new nav is not observed.
        it('moves the observer to the new nav when the list goes empty and is filled again', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout();
            const view = await mountTrail();
            const first = live[0]!;
            await view.setProps({ items: [] });
            expect(first.disconnected).toBe(true);
            await view.setProps({ items: TRAIL });
            const second = live.at(-1)!;
            expect(second).not.toBe(first);
            expect(second.disconnected).toBe(false);
            expect(second.target).toBe(nav());
            await resize(300);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });

        // Fails if: the observer outlives the trail.
        it('disconnects the observer on unmount', async () => {
            const view = await mountTrail();
            expect(live[0]!.disconnected).toBe(false);
            view.unmount();
            expect(live.every((o) => o.disconnected)).toBe(true);
        });
    });

    describe('a cut label', () => {
        // Fails if: the full text leaves the accessible name, or the tooltip opens for a label that is not cut.
        it('keeps its full text as its accessible name and enables its tooltip only when cut', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout((el) => el.textContent === 'Customers');
            await mountTrail();
            const cutLink = links()[1]!;
            const fitting = links()[0]!;
            expect(cutLink.textContent).toBe('Customers');
            const name = cutLink.getAttribute('aria-labelledby')!;
            expect(document.getElementById(name)!.textContent).toBe('Customers');

            act(() => fitting.focus());
            await settle();
            expect(tip()).toBeNull();
            act(() => fitting.blur());
            await settle();

            act(() => cutLink.focus());
            await settle();
            expect(tip()?.textContent).toContain('Customers');
        });

        // Fails if: the current page gets a tooltip it cannot be focused to open.
        it('gives the current page no tooltip', async () => {
            mockLayout((el) => el.getAttribute('data-slot') === 'breadcrumbs-link');
            await mountTrail();
            expect(
                document
                    .querySelector('[data-slot="breadcrumbs-current"]')!
                    .hasAttribute('aria-labelledby'),
            ).toBe(false);
        });
    });
});
