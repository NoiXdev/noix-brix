import { toast, type LinkTarget } from '@noix-dev/brix-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, type Component, type Plugin } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
    Breadcrumbs,
    NavItem,
    PageHeader,
    StatTile,
    Tabs,
    TimerChip,
    ToastHost,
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
});
