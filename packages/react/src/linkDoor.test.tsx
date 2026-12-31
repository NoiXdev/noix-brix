import { toast, type LinkTarget } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useRef, useSyncExternalStore, type ComponentPropsWithRef, type MouseEvent } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from './test/dom';
import {
    Breadcrumbs,
    Card,
    CardHeader,
    CardTitle,
    LinkDoorProvider,
    NavItem,
    NavSidebar,
    PageHeader,
    StatTile,
    Tabs,
    TimerChip,
    ToastHost,
    TreeNav,
} from './index';
import type { LinkDoor } from './linkDoor';

installDomShims();

afterEach(() => {
    act(() => toast.clear());
    cleanup();
    document.body.innerHTML = '';
});

/**
 * Stands in for a router's own link component whose address prop is `to`: it draws one anchor
 * and passes `className`, the other props, the ref and the handlers it is given on to it, as a
 * door's component must. A route object is drawn at an address of its own making.
 */
function BenchLink({ to, ...rest }: Omit<ComponentPropsWithRef<'a'>, 'href'> & { to: LinkTarget }) {
    const href = typeof to === 'string' ? `/bench${to}` : `/bench/${String(to.name)}`;
    return <a {...rest} href={href} data-bench-link="" />;
}

const componentDoor: LinkDoor = { component: BenchLink, prop: 'to' };

function withDoor(node: React.ReactNode, door: LinkDoor = componentDoor) {
    return render(<LinkDoorProvider door={door}>{node}</LinkDoorProvider>);
}

const benchLinks = () =>
    [...document.querySelectorAll('[data-bench-link]')].map((a) => a.getAttribute('href'));

describe('a link door with a component', () => {
    // Fails if: a part stops drawing the application's own link component, or skips its prop.
    it('draws every family’s link through the door’s component, in its prop', () => {
        withDoor(
            <>
                <NavItem to="/jobs">Jobs</NavItem>
                <Breadcrumbs items={[{ label: 'Jobs', to: '/jobs' }, { label: 'Brake service' }]} />
                <StatTile label="Open jobs" value={23} to="/jobs" />
                <TimerChip state="paused" elapsed={60_000} label="Job #1042" to="/jobs/1042" />
                <PageHeader title="Brake service" backTo="/jobs" backLabel="Jobs" />
                <Tabs
                    kind="links"
                    listLabel="Repair job"
                    value="parts"
                    items={[
                        { value: 'overview', label: 'Overview', to: '/jobs/1042' },
                        { value: 'parts', label: 'Parts', to: '/jobs/1042/parts' },
                    ]}
                />
                <ToastHost />
            </>,
        );
        act(() => {
            toast.success('Job saved', { to: '/jobs/7', label: 'To the job' });
        });
        expect(benchLinks()).toEqual([
            '/bench/jobs',
            '/bench/jobs',
            '/bench/jobs',
            '/bench/jobs/1042',
            '/bench/jobs',
            '/bench/jobs/1042',
            '/bench/jobs/1042/parts',
            '/bench/jobs/7',
        ]);
    });

    // Fails if: the part's look, slot or current state does not reach the anchor.
    it('passes the part’s class and attributes through the component', () => {
        withDoor(
            <NavItem to="/jobs" current>
                Jobs
            </NavItem>,
        );
        const row = document.querySelector('[data-bench-link]')!;
        expect(row.getAttribute('data-slot')).toBe('nav-item');
        expect(row.getAttribute('aria-current')).toBe('page');
        expect(row.className).toContain('cursor-pointer');
    });

    // Fails if: a route object is refused, or stringified before it reaches the component.
    it('hands a route object to the component as it is', () => {
        withDoor(<NavItem to={{ name: 'jobs' }}>Jobs</NavItem>);
        expect(benchLinks()).toEqual(['/bench/jobs']);
    });

    // Fails if: an outside address, a new tab or a download reaches the router.
    it('draws a plain anchor for an outside address or another target', () => {
        withDoor(
            <>
                <NavItem to="https://parts.example/7">Supplier</NavItem>
                <NavItem to="/jobs" target="_blank">
                    Jobs
                </NavItem>
            </>,
        );
        expect(benchLinks()).toEqual([]);
        const anchors = [...document.querySelectorAll('a')];
        expect(anchors.map((a) => a.getAttribute('href'))).toEqual([
            'https://parts.example/7',
            '/jobs',
        ]);
    });

    // Fails if: a family's own onNavigate stops overriding the door.
    it('lets a family’s onNavigate override the door for a string', () => {
        const onNavigate = vi.fn((_to: string, event: MouseEvent) => event.preventDefault());
        withDoor(
            <NavItem to="/jobs" onNavigate={onNavigate}>
                Jobs
            </NavItem>,
        );
        expect(benchLinks()).toEqual([]);
        const row = document.querySelector('a')!;
        expect(row.getAttribute('href')).toBe('/jobs');
        fireEvent.click(row);
        expect(onNavigate).toHaveBeenCalledWith('/jobs', expect.anything());
    });

    // Fails if: a route object is handed to a family's onNavigate, which is typed for a string.
    it('sends a route object to the door even beside a family’s onNavigate', () => {
        const onNavigate = vi.fn();
        withDoor(
            <NavItem to={{ name: 'jobs' }} onNavigate={onNavigate}>
                Jobs
            </NavItem>,
        );
        expect(benchLinks()).toEqual(['/bench/jobs']);
        fireEvent.click(document.querySelector('a')!);
        expect(onNavigate).not.toHaveBeenCalled();
    });
});

