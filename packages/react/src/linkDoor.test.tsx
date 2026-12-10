import { toast, type LinkTarget } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ComponentPropsWithRef, MouseEvent } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from './test/dom';
import {
    Breadcrumbs,
    LinkDoorProvider,
    NavItem,
    PageHeader,
    StatTile,
    Tabs,
    TimerChip,
    ToastHost,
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
