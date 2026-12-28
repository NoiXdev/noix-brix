import { toast, type LinkTarget } from '@noix-dev/brix-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref, type Component, type Plugin } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
    Breadcrumbs,
    Card,
    CardHeader,
    CardTitle,
    NavItem,
    NavSidebar,
    PageHeader,
    StatTile,
    Tabs,
    TimerChip,
    ToastHost,
    TreeNav,
    createLinkDoor,
    provideLinkDoor,
    type LinkDoor,
} from './index';

/**
 * Stands in for a router's own link component whose address prop is `href`: it draws one anchor
 * and passes the class, the attributes and the listeners it is given on to it, as a door's
 * component must. A route object is drawn at an address of its own making.
 */
const BenchLink = defineComponent({
    name: 'BenchLink',
    inheritAttrs: true,
    props: { href: { type: [String, Object], required: true } },
    setup(props, { slots }) {
        return () =>
            h(
                'a',
                {
                    href:
                        typeof props.href === 'string'
                            ? `/bench${props.href}`
                            : `/bench/${String((props.href as { name: string }).name)}`,
                    'data-bench-link': '',
                },
                slots.default?.(),
            );
    },
});

/** A registered `RouterLink`, which a part given a door must not draw. */
const RouterLink = defineComponent({
    name: 'RouterLink',
    props: { to: { type: [String, Object], required: true } },
    setup(_props, { slots }) {
        return () => h('a', { 'data-router': '' }, slots.default?.());
    },
});

const TeleportInPlace = defineComponent({
    setup(_props, { slots }) {
        return () => h('div', slots.default?.());
    },
});

const componentDoor: LinkDoor = { component: BenchLink, prop: 'href' };

const mounted: VueWrapper[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()!.unmount();
    toast.clear();
    vi.restoreAllMocks();
});

function draw(
    component: Component,
    props: Record<string, unknown>,
    options: {
        door?: LinkDoor | null;
        router?: boolean;
        slots?: Record<string, () => unknown>;
    } = {},
): VueWrapper {
    const plugins: Plugin[] =
        options.door === null ? [] : [createLinkDoor(options.door ?? componentDoor)];
    const wrapper = mount(component as never, {
        attachTo: document.body,
        props: props as never,
        slots: options.slots as never,
        global: {
            plugins,
            components: options.router === false ? {} : { RouterLink },
            stubs: { teleport: TeleportInPlace },
        },
    });
    mounted.push(wrapper);
    return wrapper;
}

function benchLinks(wrapper: VueWrapper): (string | null)[] {
    const root = wrapper.element as Element;
    const found = [...root.querySelectorAll('[data-bench-link]')];
    if (root.matches?.('[data-bench-link]')) found.unshift(root);
    return found.map((a) => a.getAttribute('href'));
}

function press(element: Element | null, init: MouseEventInit = {}): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    element!.dispatchEvent(event);
    return event;
}

