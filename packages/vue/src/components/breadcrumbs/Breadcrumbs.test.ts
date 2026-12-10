import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import Breadcrumbs from './Breadcrumbs.vue';
import type { BreadcrumbItem } from './trail';
import { createLinkDoor } from '../../linkDoor';

const TRAIL: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/' },
    { label: 'Customers', to: '/customers' },
    { label: 'Mara Linden', to: '/customers/1' },
    { label: 'Jobs', to: '/jobs' },
    { label: 'Job #1042' },
];

const mounted: VueWrapper[] = [];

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
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    observers.length = 0;
    live.length = 0;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

function mountTrail(
    props: Record<string, unknown> = {},
    slots: Record<string, () => unknown> = {},
    options: Record<string, unknown> = {},
) {
    const wrapper = mount(Breadcrumbs, {
        attachTo: document.body,
        props: { items: TRAIL, ...props },
        slots: slots as never,
        ...options,
    });
    mounted.push(wrapper);
    return wrapper;
}

const nav = () => document.querySelector<HTMLElement>('nav')!;
const items = () => [...document.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-item"]')];
const links = () => [...document.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')];
const more = () => document.querySelector<HTMLElement>('[data-slot="breadcrumbs-more"]');
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
async function openMenu(): Promise<void> {
    more()!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    await flushPromises();
}
const rows = () => [...(panel()?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
const tip = () => document.querySelector<HTMLElement>('[data-slot="tooltip"]');
const trail = () =>
    items().map((li) =>
        li.querySelector('[data-slot="breadcrumbs-more"]')
            ? '…'
            : li.querySelector('[data-slot="breadcrumbs-link"],[data-slot="breadcrumbs-current"]')!
                  .textContent,
    );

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
afterEach(() => {
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
});

async function resize(available: number): Promise<void> {
    width.available = available;
    live.filter((o) => !o.disconnected).forEach((o) => o.callback());
    await flushPromises();
    await nextTick();
    await flushPromises();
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
    live.filter((o) => !o.disconnected).forEach((o) => o.callback());
    await flushPromises();
    await nextTick();
    await flushPromises();
}

describe('Breadcrumbs', () => {
    // Fails if: the landmark, its name or the ordered list is lost.
    it('renders a nav named Breadcrumb holding an ordered list', () => {
        mountTrail();
        expect(nav().getAttribute('aria-label')).toBe('Breadcrumb');
        expect(document.querySelector('nav > ol')).not.toBeNull();
        expect(document.querySelectorAll('ol > li')).toHaveLength(5);
        expect(nav().getAttribute('data-slot')).toBe('breadcrumbs');
    });

    // Fails if: `label` stops naming the nav, or the label contract is bypassed.
    it('takes the nav name from the label prop, then from the label contract', () => {
        mountTrail({ label: 'Pfad' });
        expect(nav().getAttribute('aria-label')).toBe('Pfad');
        mounted.pop()!.unmount();
        const Host = defineComponent({
            setup() {
                provideUiLabels({ breadcrumbsLabel: 'Navigationspfad' });
                return () => h(Breadcrumbs, { items: TRAIL });
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        expect(nav().getAttribute('aria-label')).toBe('Navigationspfad');
    });

    // Fails if: the last entry becomes a link, or loses its mark.
    it('marks the last entry as the current page and not a link', () => {
        mountTrail();
        const last = items().at(-1)!;
        const current = last.querySelector('[data-slot="breadcrumbs-current"]')!;
        expect(current.getAttribute('aria-current')).toBe('page');
        expect(current.textContent).toBe('Job #1042');
        expect(last.querySelector('a')).toBeNull();
        expect(last.querySelector('[href]')).toBeNull();
        expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    });

    // Fails if: a trail of one grows a separator.
    it('a trail of one is a list of one with no separator', () => {
        mountTrail({ items: [{ label: 'Workshop', to: '/' }] });
        expect(items()).toHaveLength(1);
        expect(document.querySelector('[data-slot="breadcrumbs-separator"]')).toBeNull();
        expect(document.querySelector('[data-slot="breadcrumbs-current"]')!.textContent).toBe(
            'Workshop',
        );
    });

    // Fails if: an empty list draws an empty landmark.
    it('renders nothing for an empty trail', () => {
        const wrapper = mountTrail({ items: [] });
        expect(document.querySelector('nav')).toBeNull();
        expect(wrapper.element.nodeType).toBe(Node.COMMENT_NODE);
    });

    // Fails if: a separator reaches assistive technology, or the slot stops replacing the chevron.
    it('hides every separator from assistive technology', () => {
        mountTrail();
        const separators = [...document.querySelectorAll('[data-slot="breadcrumbs-separator"]')];
        expect(separators).toHaveLength(4);
        for (const separator of separators) {
            expect(separator.getAttribute('aria-hidden')).toBe('true');
            expect(separator.querySelector('svg')).not.toBeNull();
        }
    });

    it('takes a separator from the slot', () => {
        mountTrail({}, { separator: () => '/' });
        const separators = [...document.querySelectorAll('[data-slot="breadcrumbs-separator"]')];
        expect(separators.map((el) => el.textContent)).toEqual(['/', '/', '/', '/']);
        expect(separators.every((el) => el.getAttribute('aria-hidden') === 'true')).toBe(true);
        expect(document.querySelector('[data-slot="breadcrumbs-separator"] svg')).toBeNull();
    });

    // Fails if: a class string drifts from the one the other package keeps.
    it('draws the class strings of the record', () => {
        mountTrail();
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

    // Fails if: `class` or attributes land anywhere but the nav, or a consumer can mark a second page.
    it('class lands on the nav', () => {
        mountTrail({ class: 'bg-muted', id: 'trail', 'aria-current': 'page' });
        expect(nav().className).toBe('w-full min-w-0 bg-muted');
        expect(nav().id).toBe('trail');
    });

    it("the consumer's aria-current cannot mark a second page", () => {
        mountTrail({ 'aria-current': 'page' });
        expect(nav().hasAttribute('aria-current')).toBe(false);
        expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    });

    // Fails if: a crumb stops being the registered RouterLink, or a plain anchor is not the fallback.
    it('renders crumbs as the registered RouterLink and as plain anchors without one', () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, default: '' } },
            template: '<a data-testid="router-link" :href="to"><slot /></a>',
        });
        mountTrail({}, {}, { global: { components: { RouterLink } } });
        expect(document.querySelectorAll('[data-testid="router-link"]')).toHaveLength(4);
        expect(links()[1]!.getAttribute('href')).toBe('/customers');
        mounted.pop()!.unmount();
        mountTrail();
        expect(document.querySelectorAll('[data-testid="router-link"]')).toHaveLength(0);
        expect(links().map((a) => a.tagName)).toEqual(['A', 'A', 'A', 'A']);
        expect(links()[2]!.getAttribute('href')).toBe('/customers/1');
    });

    // Fails if: a crumb without a destination takes a tab stop or becomes a dead anchor.
    it('draws a crumb with no destination as text', () => {
        mountTrail({ items: [{ label: 'Archive' }, { label: 'Job #1042' }] });
        expect(links()[0]!.tagName).toBe('SPAN');
        expect(links()[0]!.hasAttribute('href')).toBe(false);
    });

    describe('folding by maxItems', () => {
        // Fails if: the first, the last entries or the count of folded levels is wrong.
        it('folds the middle past maxItems and keeps the first and the last', async () => {
            mountTrail({ maxItems: 3 });
            await flushPromises();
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
            mountTrail({ maxItems: 1 });
            await flushPromises();
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            mounted.pop()!.unmount();
            mountTrail({ maxItems: 5 });
            await flushPromises();
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
            expect(more()).toBeNull();
        });

        // Fails if: a folded row ignores the link door, or a route object is drawn as text.
        it('draws the folded rows through the link door, a route object included', async () => {
            const navigate = vi.fn();
            mountTrail(
                {
                    maxItems: 3,
                    items: [
                        { label: 'Workshop', to: '/' },
                        { label: 'Customers', to: { name: 'customers' } },
                        { label: 'Mara Linden', to: '/customers/1' },
                        { label: 'Jobs', to: '/jobs' },
                        { label: 'Job #1042' },
                    ],
                },
                {},
                {
                    global: {
                        plugins: [
                            createLinkDoor({
                                navigate,
                                href: (to) =>
                                    typeof to === 'string'
                                        ? `/app${to}`
                                        : `/app/${String(to.name)}`,
                            }),
                        ],
                    },
                },
            );
            await flushPromises();
            expect(links().map((a) => a.getAttribute('href'))).toEqual(['/app/', '/app/jobs']);
            await openMenu();
            expect(rows().map((row) => row.getAttribute('href'))).toEqual([
                '/app/customers',
                '/app/customers/1',
            ]);
            rows()[0]!.click();
            expect(navigate).toHaveBeenCalledWith({ name: 'customers' }, expect.any(MouseEvent));
        });

        // Fails if: the "…" separator or the shrink rule is dropped.
        it('gives the more item a separator and a fixed width', async () => {
            mountTrail({ maxItems: 3 });
            await flushPromises();
            const li = more()!.closest('li')!;
            expect(li.className).toContain('shrink-0');
            expect(li.querySelector('[data-slot="breadcrumbs-separator"]')).not.toBeNull();
        });

        // Fails if: the menu's own rows stop being the label contract's count.
        it('names the more button from the label contract', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ breadcrumbsMore: 'Weitere Ebenen: {count}' });
                    return () => h(Breadcrumbs, { items: TRAIL, maxItems: 3 });
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await flushPromises();
            expect(more()!.getAttribute('aria-label')).toBe('Weitere Ebenen: 2');
        });

        // Fails if: a folded entry with no destination is drawn as a link.
        it('draws a folded entry with no destination as a plain row', async () => {
            mountTrail({
                maxItems: 2,
                items: [
                    { label: 'A', to: '/a' },
                    { label: 'B' },
                    { label: 'C', to: '/c' },
                    { label: 'D' },
                ],
            });
            await flushPromises();
            await openMenu();

            expect(rows().map((row) => row.tagName)).toEqual(['DIV', 'A']);
        });
    });

    describe('folding by width', () => {
        // Fails if: the width fold skips a stage, flips back early, folds the current page or
        // measures a changed list from a stale width.
        it('folds by width and does not unfold until the full width is available again', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout();
            mountTrail();
            await flushPromises();
            // The full trail needs 500.
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);

            // Stage 1: the middle. The folded trail needs 100 + 30 + 100 = 230.
            await resize(400);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            expect(more()!.getAttribute('aria-label')).toBe('More levels: 3');

            // Stage 2: the first entry too, and never the current page.
            await resize(200);
            expect(trail()).toEqual(['…', 'Job #1042']);
            expect(more()!.getAttribute('aria-label')).toBe('More levels: 4');
            expect(document.querySelector('[data-slot="breadcrumbs-current"]')).not.toBeNull();

            // Wider than the folded trails, still narrower than the full one less the slack of
            // its five levels (a pixel each, for the rounding of its parts): nothing unfolds.
            await resize(494);
            expect(trail()).toEqual(['…', 'Job #1042']);
            await resize(300);
            expect(trail()).toEqual(['…', 'Job #1042']);

            // The full width less that slack is available again.
            await resize(495);
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
            expect(more()).toBeNull();
        });

        // Fails if: a trail over its room by the rounding of its parts folds. Each part's width is
        // a rounded figure and their sum can pass the rounded room by a pixel or two.
        it('folds nothing that fits within a pixel a level, and folds past it', async () => {
            Object.assign(width, { available: 497, level: 100, more: 30 });
            mockLayout();
            mountTrail();
            await flushPromises();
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
            mountTrail();
            await flushPromises();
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
            const wrapper = mountTrail();
            await flushPromises();
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            await wrapper.setProps({
                items: [
                    { label: 'Workshop', to: '/' },
                    { label: 'Parts', to: '/parts' },
                    { label: 'Chains' },
                ],
            });
            await flushPromises();
            expect(trail()).toEqual(['Workshop', 'Parts', 'Chains']);
        });

        // Fails if: nothing folds by width ought to be certain without the observer, and it throws.
        it('folds nothing by width without ResizeObserver', async () => {
            vi.stubGlobal('ResizeObserver', undefined);
            Object.assign(width, { available: 50, level: 100, more: 30 });
            mockLayout();
            mountTrail();
            await flushPromises();
            expect(trail()).toEqual(['Workshop', 'Customers', 'Mara Linden', 'Jobs', 'Job #1042']);
        });

        // Fails if: the stronger of the two folds does not win.
        it('keeps the stronger of maxItems and the width', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout();
            mountTrail({ maxItems: 4 });
            await flushPromises();
            expect(trail()).toEqual(['Workshop', '…', 'Mara Linden', 'Jobs', 'Job #1042']);
            await resize(400);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });
        // Fails if: a trail that mounts empty never gets an observer, so it never folds by width.
        it('folds by width when it mounts empty and is filled later', async () => {
            Object.assign(width, { available: 300, level: 100, more: 30 });
            mockLayout();
            const wrapper = mountTrail({ items: [] });
            await flushPromises();
            expect(live).toHaveLength(0);
            await wrapper.setProps({ items: TRAIL });
            await flushPromises();
            expect(live).toHaveLength(1);
            expect(live[0]!.target).toBe(nav());
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });

        // Fails if: an observer is left on a nav that is gone, or the new nav is not observed.
        it('moves the observer to the new nav when the list goes empty and is filled again', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout();
            const wrapper = mountTrail();
            await flushPromises();
            const first = live[0]!;
            await wrapper.setProps({ items: [] });
            await flushPromises();
            expect(first.disconnected).toBe(true);
            await wrapper.setProps({ items: TRAIL });
            await flushPromises();
            const second = live.at(-1)!;
            expect(second).not.toBe(first);
            expect(second.disconnected).toBe(false);
            expect(second.target).toBe(nav());
            await resize(300);
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });

        // Fails if: the observer outlives the trail.
        it('disconnects the observer on unmount', async () => {
            const wrapper = mountTrail();
            await flushPromises();
            expect(live[0]!.disconnected).toBe(false);
            wrapper.unmount();
            expect(live.every((o) => o.disconnected)).toBe(true);
        });

        // Fails if: a parent that passes a new array of the same trail on each render refolds it.
        it('keeps a fold when the same trail arrives in a new array', async () => {
            Object.assign(width, { available: 300, level: 100, more: 30 });
            mockLayout();
            const wrapper = mountTrail();
            await flushPromises();
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
            await wrapper.setProps({ items: TRAIL.map((item) => ({ ...item })) });
            await flushPromises();
            expect(trail()).toEqual(['Workshop', '…', 'Job #1042']);
        });
    });

    describe('a cut label', () => {
        // Fails if: the full text leaves the accessible name, or the tooltip opens for a label that is not cut.
        it('keeps its full text as its accessible name and enables its tooltip only when cut', async () => {
            Object.assign(width, { available: 1000, level: 100, more: 30 });
            mockLayout((el) => el.textContent === 'Customers');
            mountTrail();
            await flushPromises();
            const cutLink = links()[1]!;
            const fitting = links()[0]!;
            expect(cutLink.textContent).toBe('Customers');
            const name = cutLink.getAttribute('aria-labelledby')!;
            expect(document.getElementById(name)!.textContent).toBe('Customers');

            fitting.focus();
            await flushPromises();
            expect(tip()).toBeNull();
            fitting.blur();
            await flushPromises();

            cutLink.focus();
            await flushPromises();
            expect(tip()?.textContent).toContain('Customers');
        });

        // Fails if: the current page gets a tooltip it cannot be focused to open.
        it('gives the current page no tooltip', async () => {
            mockLayout((el) => el.getAttribute('data-slot') === 'breadcrumbs-link');
            mountTrail();
            await flushPromises();
            expect(
                document
                    .querySelector('[data-slot="breadcrumbs-current"]')!
                    .hasAttribute('aria-labelledby'),
            ).toBe(false);
        });
    });
});
