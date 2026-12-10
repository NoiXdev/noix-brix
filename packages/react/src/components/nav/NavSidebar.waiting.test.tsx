import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { NAV_FLYOUT_OPEN_DELAY } from './navChain';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import { NavSidebar } from './NavSidebar';
import type { NavNode } from './navNode';

installDomShims();

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

// Jobs 4 and Messages 3: 7 waits.
function Drawer({
    open,
    jobs = 4,
    onWaiting,
}: {
    open: boolean;
    jobs?: number;
    onWaiting: (total: number) => void;
}) {
    return (
        <NavSidebar drawer open={open} aria-label="Main" onWaitingChange={onWaiting}>
            <NavItem to="/jobs" count={jobs}>
                Jobs
            </NavItem>
            <NavItem to="/messages" count={3}>
                Messages
            </NavItem>
            <NavItem to="/today">Today</NavItem>
        </NavSidebar>
    );
}

describe('NavSidebar, what it reports as waiting', () => {
    // Fails if: opening a markup drawer reports a 0 (or a partial sum) before its rows have
    // registered, or a reopen reports again a total that did not change.
    it('reports a markup drawer’s total once, when it opens, and only when it changed', () => {
        const waiting = vi.fn();
        const view = render(<Drawer open={false} onWaiting={waiting} />);
        expect(waiting.mock.calls).toEqual([]);
        view.rerender(<Drawer open onWaiting={waiting} />);
        expect(waiting.mock.calls).toEqual([[7]]);
        view.rerender(<Drawer open={false} onWaiting={waiting} />);
        view.rerender(<Drawer open onWaiting={waiting} />);
        expect(waiting.mock.calls).toEqual([[7]]);
        view.rerender(<Drawer open={false} onWaiting={waiting} />);
        view.rerender(<Drawer open={false} jobs={20} onWaiting={waiting} />);
        // Shut, the drawer cannot see the change, and says nothing rather than a stale figure.
        expect(waiting.mock.calls).toEqual([[7]]);
        view.rerender(<Drawer open jobs={20} onWaiting={waiting} />);
        expect(waiting.mock.calls).toEqual([[7], [23]]);
    });

    // Fails if: the object door waits for the drawer to open before it says what waits.
    it('reports the object door’s total from the data while the drawer is shut', () => {
        const waiting = vi.fn();
        const items: NavNode[] = [
            { label: 'Jobs', to: '/jobs', count: 4 },
            { label: 'Messages', to: '/messages', count: 3 },
        ];
        const view = render(
            <NavSidebar drawer open={false} items={items} onWaitingChange={waiting} />,
        );
        expect(waiting.mock.calls).toEqual([[7]]);
        const fewer: NavNode[] = [{ label: 'Jobs', to: '/jobs', count: 9 }];
        view.rerender(<NavSidebar drawer open={false} items={fewer} onWaitingChange={waiting} />);
        view.rerender(<NavSidebar drawer open items={fewer} onWaitingChange={waiting} />);
        expect(waiting.mock.calls).toEqual([[7], [9]]);
    });

    // Fails if: a rail group handing its rows to its flyout reports the sum without them.
    it('reports nothing when a rail flyout opens', async () => {
        vi.useFakeTimers();
        const waiting = vi.fn();
        render(
            <NavSidebar collapsed aria-label="Main" onWaitingChange={waiting}>
                <NavItem to="/today" count={6} icon={<svg />}>
                    Today
                </NavItem>
                <NavGroup label="Bench" icon={<svg />}>
                    <NavItem to="/jobs" count={30}>
                        Jobs
                    </NavItem>
                </NavGroup>
            </NavSidebar>,
        );
        expect(waiting.mock.calls).toEqual([[36]]);
        fireEvent.pointerEnter(document.querySelector('[data-slot="nav-group-trigger"]')!);
        await act(() => vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY));
        await act(() => vi.advanceTimersByTimeAsync(0));
        expect(document.querySelector('[data-slot="nav-flyout"]')).not.toBeNull();
        expect(waiting.mock.calls).toEqual([[36]]);
    });

    // Fails if: a column of rows without counts renders twice on mount (every row registered 0).
    it('renders a column without counts once on mount', () => {
        const top = vi.fn(() => null);
        render(
            <NavSidebar top={top}>
                {Array.from({ length: 10 }, (_, index) => (
                    <NavItem key={index} to={`/row-${index}`}>
                        Row {index}
                    </NavItem>
                ))}
            </NavSidebar>,
        );
        expect(top).toHaveBeenCalledTimes(1);
    });

    // Fails if: a focusable control in the brand takes the opening focus from the close button.
    it('focuses the close button even when the brand holds a button', () => {
        render(
            <NavSidebar
                drawer
                open
                items={[{ label: 'Jobs', to: '/jobs' }]}
                aria-label="Main"
                brand={<button type="button">Workshop</button>}
            />,
        );
        const close = document.querySelector(
            '[data-slot="nav-sidebar-head"] [aria-label="Close menu"]',
        );
        expect(close).not.toBeNull();
        expect(document.activeElement).toBe(close);
    });

    // Fails if: `className` and `style` land on different elements of a column with a footer.
    it('puts `className` and `style` on the column element, with or without a footer', () => {
        const items: NavNode[] = [{ label: 'Jobs', to: '/jobs' }];
        const plain = render(
            <NavSidebar items={items} className="mine" style={{ height: '100%' }} />,
        );
        const nav = plain.container.querySelector('nav')!;
        expect(nav.classList).toContain('mine');
        expect(nav.style.height).toBe('100%');
        cleanup();
        const footed = render(
            <NavSidebar
                items={items}
                className="mine"
                style={{ height: '100%' }}
                id="menu"
                footer={<b />}
            />,
        );
        const column = footed.container.querySelector<HTMLElement>(
            '[data-slot="nav-sidebar-column"]',
        )!;
        expect(column.classList).toContain('mine');
        expect(column.style.height).toBe('100%');
        expect(footed.container.querySelector('nav')!.getAttribute('style')).toBeNull();
        expect(footed.container.querySelector('nav')!.id).toBe('menu');
    });
});
