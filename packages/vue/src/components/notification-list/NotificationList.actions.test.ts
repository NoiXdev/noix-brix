import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import NotificationList from './NotificationList.vue';
import type { Notification } from './notifications';

interface Entry extends Notification {
    title: string;
}

const items: Entry[] = [
    { id: 'a', title: 'Frame ready', readAt: null },
    { id: 'b', title: 'Wheel delivered', readAt: '2026-11-30T09:00:00Z' },
    { id: 'c', title: 'Brake pads low', readAt: null },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountList(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(NotificationList, {
        props: { items, filters: [], activeFilter: 'all', ...props },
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
const byTestid = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const all = (prefix: string) => [
    ...document.body.querySelectorAll<HTMLElement>(`[data-testid^="${prefix}"]`),
];

describe('NotificationList, mark as unread and dismiss', () => {
    it("draws today's markup without the two props", async () => {
        const plain = mountList();
        await open(plain);
        const today = panel().innerHTML;
        plain.unmount();
        mounted.splice(0);
        document.body.innerHTML = '';

        const off = mountList({ unreadable: false, dismissible: false });
        await open(off);
        // The ids carry the instance's own prefix, so they are read apart from the rest.
        const strip = (html: string) => html.replace(/v-\d+-open/g, 'open');
        expect(strip(panel().innerHTML)).toBe(strip(today));
        expect(all('notification-unread-item-')).toEqual([]);
        expect(all('notification-dismiss-item-')).toEqual([]);
    });

    it('draws mark-as-unread on a read row only, with unreadable', async () => {
        const wrapper = mountList({ unreadable: true });
        await open(wrapper);
        expect(all('notification-unread-item-').map((el) => el.dataset.testid)).toEqual([
            'notification-unread-item-b',
        ]);
        expect(all('notification-read-item-').map((el) => el.dataset.testid)).toEqual([
            'notification-read-item-a',
            'notification-read-item-c',
        ]);
        const button = byTestid('notification-unread-item-b')!;
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Mark as unread');
        expect(button.getAttribute('title')).toBe('Mark as unread');
        expect(button.getAttribute('aria-describedby')).toBe(byTestid('notification-open-b')!.id);
        // The row's existing action column: the same look as the mark-read button.
        expect(button.className).toBe(byTestid('notification-read-item-a')!.className);
        expect(button.querySelector('svg')?.getAttribute('class')).toBe('size-3.5');
    });

    it('draws a dismiss button after every row, with dismissible', async () => {
        const wrapper = mountList({ dismissible: true });
        await open(wrapper);
        expect(all('notification-dismiss-item-').map((el) => el.dataset.testid)).toEqual([
            'notification-dismiss-item-a',
            'notification-dismiss-item-b',
            'notification-dismiss-item-c',
        ]);
        const button = byTestid('notification-dismiss-item-a')!;
        expect(button.getAttribute('aria-label')).toBe('Dismiss');
        expect(button.getAttribute('title')).toBe('Dismiss');
        expect(button.getAttribute('aria-describedby')).toBe(byTestid('notification-open-a')!.id);
        expect(button.className).toBe(byTestid('notification-read-item-a')!.className);
        // After the read action, last in its row.
        expect(button.parentElement!.lastElementChild).toBe(button);
        expect(button.previousElementSibling).toBe(byTestid('notification-read-item-a'));
        expect(all('notification-unread-item-')).toEqual([]);
    });

    it('draws both actions in order on a read row with both props', async () => {
        const wrapper = mountList({ unreadable: true, dismissible: true });
        await open(wrapper);
        const row = byTestid('notification-open-b')!.parentElement!;
        expect([...row.children].map((el) => el.getAttribute('data-testid'))).toEqual([
            'notification-open-b',
            'notification-unread-item-b',
            'notification-dismiss-item-b',
        ]);
    });

    it('reports the id with unread and with dismiss, and nothing else', async () => {
        const wrapper = mountList({ unreadable: true, dismissible: true });
        await open(wrapper);
        byTestid('notification-unread-item-b')!.click();
        byTestid('notification-dismiss-item-c')!.click();
        await flushPromises();
        expect(wrapper.emitted('unread')).toEqual([['b']]);
        expect(wrapper.emitted('dismiss')).toEqual([['c']]);
        expect(wrapper.emitted('open')).toBeUndefined();
        expect(wrapper.emitted('read')).toBeUndefined();
    });

    it('takes the words from the registry and the glyphs from the slots', async () => {
        const wrapper = mountList(
            { unreadable: true, dismissible: true },
            {
                unread: () => h('i', { 'data-glyph': 'unread' }),
                dismiss: () => h('i', { 'data-glyph': 'dismiss' }),
            },
        );
        await open(wrapper);
        expect(
            byTestid('notification-unread-item-b')!.querySelector('[data-glyph="unread"]'),
        ).not.toBeNull();
        expect(
            byTestid('notification-dismiss-item-b')!.querySelector('[data-glyph="dismiss"]'),
        ).not.toBeNull();
    });

    it('draws an envelope with a dot and an x by default', async () => {
        const wrapper = mountList({ unreadable: true, dismissible: true });
        await open(wrapper);
        const envelope = byTestid('notification-unread-item-b')!.querySelector('svg')!;
        expect(envelope.querySelector('rect')).not.toBeNull();
        expect(envelope.querySelector('circle')?.getAttribute('fill')).toBe('currentColor');
        const cross = byTestid('notification-dismiss-item-b')!.querySelector('svg')!;
        expect(cross.getAttribute('class')).toBe('size-3.5');
    });

    it('keeps one button in place as a row turns unread, so focus stays on it', async () => {
        const list = ref<Entry[]>(items.map((item) => ({ ...item })));
        const Parent = defineComponent({
            setup: () => () =>
                h(
                    NotificationList,
                    {
                        items: list.value,
                        filters: [],
                        activeFilter: 'all',
                        unreadable: true,
                        open: true,
                    },
                    { row: ({ item }: { item: Entry }) => h('span', item.title) },
                ),
        });
        const wrapper = mount(Parent, { attachTo: document.body });
        mounted.push(wrapper as never);
        await flushPromises();
        const button = byTestid('notification-unread-item-b')!;
        button.focus();
        list.value = list.value.map((item) => (item.id === 'b' ? { ...item, readAt: null } : item));
        await flushPromises();
        expect(byTestid('notification-read-item-b')).toBe(button);
        expect(document.activeElement).toBe(button);
        expect(button.getAttribute('aria-label')).toBe('Mark as read');
    });
});

describe('NotificationList, focus when a row leaves', () => {
    function mountDriven(start: Entry[]) {
        const list = ref<Entry[]>(start);
        const Parent = defineComponent({
            setup: () => () =>
                h(
                    NotificationList,
                    {
                        items: list.value,
                        filters: [],
                        activeFilter: 'all',
                        dismissible: true,
                        open: true,
                    },
                    { row: ({ item }: { item: Entry }) => h('span', item.title) },
                ),
        });
        const wrapper = mount(Parent, { attachTo: document.body });
        mounted.push(wrapper as never);
        return list;
    }

    it("moves to the next row's open button when the focused row is dismissed", async () => {
        const list = mountDriven(items);
        await flushPromises();
        byTestid('notification-dismiss-item-a')!.focus();
        list.value = items.filter((item) => item.id !== 'a');
        await flushPromises();
        expect(document.activeElement).toBe(byTestid('notification-open-b'));
    });

    it("moves to the previous row's open button when the last row leaves", async () => {
        const list = mountDriven(items);
        await flushPromises();
        byTestid('notification-open-c')!.focus();
        list.value = items.filter((item) => item.id !== 'c');
        await flushPromises();
        expect(document.activeElement).toBe(byTestid('notification-open-b'));
    });

    it('skips rows that leave with it, in both directions', async () => {
        const list = mountDriven(items);
        await flushPromises();
        byTestid('notification-dismiss-item-b')!.focus();
        list.value = items.filter((item) => item.id === 'a');
        await flushPromises();
        expect(document.activeElement).toBe(byTestid('notification-open-a'));
    });

    it('moves to the panel when no row is left', async () => {
        const list = mountDriven([items[0]!]);
        await flushPromises();
        byTestid('notification-dismiss-item-a')!.focus();
        list.value = [];
        await flushPromises();
        expect(document.activeElement).toBe(panel());
    });

    it('leaves focus alone when another row leaves', async () => {
        const list = mountDriven(items);
        await flushPromises();
        const kept = byTestid('notification-dismiss-item-c')!;
        kept.focus();
        list.value = items.filter((item) => item.id !== 'a');
        await flushPromises();
        expect(document.activeElement).toBe(kept);
    });

    it('leaves focus alone when it is outside the rows', async () => {
        const list = mountDriven(items);
        await flushPromises();
        const readAll = byTestid('notification-read-all')!;
        readAll.focus();
        list.value = [];
        await flushPromises();
        expect(document.activeElement).toBe(readAll);
    });
});