/**
 * Stands in for a router link that takes a route object spread over its props (`to` and
 * `search`): it writes what it was handed on its anchor, so a test can read it back.
 */
function SpreadLink({
    to,
    search,
    ...rest
}: Omit<ComponentPropsWithRef<'a'>, 'href'> & { to: string; search?: unknown }) {
    return <a {...rest} href={to} data-spread-link={JSON.stringify({ to, search })} />;
}

/** The owner's mapping: a string is `to`, a route object is spread as it is. */
const spreadDoor: LinkDoor = {
    component: SpreadLink,
    props: (target) => (typeof target === 'string' ? { to: target } : target),
};

const spreadLinks = () =>
    [...document.querySelectorAll('[data-spread-link]')].map((a) =>
        JSON.parse(a.getAttribute('data-spread-link')!),
    );

const filtered = { to: '/jobs', search: { status: ['open'] } } satisfies LinkTarget;

describe('a link door with props', () => {
    // Fails if: the door hands the whole target in one prop instead of what `props` returns.
    it('spreads a route object over the component’s props, and maps a string', () => {
        withDoor(
            <>
                <NavItem to={filtered}>Open jobs</NavItem>
                <NavItem to="/parts">Parts</NavItem>
            </>,
            spreadDoor,
        );
        expect(spreadLinks()).toEqual([
            { to: '/jobs', search: { status: ['open'] } },
            { to: '/parts' },
        ]);
        const anchors = [...document.querySelectorAll('a')];
        expect(anchors.map((a) => a.getAttribute('href'))).toEqual(['/jobs', '/parts']);
        expect(anchors.some((a) => a.hasAttribute('brixrouteprops'))).toBe(false);
    });

    // Fails if: a family draws its link past the door's `props`.
    it('reaches the stat tile, the navigation row, a crumb and a card', () => {
        withDoor(
            <>
                <StatTile label="Open jobs" value={23} to={filtered} />
                <NavSidebar items={[{ label: 'Open jobs', to: filtered }]} />
                <Breadcrumbs
                    items={[{ label: 'Open jobs', to: filtered }, { label: 'Brake service' }]}
                />
                <Card to={filtered}>
                    <CardHeader>
                        <CardTitle>Open jobs</CardTitle>
                    </CardHeader>
                </Card>
            </>,
            spreadDoor,
        );
        const want = { to: '/jobs', search: { status: ['open'] } };
        expect(spreadLinks()).toEqual([want, want, want, want]);
    });

    // Fails if: what `props` returns overrides the part's class, slot, current state or handler.
    it('lays what props returns under the part’s own className, props and handlers', () => {
        const routed = vi.fn();
        const onClick = vi.fn((event: MouseEvent) => event.preventDefault());
        const door: LinkDoor = {
            component: SpreadLink,
            props: () => ({
                to: '/jobs',
                className: 'route-class',
                'data-slot': 'route-slot',
                'aria-current': 'step',
                'data-route': 'open',
                onClick: routed,
            }),
        };
        withDoor(
            <>
                <NavItem to="/jobs">Jobs</NavItem>
                <NavItem to="/jobs" current data-route="bench" onClick={onClick}>
                    Jobs
                </NavItem>
            </>,
            door,
        );
        const [plain, own] = [...document.querySelectorAll('a')];
        expect(plain!.getAttribute('data-slot')).toBe('nav-item');
        expect(plain!.className).toContain('cursor-pointer');
        expect(plain!.className).not.toContain('route-class');
        // The part gave no current, so the router's own is taken away.
        expect(plain!.getAttribute('aria-current')).toBeNull();
        // A key the part does not give is the door's.
        expect(plain!.getAttribute('data-route')).toBe('open');
        expect(own!.getAttribute('aria-current')).toBe('page');
        expect(own!.getAttribute('data-route')).toBe('bench');
        fireEvent.click(own!);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(routed).not.toHaveBeenCalled();
    });

    // A guard: it passed before `props` existed. Fails if: `props` is asked about a destination
    // that is a plain anchor.
    it('is never called for an outside address, a new tab, a navigate door or onNavigate', () => {
        const props = vi.fn((target: LinkTarget) => ({ to: String(target) }));
        const onNavigate = vi.fn();
        withDoor(
            <>
                <NavItem to="https://parts.example/7">Supplier</NavItem>
                <NavItem to="/jobs" target="_blank">
                    Jobs
                </NavItem>
                <NavItem to="/jobs" download="">
                    Jobs
                </NavItem>
                <NavItem to="/jobs" onNavigate={onNavigate}>
                    Jobs
                </NavItem>
            </>,
            { component: SpreadLink, props },
        );
        withDoor(<NavItem to="/jobs">Jobs</NavItem>, { navigate: vi.fn(), props });
        expect(spreadLinks()).toEqual([]);
        expect(props).not.toHaveBeenCalled();
    });

    // A guard: it passed before `props` existed. Fails if: a door without `props` no longer hands
    // the target in its prop, alone.
    it('leaves a door without props exactly as it was', () => {
        const seen: Record<string, unknown>[] = [];
        function Recorder(props: Record<string, unknown>) {
            seen.push(props);
            return <a data-recorded="" />;
        }
        withDoor(<NavItem to={filtered}>Jobs</NavItem>, { component: Recorder });
        expect(seen.length).toBeGreaterThan(0);
        expect(Object.keys(seen.at(-1)!).sort()).toEqual(
            [
                'aria-current',
                'aria-label',
                'children',
                'className',
                'data-slot',
                'onClick',
                'ref',
                'title',
                'to',
            ].sort(),
        );
        expect(seen.at(-1)!.to).toBe(filtered);
    });
});

