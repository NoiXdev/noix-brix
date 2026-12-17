import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import { PopoverPanel } from '../popover-panel';
import NotificationList from './NotificationList.vue';
import type { Notification } from './notifications';

interface Entry extends Notification {
    title: string;
}

const unreadRows: Entry[] = Array.from({ length: 8 }, (_, index) => ({
    id: `n${index}`,
    title: `Job #${1042 + index} is ready for pick-up`,
    readAt: null,
}));

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountList(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(NotificationList, {
        props: { items: unreadRows, filters: [], activeFilter: 'all', ...props },
        slots: { row: ({ item }: { item: Entry }) => h('span', item.title), ...slots } as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

async function open(wrapper: VueWrapper) {
    await wrapper.get('[data-slot="notification-list-trigger"]').trigger('click');
    await flushPromises();
}

const panel = () => document.body.querySelector<HTMLElement>('[data-slot="popover-panel"]')!;
const foot = () => document.body.querySelector<HTMLElement>('[data-testid="notification-foot"]');

describe('NotificationList, the foot line', () => {
    it("keeps today's foot without unreadCount", async () => {
        const wrapper = mountList({ items: unreadRows.slice(0, 2) });
        await open(wrapper);
        expect(foot()).toBeNull();
        expect(panel().innerHTML).toMatchInlineSnapshot(
            `"<div class="flex items-center justify-between gap-2 border-b border-border p-2"><div class="flex flex-wrap gap-1"></div><button type="button" data-testid="notification-read-all" class="text-primary hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset">Mark all as read</button></div><p role="status" data-testid="notification-status" data-state="ready" class="sr-only">Notifications: 2</p><ul class="m-0 list-none p-0"><li data-slot="notification-row" data-unread="true" class="border-border flex items-stretch border-b last:border-b-0"><button id="v-0-open-0" type="button" data-testid="notification-open-n0" class="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"><span aria-hidden="true" class="mt-1.5 size-2 shrink-0 rounded-full bg-primary"></span><span class="min-w-0 flex-1"><span>Job #1042 is ready for pick-up</span></span></button><button type="button" data-testid="notification-read-item-n0" aria-label="Mark as read" aria-describedby="v-0-open-0" title="Mark as read" class="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="m5 12 5 5 9-10"></path></svg></button></li><li data-slot="notification-row" data-unread="true" class="border-border flex items-stretch border-b last:border-b-0"><button id="v-0-open-1" type="button" data-testid="notification-open-n1" class="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"><span aria-hidden="true" class="mt-1.5 size-2 shrink-0 rounded-full bg-primary"></span><span class="min-w-0 flex-1"><span>Job #1043 is ready for pick-up</span></span></button><button type="button" data-testid="notification-read-item-n1" aria-label="Mark as read" aria-describedby="v-0-open-1" title="Mark as read" class="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="m5 12 5 5 9-10"></path></svg></button></li></ul>"`,
        );
    });

    it('says how many more are unread', async () => {
        const wrapper = mountList(
            { unreadCount: 30 },
            { 'see-all': () => h('a', { href: '/notifications' }, 'See all') },
        );
        await open(wrapper);
        const line = foot()!;
        expect(line.textContent).toContain('Showing the latest unread: 8 of 30.');
        const link = line.querySelector('a')!;
        expect(link.textContent).toBe('See all');
        expect(link.parentElement!.className).toContain('ms-1');
        expect(line.className).toContain('border-t');
        expect(line.getAttribute('role')).toBeNull();
    });

    it('draws no foot when every unread row is shown', async () => {
        const wrapper = mountList({ unreadCount: 8 });
        await open(wrapper);
        expect(foot()).toBeNull();
    });

    it('fits a phone', async () => {
        const wrapper = mountList();
        await open(wrapper);
        expect(panel().className).toContain('max-sm:w-[calc(100vw-16px)]');
        expect(panel().className).toContain(
            'max-sm:max-h-(--reka-popover-content-available-height)',
        );
    });
    it('draws nothing with no unread row listed, or no row at all', async () => {
        const read = unreadRows.map((item) => ({ ...item, readAt: '2026-12-01T09:00:00Z' }));
        const wrapper = mountList({ unreadCount: 30, items: read });
        await open(wrapper);
        expect(foot()).toBeNull();
        wrapper.unmount();
        mounted.splice(0);
        document.body.innerHTML = '';
        const empty = mountList({ unreadCount: 30, items: [] });
        await open(empty);
        expect(foot()).toBeNull();
    });

    it('says it in the singular for one row', async () => {
        const wrapper = mountList({ unreadCount: 30, items: unreadRows.slice(0, 1) });
        await open(wrapper);
        expect(foot()!.textContent).toBe('Showing the latest of 30 unread.');
    });

    it('keeps 8px from each screen edge', () => {
        const wrapper = mountList();
        expect(wrapper.findComponent(PopoverPanel).vm.$attrs['collision-padding']).toBe(8);
    });
});
