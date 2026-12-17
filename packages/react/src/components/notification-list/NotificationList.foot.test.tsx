import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { PopoverPanel } from '../popover-panel';
import { NotificationList } from './NotificationList';
import type { Notification } from './notifications';

// The shell, passed through unchanged, so a case can read the props it is given.
vi.mock('../popover-panel', async (load) => {
    const real = await load<typeof import('../popover-panel')>();
    return { ...real, PopoverPanel: vi.fn(real.PopoverPanel) };
});

installDomShims();

interface Entry extends Notification {
    title: string;
}

const unreadRows: Entry[] = Array.from({ length: 8 }, (_, index) => ({
    id: `n${index}`,
    title: `Job #${1042 + index} is ready for pick-up`,
    readAt: null,
}));

const row = ({ item }: { item: Notification }) => <span>{(item as Entry).title}</span>;

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

async function open() {
    const trigger = document.body.querySelector<HTMLElement>(
        '[data-slot="notification-list-trigger"]',
    )!;
    await act(async () => {
        fireEvent.click(trigger);
    });
}

const panel = () => document.body.querySelector<HTMLElement>('[data-slot="popover-panel"]')!;
const foot = () => document.body.querySelector<HTMLElement>('[data-testid="notification-foot"]');

describe('NotificationList, the foot line', () => {
    it("keeps today's foot without unreadCount", async () => {
        render(
            <NotificationList
                filters={[]}
                activeFilter="all"
                items={unreadRows.slice(0, 2)}
                row={row}
            />,
        );
        await open();
        expect(foot()).toBeNull();
        expect(panel().innerHTML).toMatchInlineSnapshot(
            `"<div class="flex items-center justify-between gap-2 border-b border-border p-2"><div class="flex flex-wrap gap-1"></div><button type="button" data-testid="notification-read-all" class="text-primary hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset">Mark all as read</button></div><p role="status" data-testid="notification-status" data-state="ready" class="sr-only">Notifications: 2</p><ul class="m-0 list-none p-0"><li data-slot="notification-row" data-unread="true" class="border-border flex items-stretch border-b last:border-b-0"><button id="_r_0_-open-0" type="button" data-testid="notification-open-n0" class="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"><span aria-hidden="true" class="mt-1.5 size-2 shrink-0 rounded-full bg-primary"></span><span class="min-w-0 flex-1"><span>Job #1042 is ready for pick-up</span></span></button><button type="button" data-testid="notification-read-item-n0" aria-label="Mark as read" aria-describedby="_r_0_-open-0" title="Mark as read" class="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="m5 12 5 5 9-10"></path></svg></button></li><li data-slot="notification-row" data-unread="true" class="border-border flex items-stretch border-b last:border-b-0"><button id="_r_0_-open-1" type="button" data-testid="notification-open-n1" class="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"><span aria-hidden="true" class="mt-1.5 size-2 shrink-0 rounded-full bg-primary"></span><span class="min-w-0 flex-1"><span>Job #1043 is ready for pick-up</span></span></button><button type="button" data-testid="notification-read-item-n1" aria-label="Mark as read" aria-describedby="_r_0_-open-1" title="Mark as read" class="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="m5 12 5 5 9-10"></path></svg></button></li></ul>"`,
        );
    });

    it('says how many more are unread', async () => {
        render(
            <NotificationList
                filters={[]}
                activeFilter="all"
                items={unreadRows}
                row={row}
                unreadCount={30}
                seeAll={<a href="/notifications">See all</a>}
            />,
        );
        await open();
        const line = foot()!;
        expect(line.textContent).toContain('Showing the latest unread: 8 of 30.');
        const link = line.querySelector('a')!;
        expect(link.textContent).toBe('See all');
        expect(link.parentElement!.className).toContain('ms-1');
        expect(line.className).toContain('border-t');
        expect(line.getAttribute('role')).toBeNull();
    });

    it('draws no foot when every unread row is shown', async () => {
        render(
            <NotificationList
                filters={[]}
                activeFilter="all"
                items={unreadRows}
                row={row}
                unreadCount={8}
            />,
        );
        await open();
        expect(foot()).toBeNull();
    });

    it('fits a phone', async () => {
        render(<NotificationList filters={[]} activeFilter="all" items={unreadRows} row={row} />);
        await open();
        expect(panel().className).toContain('max-sm:w-[calc(100vw-16px)]');
        expect(panel().className).toContain(
            'max-sm:max-h-(--reka-popover-content-available-height)',
        );
    });
    it('draws nothing with no unread row listed, or no row at all', async () => {
        const read = unreadRows.map((item) => ({ ...item, readAt: '2026-12-01T09:00:00Z' }));
        render(
            <NotificationList
                filters={[]}
                activeFilter="all"
                items={read}
                row={row}
                unreadCount={30}
            />,
        );
        await open();
        expect(foot()).toBeNull();
        cleanup();
        render(
            <NotificationList
                filters={[]}
                activeFilter="all"
                items={[]}
                row={row}
                unreadCount={30}
            />,
        );
        await open();
        expect(foot()).toBeNull();
    });

    it('says it in the singular for one row', async () => {
        render(
            <NotificationList
                filters={[]}
                activeFilter="all"
                items={unreadRows.slice(0, 1)}
                row={row}
                unreadCount={30}
            />,
        );
        await open();
        expect(foot()!.textContent).toBe('Showing the latest of 30 unread.');
    });

    it('keeps 8px from each screen edge', () => {
        render(<NotificationList filters={[]} activeFilter="all" items={unreadRows} row={row} />);
        const props = vi.mocked(PopoverPanel).mock.calls.at(-1)![0] as {
            collisionPadding?: number;
        };
        expect(props.collisionPadding).toBe(8);
    });
});