describe('a link door with navigate', () => {
    function navigateDoor() {
        const navigate = vi.fn();
        const door: LinkDoor = {
            navigate,
            href: (to) => (typeof to === 'string' ? `/bench${to}` : `/bench/${String(to.name)}`),
        };
        return { navigate, door };
    }

    // Fails if: the anchor loses its address, or a plain press is not cancelled and routed.
    it('draws a plain anchor at href(to) and hands a plain press to navigate', () => {
        const { navigate, door } = navigateDoor();
        withDoor(<NavItem to="/jobs">Jobs</NavItem>, door);
        const row = document.querySelector('a')!;
        expect(row.getAttribute('href')).toBe('/bench/jobs');
        const event = new window.MouseEvent('click', { bubbles: true, cancelable: true });
        row.dispatchEvent(event);
        expect(navigate).toHaveBeenCalledWith('/jobs', expect.anything());
        expect(event.defaultPrevented).toBe(true);
    });

    // Fails if: a modified press, or one the consumer cancelled, is routed anyway.
    it('leaves a modified press to the browser and a cancelled one to the consumer', () => {
        const { navigate, door } = navigateDoor();
        withDoor(
            <NavItem
                to={{ name: 'jobs' }}
                onClick={(event) => {
                    if (event.shiftKey) event.preventDefault();
                }}
            >
                Jobs
            </NavItem>,
            door,
        );
        const row = document.querySelector('a')!;
        expect(row.getAttribute('href')).toBe('/bench/jobs');
        fireEvent.click(row, { metaKey: true });
        fireEvent.click(row, { shiftKey: true });
        expect(navigate).not.toHaveBeenCalled();
        fireEvent.click(row);
        expect(navigate).toHaveBeenCalledWith({ name: 'jobs' }, expect.anything());
    });

    // Fails if: a route object with no address is drawn as a dead anchor.
    it('draws no link for a route object it has no address for, or with no door', () => {
        withDoor(<NavItem to={{ name: 'jobs' }}>Jobs</NavItem>, { navigate: vi.fn() });
        expect(document.querySelector('a')).toBeNull();
        cleanup();
        render(<StatTile label="Open jobs" value={23} to={{ name: 'jobs' }} />);
        expect(document.querySelector('a')).toBeNull();
    });
});