describe('a link door with a component', () => {
    // Fails if: a part stops drawing the application's own link component, or hands it `to`.
    it('draws every family’s link through the door’s component, in its prop', async () => {
        expect(
            benchLinks(draw(NavItem, { to: '/jobs' }, { slots: { default: () => 'Jobs' } })),
        ).toEqual(['/bench/jobs']);
        expect(
            benchLinks(
                draw(Breadcrumbs, {
                    items: [{ label: 'Jobs', to: '/jobs' }, { label: 'Brake service' }],
                }),
            ),
        ).toEqual(['/bench/jobs']);
        expect(benchLinks(draw(StatTile, { label: 'Open jobs', value: 23, to: '/jobs' }))).toEqual([
            '/bench/jobs',
        ]);
        expect(
            benchLinks(
                draw(TimerChip, {
                    state: 'paused',
                    elapsed: 60_000,
                    label: 'Job #1042',
                    to: '/jobs/1042',
                }),
            ),
        ).toEqual(['/bench/jobs/1042']);
        expect(
            benchLinks(
                draw(PageHeader, { title: 'Brake service', backTo: '/jobs', backLabel: 'Jobs' }),
            ),
        ).toEqual(['/bench/jobs']);
        expect(
            benchLinks(
                draw(Tabs, {
                    kind: 'links',
                    listLabel: 'Repair job',
                    modelValue: 'parts',
                    items: [
                        { value: 'overview', label: 'Overview', to: '/jobs/1042' },
                        { value: 'parts', label: 'Parts', to: '/jobs/1042/parts' },
                    ],
                }),
            ),
        ).toEqual(['/bench/jobs/1042', '/bench/jobs/1042/parts']);
        const host = draw(ToastHost, {});
        toast.success('Job saved', { to: '/jobs/7', label: 'To the job' });
        await nextTick();
        expect(benchLinks(host)).toEqual(['/bench/jobs/7']);
    });

    // Fails if: the part's look, slot or current state does not reach the anchor.
    it('passes the part’s class and attributes through the component', () => {
        const row = draw(
            NavItem,
            { to: '/jobs', current: true },
            { slots: { default: () => 'Jobs' } },
        ).element as HTMLElement;
        expect(row.tagName).toBe('A');
        expect(row.getAttribute('data-slot')).toBe('nav-item');
        expect(row.getAttribute('aria-current')).toBe('page');
        expect(row.className).toContain('cursor-pointer');
    });

    // Fails if: a route object is refused, or stringified before it reaches the component.
    it('hands a route object to the component as it is', () => {
        const wrapper = draw(
            NavItem,
            { to: { name: 'jobs' } satisfies LinkTarget },
            { slots: { default: () => 'Jobs' } },
        );
        expect(benchLinks(wrapper)).toEqual(['/bench/jobs']);
        expect(wrapper.findComponent(BenchLink).props('href')).toEqual({ name: 'jobs' });
    });

    // Fails if: an address outside the application, a new tab or a download reaches the router.
    it('draws a plain anchor for an outside address, door or not', () => {
        for (const door of [componentDoor, null]) {
            const wrapper = draw(
                NavItem,
                { to: 'https://parts.example/7' },
                { door, slots: { default: () => 'Supplier' } },
            );
            expect(wrapper.element.tagName).toBe('A');
            expect(wrapper.element.getAttribute('href')).toBe('https://parts.example/7');
            expect(wrapper.findComponent(BenchLink).exists()).toBe(false);
            expect(wrapper.findComponent(RouterLink).exists()).toBe(false);
        }
        const blank = draw(
            NavItem,
            { to: '/jobs', target: '_blank' },
            { slots: { default: () => 'Jobs' } },
        );
        expect(blank.element.getAttribute('href')).toBe('/jobs');
        expect(blank.element.getAttribute('target')).toBe('_blank');
        expect(blank.findComponent(BenchLink).exists()).toBe(false);
    });

    // Fails if: a part given a door still looks `RouterLink` up, and warns without a router.
    it('never draws or looks up RouterLink, and warns of nothing without a router', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const nav = draw(NavItem, { to: '/jobs' }, { slots: { default: () => 'Jobs' } });
        expect(nav.findComponent(RouterLink).exists()).toBe(false);
        const host = draw(ToastHost, {}, { router: false });
        toast.success('Job saved', { to: '/jobs/7' });
        await nextTick();
        expect(benchLinks(host)).toEqual(['/bench/jobs/7']);
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: a consumer's listener on the part no longer reaches the drawn anchor.
    it('forwards a consumer’s listener to the component', () => {
        const onClick = vi.fn((event: Event) => event.preventDefault());
        const wrapper = draw(
            NavItem,
            { to: '/jobs', onClick },
            { slots: { default: () => 'Jobs' } },
        );
        press(wrapper.element);
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});

/**
 * Stands in for a router link that takes a route object spread over its props (`to` and
 * `search`): it writes what it was handed on its anchor, so a test can read it back.
 */
const SpreadLink = defineComponent({
    name: 'SpreadLink',
    inheritAttrs: true,
    props: { to: { type: String, required: true }, search: { type: Object, default: undefined } },
    setup(props, { slots }) {
        return () =>
            h(
                'a',
                {
                    href: props.to,
                    'data-spread-link': JSON.stringify({ to: props.to, search: props.search }),
                },
                slots.default?.(),
            );
    },
});

/** The owner's mapping: a string is `to`, a route object is spread as it is. */
const spreadDoor: LinkDoor = {
    component: SpreadLink,
    props: (target) => (typeof target === 'string' ? { to: target } : target),
};

function spreadLinks(wrapper: VueWrapper): unknown[] {
    const root = wrapper.element as Element;
    const found = [...root.querySelectorAll('[data-spread-link]')];
    if (root.matches?.('[data-spread-link]')) found.unshift(root);
    return found.map((a) => JSON.parse(a.getAttribute('data-spread-link')!));
}

const filtered = { to: '/jobs', search: { status: ['open'] } } satisfies LinkTarget;

describe('a link door with props', () => {
    // Fails if: the door hands the whole target in one prop instead of what `props` returns.
    it('spreads a route object over the component’s props, and maps a string', () => {
        const object = draw(
            NavItem,
            { to: filtered },
            { door: spreadDoor, slots: { default: () => 'Open jobs' } },
        );
        expect(spreadLinks(object)).toEqual([{ to: '/jobs', search: { status: ['open'] } }]);
        expect(object.element.getAttribute('href')).toBe('/jobs');
        const string = draw(
            NavItem,
            { to: '/parts' },
            { door: spreadDoor, slots: { default: () => 'Parts' } },
        );
        expect(spreadLinks(string)).toEqual([{ to: '/parts' }]);
        expect(string.findComponent(SpreadLink).attributes('brixrouteprops')).toBeUndefined();
    });

    // Fails if: a family draws its link past the door's `props`.
    it('reaches the stat tile, the navigation row, a crumb and a card', () => {
        const want = [{ to: '/jobs', search: { status: ['open'] } }];
        const tile = draw(
            StatTile,
            { label: 'Open jobs', value: 23, to: filtered },
            { door: spreadDoor },
        );
        expect(spreadLinks(tile)).toEqual(want);
        const row = draw(
            NavSidebar,
            { items: [{ label: 'Open jobs', to: filtered }] },
            { door: spreadDoor },
        );
        expect(spreadLinks(row)).toEqual(want);
        const crumbs = draw(
            Breadcrumbs,
            { items: [{ label: 'Open jobs', to: filtered }, { label: 'Brake service' }] },
            { door: spreadDoor },
        );
        expect(spreadLinks(crumbs)).toEqual(want);
        const card = draw(
            Card,
            { to: filtered },
            {
                door: spreadDoor,
                slots: {
                    default: () => h(CardHeader, () => h(CardTitle, () => 'Open jobs')),
                },
            },
        );
        expect(spreadLinks(card)).toEqual(want);
    });

    // Fails if: what `props` returns overrides the part's class, slot, current state or listener.
    it('lays what props returns under the part’s own class, attributes and listeners', () => {
        const routed = vi.fn();
        const onClick = vi.fn((event: Event) => event.preventDefault());
        const door: LinkDoor = {
            component: SpreadLink,
            props: () => ({
                to: '/jobs',
                class: 'route-class',
                'data-slot': 'route-slot',
                'aria-current': 'step',
                'data-route': 'open',
                onClick: routed,
            }),
        };
        const plain = draw(NavItem, { to: '/jobs' }, { door, slots: { default: () => 'Jobs' } });
        const anchor = plain.element as HTMLElement;
        expect(anchor.getAttribute('data-slot')).toBe('nav-item');
        expect(anchor.className).toContain('cursor-pointer');
        expect(anchor.className).not.toContain('route-class');
        // The part gave no current, so the router's own is taken away.
        expect(anchor.getAttribute('aria-current')).toBeNull();
        // A key the part does not give is the door's.
        expect(anchor.getAttribute('data-route')).toBe('open');
        const own = draw(
            NavItem,
            { to: '/jobs', current: true, 'data-route': 'bench', onClick },
            { door, slots: { default: () => 'Jobs' } },
        );
        const ownAnchor = own.element as HTMLElement;
        expect(ownAnchor.getAttribute('aria-current')).toBe('page');
        expect(ownAnchor.getAttribute('data-route')).toBe('bench');
        press(ownAnchor);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(routed).not.toHaveBeenCalled();
    });

    // A guard: it passed before `props` existed. Fails if: `props` is asked about a destination
    // that is a plain anchor.
    it('is never called for an outside address, a new tab, a download or a navigate door', () => {
        const props = vi.fn((target: LinkTarget) => ({ to: String(target) }));
        const door: LinkDoor = { component: SpreadLink, props };
        const outside = draw(
            NavItem,
            { to: 'https://parts.example/7' },
            { door, slots: { default: () => 'Supplier' } },
        );
        expect(outside.element.getAttribute('href')).toBe('https://parts.example/7');
        draw(
            NavItem,
            { to: '/jobs', target: '_blank' },
            { door, slots: { default: () => 'Jobs' } },
        );
        draw(NavItem, { to: '/jobs', download: '' }, { door, slots: { default: () => 'Jobs' } });
        const navigate = vi.fn();
        const routed = draw(
            NavItem,
            { to: '/jobs' },
            { door: { navigate, props }, slots: { default: () => 'Jobs' } },
        );
        expect(routed.element.getAttribute('href')).toBe('/jobs');
        expect(routed.findComponent(SpreadLink).exists()).toBe(false);
        expect(props).not.toHaveBeenCalled();
    });

    // A guard: it passed before `props` existed. Fails if: a door without `props` no longer hands
    // the target in its prop, alone.
    it('leaves a door without props exactly as it was', () => {
        const wrapper = draw(NavItem, { to: filtered }, { slots: { default: () => 'Jobs' } });
        const link = wrapper.findComponent(BenchLink);
        expect(link.props()).toEqual({ href: filtered });
        expect(Object.keys(link.attributes()).sort()).toEqual(
            ['class', 'data-bench-link', 'data-slot', 'href'].sort(),
        );
    });
});

describe('a link door with navigate', () => {
    function navigateDoor() {
        const navigate = vi.fn<(to: LinkTarget, event: MouseEvent) => void>();
        const door: LinkDoor = {
            navigate,
            href: (to) => (typeof to === 'string' ? `/bench${to}` : `/bench/${String(to.name)}`),
        };
        return { navigate, door };
    }

    // Fails if: the anchor loses its address, or a plain press is not cancelled and routed.
    it('draws a plain anchor at href(to) and hands a plain press to navigate', () => {
        const { navigate, door } = navigateDoor();
        const row = draw(
            NavItem,
            { to: '/jobs' },
            { door, slots: { default: () => 'Jobs' } },
        ).element;
        expect(row.tagName).toBe('A');
        expect(row.getAttribute('href')).toBe('/bench/jobs');
        const event = press(row);
        expect(navigate).toHaveBeenCalledWith('/jobs', event);
        expect(event.defaultPrevented).toBe(true);
    });

    // Fails if: a modified press, or one the consumer cancelled, is routed anyway.
    it('leaves a modified press to the browser and a cancelled one to the consumer', () => {
        const { navigate, door } = navigateDoor();
        const row = draw(
            NavItem,
            {
                to: { name: 'jobs' },
                onClick: (event: MouseEvent) => event.shiftKey && event.preventDefault(),
            },
            { door, slots: { default: () => 'Jobs' } },
        ).element;
        expect(row.getAttribute('href')).toBe('/bench/jobs');
        expect(press(row, { metaKey: true }).defaultPrevented).toBe(false);
        press(row, { shiftKey: true });
        expect(navigate).not.toHaveBeenCalled();
        press(row);
        expect(navigate).toHaveBeenCalledWith({ name: 'jobs' }, expect.any(MouseEvent));
    });

    // Fails if: a route object with no address is drawn as a dead anchor.
    it('draws no link for a route object it has no address for', () => {
        const navigate = vi.fn();
        const wrapper = draw(
            NavItem,
            { to: { name: 'jobs' } },
            { door: { navigate }, slots: { default: () => 'Jobs' } },
        );
        expect(wrapper.element.tagName).toBe('DIV');
    });

    // Fails if: a route object with no door at all becomes a link nobody can follow.
    it('draws no link for a route object with no door and no router', () => {
        const wrapper = draw(
            StatTile,
            { label: 'Open jobs', value: 23, to: { name: 'jobs' } },
            { door: null, router: false },
        );
        expect(wrapper.element.tagName).not.toBe('A');
        expect(wrapper.element.querySelector('a')).toBeNull();
    });
});

describe('provideLinkDoor', () => {
    // Fails if: a door set in a component does not reach the parts below it.
    it('sets the door for everything below the calling component', () => {
        const Shell = defineComponent({
            setup() {
                provideLinkDoor(componentDoor);
                return () => h(NavItem, { to: '/jobs' }, () => 'Jobs');
            },
        });
        const wrapper = mount(Shell, { global: { components: { RouterLink } } });
        mounted.push(wrapper);
        expect(benchLinks(wrapper)).toEqual(['/bench/jobs']);
    });
});

describe('createLinkDoor during a server render', () => {
    // Fails if: the plugin touches the document, or the door does not reach a server render.
    it('installs on a server-rendered application and draws through the door', async () => {
        const app = createSSRApp({ render: () => h(NavItem, { to: '/jobs' }, () => 'Jobs') });
        app.use(createLinkDoor(componentDoor));
        const html = await renderToString(app);
        expect(html).toContain('href="/bench/jobs"');
        expect(html).toContain('data-bench-link');
    });

    // Fails if: an `aria-current` that `props` returns is in the server's markup, where no mount
    // takes it away again, or takes the place of the part's own.
    it('drops an aria-current props returns from the server’s markup', async () => {
        const app = createSSRApp({
            render: () => [
                // A stat tile binds no `aria-current` of its own, so nothing would outrank it.
                h(StatTile, { label: 'Open jobs', value: 23, to: '/jobs' }),
                h(NavItem, { to: '/parts', current: true }, () => 'Parts'),
            ],
        });
        app.use(
            createLinkDoor({
                component: SpreadLink,
                props: (target) => ({ to: String(target), 'aria-current': 'step' }),
            }),
        );
        const html = await renderToString(app);
        expect(html).toContain('href="/jobs"');
        expect(html).not.toContain('aria-current="step"');
        expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    });
});

/**
 * Stands in for a router whose link marks the active route itself: it reads the location from a
 * store of its own, matches it by prefix (the root matches every page), and writes
 * `aria-current="page"` and `data-status="active"` AFTER the attributes it is handed, so a part's
 * own `aria-current` loses to it. Like a framework's link around a router's, the anchor is drawn
 * by an inner component, so a change of location renders that one again and neither the part nor
 * the component the door was given.
 */
const location = ref('/');
const ActiveAnchor = defineComponent({
    name: 'ActiveAnchor',
    inheritAttrs: false,
    props: { to: { type: String, required: true } },
    setup(props, { attrs, slots }) {
        return () => {
            const at = location.value;
            const active =
                at === props.to || at.startsWith(props.to === '/' ? '/' : `${props.to}/`);
            return h(
                'a',
                {
                    ...attrs,
                    href: props.to,
                    ...(active ? { 'aria-current': 'page', 'data-status': 'active' } : {}),
                },
                slots.default?.(),
            );
        };
    },
});
const ActiveLink = defineComponent({
    name: 'ActiveLink',
    inheritAttrs: false,
    props: { to: { type: String, required: true } },
    setup(props, { attrs, slots }) {
        return () => h(ActiveAnchor, { ...attrs, to: props.to }, slots);
    },
});

const activeDoor: LinkDoor = { component: ActiveLink, prop: 'to' };

/** The `href` of every element in the document that says it is the current page. */
function marked(): (string | null)[] {
    return [...document.querySelectorAll('[aria-current]')].map((a) => a.getAttribute('href'));
}

async function settle(): Promise<void> {
    await nextTick();
    await Promise.resolve();
}

describe('a link door whose component marks the active route itself', () => {
    const items = [
        { label: 'Bench', to: '/' },
        { label: 'Jobs', to: '/jobs' },
        { label: 'Settings', to: '/settings' },
        { label: 'Staff', to: '/settings/staff' },
    ];

    afterEach(() => {
        location.value = '/';
    });

    // Fails if: the router's own `aria-current` survives beside the part's, so the root row and a
    // parent row are announced as the current page too.
    it('keeps the part’s current the only one, also when the router renders on its own', async () => {
        location.value = '/settings/staff';
        draw(NavSidebar, { items, current: '/settings/staff' }, { door: activeDoor });
        await settle();
        expect(marked()).toEqual(['/settings/staff']);
        expect(
            document.querySelector('[href="/settings/staff"]')!.getAttribute('aria-current'),
        ).toBe('page');
        // The router's other marking is its own.
        expect(document.querySelector('[href="/"]')!.getAttribute('data-status')).toBe('active');

        location.value = '/jobs/42';
        await settle();
        expect(marked()).toEqual(['/settings/staff']);
    });

    // Fails if: a family that never marks a link current lets the router mark one.
    it('lets no other family’s link be marked by the router', async () => {
        location.value = '/jobs/42';
        draw(
            PageHeader,
            { title: 'Brake service', backTo: '/jobs', backLabel: 'Jobs' },
            {
                door: activeDoor,
            },
        );
        draw(
            Breadcrumbs,
            {
                items: [
                    { label: 'Bench', to: '/' },
                    { label: 'Jobs', to: '/jobs' },
                    { label: 'Job 42' },
                ],
            },
            { door: activeDoor },
        );
        draw(StatTile, { label: 'Open jobs', value: 23, to: '/jobs' }, { door: activeDoor });
        await settle();
        // Only the trail's last crumb, which is no link, is the current page.
        expect(marked()).toEqual([null]);
    });

    // Fails if: a link tab is marked by the router beside the chosen one.
    it('keeps a link tab’s current the only one', async () => {
        location.value = '/jobs/1042/parts';
        draw(
            Tabs,
            {
                kind: 'links',
                listLabel: 'Repair job',
                modelValue: 'parts',
                items: [
                    { value: 'overview', label: 'Overview', to: '/jobs/1042' },
                    { value: 'parts', label: 'Parts', to: '/jobs/1042/parts' },
                ],
            },
            { door: activeDoor },
        );
        await settle();
        expect(marked()).toEqual(['/jobs/1042/parts']);
        location.value = '/jobs/1042';
        await settle();
        expect(marked()).toEqual(['/jobs/1042/parts']);
    });

    // Fails if: a tree row is marked by the router beside the current one.
    it('keeps a tree row’s current the only one', async () => {
        location.value = '/settings/staff';
        draw(
            TreeNav,
            {
                'aria-label': 'Workshop',
                current: 'staff',
                rows: [
                    { key: 'bench', label: 'Bench', to: '/' },
                    { key: 'settings', label: 'Settings', to: '/settings' },
                    { key: 'staff', parentKey: 'settings', label: 'Staff', to: '/settings/staff' },
                ],
            },
            { door: activeDoor },
        );
        await settle();
        expect(marked()).toEqual(['/settings/staff']);
        location.value = '/settings';
        await settle();
        expect(marked()).toEqual(['/settings/staff']);
    });

    // Fails if: `match: 'prefix'` does not mark a section below itself, or marks two rows.
    it('marks the longest row under the page with match prefix', async () => {
        location.value = '/settings/staff/7';
        draw(
            NavSidebar,
            { items, current: '/settings/staff/7', match: 'prefix' },
            { door: activeDoor },
        );
        await settle();
        expect(marked()).toEqual(['/settings/staff']);
    });

    // Fails if: the default stops being exact.
    it('marks nothing below a row by default', async () => {
        location.value = '/settings/staff/7';
        draw(NavSidebar, { items, current: '/settings/staff/7' }, { door: activeDoor });
        await settle();
        expect(marked()).toEqual([]);
    });
});