describe('ToastHost', () => {
    // Fails if: the toast's link stops reaching the application's router.
    it('takes onNavigate, and dismisses after it', () => {
        const onNavigate = vi.fn((_to: string, event: MouseEvent) => event.preventDefault());
        render(<ToastHost onNavigate={onNavigate} />);
        act(() => {
            toast.success('Job saved', { to: '/jobs/7' });
        });
        const link = document.querySelector('[data-testid="toast-link"]')!;
        expect(link.getAttribute('href')).toBe('/jobs/7');
        act(() => {
            fireEvent.click(link);
        });
        expect(onNavigate).toHaveBeenCalledWith('/jobs/7', expect.anything());
        expect(document.querySelector('[data-testid="toast-link"]')).toBeNull();
    });

    // Fails if: a route object with no door is drawn as a link with no address.
    it('draws no link for a route object with no door', () => {
        render(<ToastHost />);
        act(() => {
            toast.success('Job saved', { to: { name: 'job' } });
        });
        expect(document.querySelector('[data-testid="toast-link"]')).toBeNull();
    });
});

describe('LinkDoorProvider during a server render', () => {
    // Fails if: the provider touches the document, or the door does not reach a server render.
    it('renders on a server and draws through the door', () => {
        const html = renderToString(
            <LinkDoorProvider door={componentDoor}>
                <NavItem to="/jobs">Jobs</NavItem>
            </LinkDoorProvider>,
        );
        expect(html).toContain('href="/bench/jobs"');
        expect(html).toContain('data-bench-link');
    });
});

/**
 * Stands in for a router whose link marks the active route itself: it reads the location from a
 * store of its own, matches it by prefix (the root matches every page), and writes
 * `aria-current="page"` and `data-status="active"` AFTER the props it is handed, so a part's own
 * `aria-current` loses to it. A change of location renders the link again and not the part.
 */
const route = {
    at: '/',
    listeners: new Set<() => void>(),
    go(path: string) {
        route.at = path;
        for (const listener of route.listeners) listener();
    },
    subscribe(listener: () => void) {
        route.listeners.add(listener);
        return () => route.listeners.delete(listener);
    },
};

function ActiveLink({ to, ...rest }: Omit<ComponentPropsWithRef<'a'>, 'href'> & { to: string }) {
    const at = useSyncExternalStore(route.subscribe, () => route.at);
    const active = at === to || at.startsWith(to === '/' ? '/' : `${to}/`);
    return (
        <a
            {...rest}
            href={to}
            {...(active ? { 'aria-current': 'page' as const, 'data-status': 'active' } : {})}
        />
    );
}

const activeDoor: LinkDoor = { component: ActiveLink, prop: 'to' };

/** The `href` of every element in the document that says it is the current page. */
const marked = () =>
    [...document.querySelectorAll('[aria-current]')].map((a) => a.getAttribute('href'));

describe('a link door whose component marks the active route itself', () => {
    const items = [
        { label: 'Bench', to: '/' },
        { label: 'Jobs', to: '/jobs' },
        { label: 'Settings', to: '/settings' },
        { label: 'Staff', to: '/settings/staff' },
    ];

    afterEach(() => {
        route.at = '/';
    });

    // Fails if: the router's own `aria-current` survives beside the part's, so the root row and a
    // parent row are announced as the current page too.
    it('keeps the part’s current the only one, also when the router renders on its own', async () => {
        route.at = '/settings/staff';
        withDoor(<NavSidebar items={items} current="/settings/staff" />, activeDoor);
        await act(async () => {});
        expect(marked()).toEqual(['/settings/staff']);
        expect(
            document.querySelector('[href="/settings/staff"]')!.getAttribute('aria-current'),
        ).toBe('page');
        // The router's other marking is its own.
        expect(document.querySelector('[href="/"]')!.getAttribute('data-status')).toBe('active');

        await act(async () => route.go('/jobs/42'));
        expect(marked()).toEqual(['/settings/staff']);
    });

    // Fails if: the observer of the value before is left on the anchor, where a link component that
    // merges refs without handing back their cleanup never ends it. The two observers then write
    // over each other without end, which froze the page; the count stops them here.
    it('settles behind a link that drops the cleanup of a ref', async () => {
        function MergingLink({ ref, ...rest }: ComponentPropsWithRef<typeof ActiveLink>) {
            const own = useRef<HTMLAnchorElement | null>(null);
            return (
                <ActiveLink
                    {...rest}
                    ref={(node) => {
                        for (const one of [own, ref]) {
                            if (typeof one === 'function') one(node);
                            else if (one) one.current = node;
                        }
                    }}
                />
            );
        }
        const door: LinkDoor = { component: MergingLink, prop: 'to' };
        const drawn = (current: string) => (
            <LinkDoorProvider door={door}>
                <NavSidebar items={items} current={current} />
            </LinkDoorProvider>
        );
        let writes = 0;
        const count = () => {
            writes += 1;
            if (writes > 200) throw new Error('aria-current does not settle');
        };
        const set = Element.prototype.setAttribute;
        const remove = Element.prototype.removeAttribute;
        const spies = [
            vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (
                this: Element,
                name,
                value,
            ) {
                if (name === 'aria-current') count();
                set.call(this, name, value);
            }),
            vi.spyOn(Element.prototype, 'removeAttribute').mockImplementation(function (
                this: Element,
                name,
            ) {
                if (name === 'aria-current') count();
                remove.call(this, name);
            }),
        ];
        try {
            const view = render(drawn('/jobs'));
            await act(async () => {});
            expect(marked()).toEqual(['/jobs']);
            writes = 0;
            view.rerender(drawn('/settings'));
            await act(async () => {});
            expect(marked()).toEqual(['/settings']);
            expect(writes).toBeLessThan(20);
            // The one observer left still holds the part's value.
            await act(async () => route.go('/jobs/42'));
            expect(marked()).toEqual(['/settings']);
            expect(writes).toBeLessThan(20);
        } finally {
            for (const spy of spies) spy.mockRestore();
        }
    });

    // Fails if: a family that never marks a link current lets the router mark one.
    it('lets no other family’s link be marked by the router', async () => {
        route.at = '/jobs/42';
        withDoor(
            <>
                <PageHeader title="Brake service" backTo="/jobs" backLabel="Jobs" />
                <Breadcrumbs
                    items={[
                        { label: 'Bench', to: '/' },
                        { label: 'Jobs', to: '/jobs' },
                        { label: 'Job 42' },
                    ]}
                />
                <StatTile label="Open jobs" value={23} to="/jobs" />
            </>,
            activeDoor,
        );
        await act(async () => {});
        // Only the trail's last crumb, which is no link, is the current page.
        expect(marked()).toEqual([null]);
    });

    // Fails if: a link tab is marked by the router beside the chosen one.
    it('keeps a link tab’s current the only one', async () => {
        route.at = '/jobs/1042/parts';
        withDoor(
            <Tabs
                kind="links"
                listLabel="Repair job"
                value="parts"
                items={[
                    { value: 'overview', label: 'Overview', to: '/jobs/1042' },
                    { value: 'parts', label: 'Parts', to: '/jobs/1042/parts' },
                ]}
            />,
            activeDoor,
        );
        await act(async () => {});
        expect(marked()).toEqual(['/jobs/1042/parts']);
        await act(async () => route.go('/jobs/1042'));
        expect(marked()).toEqual(['/jobs/1042/parts']);
    });

    // Fails if: a tree row is marked by the router beside the current one.
    it('keeps a tree row’s current the only one', async () => {
        route.at = '/settings/staff';
        withDoor(
            <TreeNav
                aria-label="Workshop"
                current="staff"
                rows={[
                    { key: 'bench', label: 'Bench', to: '/' },
                    { key: 'settings', label: 'Settings', to: '/settings' },
                    { key: 'staff', parentKey: 'settings', label: 'Staff', to: '/settings/staff' },
                ]}
            />,
            activeDoor,
        );
        await act(async () => {});
        expect(marked()).toEqual(['/settings/staff']);
        await act(async () => route.go('/settings'));
        expect(marked()).toEqual(['/settings/staff']);
    });

    // Fails if: `match="prefix"` does not mark a section below itself, or marks two rows.
    it('marks the longest row under the page with match prefix', async () => {
        route.at = '/settings/staff/7';
        withDoor(
            <NavSidebar items={items} current="/settings/staff/7" match="prefix" />,
            activeDoor,
        );
        await act(async () => {});
        expect(marked()).toEqual(['/settings/staff']);
    });

    // Fails if: the default stops being exact.
    it('marks nothing below a row by default', async () => {
        route.at = '/settings/staff/7';
        withDoor(<NavSidebar items={items} current="/settings/staff/7" />, activeDoor);
        await act(async () => {});
        expect(marked()).toEqual([]);
    });
});
