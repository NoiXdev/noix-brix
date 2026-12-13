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
    { id: 's', title: '3 jobs are waiting for parts', readAt: null, expandable: true },
    { id: 'b', title: 'Wheel delivered', readAt: '2026-11-30T09:00:00Z', expandable: true },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const rowSlot = ({ item }: { item: Entry }) => h('span', item.title);
const detailsSlot = ({ item }: { item: Entry }) =>
    h('a', { href: `#${item.id}`, 'data-testid': `link-${item.id}` }, `Jobs for ${item.title}`);

function mountList(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
    attrs: Record<string, unknown> = {},
) {
    const wrapper = mount(NotificationList, {
        props: { items, filters: [], activeFilter: 'all', ...props },
        attrs,
        slots: { row: rowSlot, details: detailsSlot, ...slots } as never,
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
const status = () => byTestid('notification-status')!;
const trigger = () =>
    document.body.querySelector<HTMLElement>('[data-slot="notification-list-trigger"]')!;
// The ids carry the instance's own prefix, so they are read apart from the rest.
const strip = (html: string) => html.replace(/v-\d+-open/g, 'open');

/** The trigger and the panel as drawn, with the row slot alone and rows that do not open. */
async function markupOf(props: Record<string, unknown>) {
    const plain = items.map(({ id, title, readAt }) => ({ id, title, readAt }));
    const wrapper = mount(NotificationList, {
        props: { items: plain, filters: [], activeFilter: 'all', ...props },
        slots: { row: rowSlot } as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await open(wrapper);
    const html = { trigger: strip(trigger().outerHTML), panel: strip(panel().innerHTML) };
    wrapper.unmount();
    mounted.splice(0);
    document.body.innerHTML = '';
    return html;
}

describe("NotificationList's panel additions, off", () => {
    it("draws today's markup with none of them", async () => {
        const today = await markupOf({});
        const off = await markupOf({
            error: false,
            hideReadAll: false,
            expanded: [],
        });
        expect(off).toEqual(today);
        // A stale id in the model draws nothing either.
        expect(await markupOf({ expanded: ['a', 'gone'] })).toEqual(today);
    });
});

describe('NotificationList, the error line', () => {
    it('says so in the one status line, keeps given rows and draws no foot', async () => {
        const wrapper = mountList({ error: true, unreadCount: 30 });
        await open(wrapper);
        const line = status();
        expect(line.getAttribute('role')).toBe('status');
        expect(line.dataset.state).toBe('error');
        expect(line.textContent).toBe('Notifications could not be loaded.');
        expect(line.className).toContain('text-destructive');
        expect(line.className).not.toContain('sr-only');
        // Above the list, which stays.
        expect(line.nextElementSibling?.tagName).toBe('UL');
        expect(document.body.querySelectorAll('[data-slot="notification-row"]')).toHaveLength(3);
        expect(byTestid('notification-foot')).toBeNull();
        expect(byTestid('notification-retry')).toBeNull();
    });

    it('draws Try again only for a retry listener, and emits retry', async () => {
        const wrapper = mountList({ error: true, onRetry: () => undefined });
        await open(wrapper);
        const retry = byTestid('notification-retry')!;
        expect(retry.tagName).toBe('BUTTON');
        expect(retry.getAttribute('type')).toBe('button');
        expect(retry.dataset.slot).toBe('notification-retry');
        expect(retry.textContent).toBe('Try again');
        expect(retry.parentElement).toBe(status());
        expect(retry.className).toContain('text-primary');
        expect(retry.className).toContain('focus-visible:ring-inset');
        retry.click();
        await flushPromises();
        expect(wrapper.emitted('retry')).toEqual([[]]);
        expect(wrapper.emitted('open')).toBeUndefined();
    });

    it('takes the two overrides', async () => {
        const wrapper = mountList({
            error: true,
            errorLabel: 'The bench is offline.',
            retryLabel: 'Load again',
            onRetry: () => undefined,
        });
        await open(wrapper);
        expect(status().textContent).toBe('The bench is offline.Load again');
        expect(byTestid('notification-retry')!.textContent).toBe('Load again');
    });

    it('reads as loading while loading, with no retry', async () => {
        const wrapper = mountList({ error: true, loading: true, onRetry: () => undefined });
        await open(wrapper);
        expect(status().dataset.state).toBe('loading');
        expect(status().textContent).toBe('Loading notifications');
        expect(byTestid('notification-retry')).toBeNull();
    });

    it('says so with no rows at all', async () => {
        const wrapper = mountList({ error: true, items: [] });
        await open(wrapper);
        expect(status().dataset.state).toBe('error');
        expect(status().textContent).toBe('Notifications could not be loaded.');
        expect(document.body.querySelector('ul')).toBeNull();
    });
});

describe('NotificationList, a row that opens in place', () => {
    it('makes the row a disclosure that names its region', async () => {
        const wrapper = mountList();
        await open(wrapper);
        const button = byTestid('notification-open-s')!;
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.hasAttribute('aria-controls')).toBe(false);
        expect(byTestid('notification-details-s')).toBeNull();
        const chevron = button.querySelector<HTMLElement>('[data-slot="notification-chevron"]')!;
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
        // After the row's content.
        expect(button.lastElementChild).toBe(chevron);
        button.click();
        await flushPromises();
        const region = byTestid('notification-details-s')!;
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(button.getAttribute('aria-controls')).toBe(region.id);
        expect(region.getAttribute('role')).toBe('region');
        expect(region.getAttribute('aria-labelledby')).toBe(button.id);
        expect(region.dataset.slot).toBe('notification-details');
        expect(region.tagName).toBe('DIV');
        // Under the row, in the same list item, holding the caller's content.
        expect(region.parentElement).toBe(button.parentElement);
        expect(region.parentElement!.lastElementChild).toBe(region);
        expect(region.querySelector('[data-testid="link-s"]')).not.toBeNull();
        expect(chevron.className).toContain('rotate-180');
    });

    it('toggles on a press and emits no open; opening an unread row reads it once', async () => {
        const wrapper = mountList();
        await open(wrapper);
        const button = byTestid('notification-open-s')!;
        button.click();
        await flushPromises();
        expect(wrapper.emitted('read')).toEqual([['s']]);
        expect(wrapper.emitted('update:expanded')).toEqual([[['s']]]);
        button.click();
        await flushPromises();
        expect(byTestid('notification-details-s')).toBeNull();
        expect(wrapper.emitted('update:expanded')).toEqual([[['s']], [[]]]);
        expect(wrapper.emitted('read')).toEqual([['s']]);
        expect(wrapper.emitted('open')).toBeUndefined();
    });

    it('emits nothing more than the model when a read row opens', async () => {
        const wrapper = mountList();
        await open(wrapper);
        byTestid('notification-open-b')!.click();
        await flushPromises();
        expect(wrapper.emitted('read')).toBeUndefined();
        expect(wrapper.emitted('open')).toBeUndefined();
        expect(byTestid('notification-details-b')).not.toBeNull();
    });

    it('follows the model when the caller owns it', async () => {
        const expanded = ref<string[]>(['b']);
        const Parent = defineComponent({
            setup: () => () =>
                h(
                    NotificationList,
                    {
                        items,
                        filters: [],
                        activeFilter: 'all',
                        open: true,
                        expanded: expanded.value,
                        'onUpdate:expanded': (next: string[]) => {
                            expanded.value = next;
                        },
                    },
                    { row: rowSlot, details: detailsSlot },
                ),
        });
        const wrapper = mount(Parent, { attachTo: document.body });
        mounted.push(wrapper as never);
        await flushPromises();
        expect(byTestid('notification-details-b')).not.toBeNull();
        byTestid('notification-open-s')!.click();
        await flushPromises();
        expect(expanded.value).toEqual(['b', 's']);
        expect(byTestid('notification-details-s')).not.toBeNull();
        expanded.value = [];
        await flushPromises();
        expect(byTestid('notification-details-b')).toBeNull();
        expect(byTestid('notification-details-s')).toBeNull();
    });

    it('ignores an id that names no expandable row, and leaves a plain row as it is', async () => {
        const wrapper = mountList({ expanded: ['a', 'gone'] });
        await open(wrapper);
        const plain = byTestid('notification-open-a')!;
        expect(plain.hasAttribute('aria-expanded')).toBe(false);
        expect(plain.querySelector('[data-slot="notification-chevron"]')).toBeNull();
        expect(document.body.querySelector('[data-slot="notification-details"]')).toBeNull();
        plain.click();
        await flushPromises();
        expect(wrapper.emitted('open')).toEqual([['a']]);
        expect(wrapper.emitted('read')).toEqual([['a']]);
        expect(wrapper.emitted('update:expanded')).toBeUndefined();
    });

    it('drops the region of a row that leaves or stops being expandable', async () => {
        const list = ref<Entry[]>(items);
        const Parent = defineComponent({
            setup: () => () =>
                h(
                    NotificationList,
                    {
                        items: list.value,
                        filters: [],
                        activeFilter: 'all',
                        open: true,
                        expanded: ['s', 'b'],
                    },
                    { row: rowSlot, details: detailsSlot },
                ),
        });
        const wrapper = mount(Parent, { attachTo: document.body });
        mounted.push(wrapper as never);
        await flushPromises();
        expect(document.body.querySelectorAll('[data-slot="notification-details"]')).toHaveLength(
            2,
        );
        list.value = [items[0]!, { ...items[2]!, expandable: false }];
        await flushPromises();
        expect(document.body.querySelector('[data-slot="notification-details"]')).toBeNull();
        expect(byTestid('notification-open-b')!.hasAttribute('aria-expanded')).toBe(false);
    });

    it("takes the chevron's glyph from its slot", async () => {
        const wrapper = mountList({}, { chevron: () => h('i', { 'data-glyph': 'chevron' }) });
        await open(wrapper);
        const chevron = byTestid('notification-open-s')!.querySelector(
            '[data-slot="notification-chevron"]',
        )!;
        expect(chevron.querySelector('[data-glyph="chevron"]')).not.toBeNull();
    });

    it('works with the row actions beside it', async () => {
        const wrapper = mountList({ dismissible: true, expanded: ['s'] });
        await open(wrapper);
        const row = byTestid('notification-open-s')!.parentElement!;
        expect([...row.children].map((el) => el.getAttribute('data-testid'))).toEqual([
            'notification-open-s',
            'notification-read-item-s',
            'notification-dismiss-item-s',
            'notification-details-s',
        ]);
        expect(row.className).toContain('flex-wrap');
    });
});

describe('NotificationList, the section after the list', () => {
    const after = () => h('a', { href: '#all', 'data-testid': 'after-link' }, 'Harbour Road');

    it('is drawn in every state, last in the panel', async () => {
        for (const props of [
            { loading: true },
            { items: [] },
            { error: true },
            { unreadCount: 30 },
        ]) {
            const wrapper = mountList(props, { after });
            await open(wrapper);
            const section = panel().querySelector<HTMLElement>(
                '[data-slot="notification-list-after"]',
            )!;
            expect(section, JSON.stringify(props)).not.toBeNull();
            expect(panel().lastElementChild).toBe(section);
            expect(section.tagName).toBe('DIV');
            expect(section.className).toContain('border-t');
            expect(section.querySelector('[data-testid="after-link"]')).not.toBeNull();
            wrapper.unmount();
            mounted.splice(0);
            document.body.innerHTML = '';
        }
    });

    it('comes after the foot line', async () => {
        const wrapper = mountList({ unreadCount: 30 }, { after });
        await open(wrapper);
        const section = panel().querySelector('[data-slot="notification-list-after"]')!;
        expect(section.previousElementSibling).toBe(byTestid('notification-foot'));
    });

    it('is a section named by its heading with afterLabel', async () => {
        const wrapper = mountList({ afterLabel: 'Other workshops' }, { after });
        await open(wrapper);
        const section = panel().querySelector<HTMLElement>(
            '[data-slot="notification-list-after"]',
        )!;
        expect(section.tagName).toBe('SECTION');
        const heading = section.firstElementChild as HTMLElement;
        expect(heading.textContent).toBe('Other workshops');
        expect(section.getAttribute('aria-labelledby')).toBe(heading.id);
        expect(heading.id).not.toBe('');
        expect(heading.className).toContain('text-muted-foreground');
    });

    it('draws nothing for afterLabel alone', async () => {
        const wrapper = mountList({ afterLabel: 'Other workshops' });
        await open(wrapper);
        expect(panel().querySelector('[data-slot="notification-list-after"]')).toBeNull();
    });
});

describe("NotificationList, the head's own action", () => {
    const action = () => h('a', { href: '#settings', 'data-testid': 'head-link' }, 'Settings');

    it('draws it after the mark-all button', async () => {
        const wrapper = mountList({}, { 'head-action': action });
        await open(wrapper);
        const readAll = byTestid('notification-read-all')!;
        expect(readAll.nextElementSibling).toBe(byTestid('head-link'));
        // The head still holds the chips first and the actions last.
        expect(readAll.parentElement!.parentElement!.lastElementChild).toBe(readAll.parentElement);
    });

    it('takes the mark-all button away with hideReadAll', async () => {
        const wrapper = mountList({ hideReadAll: true }, { 'head-action': action });
        await open(wrapper);
        expect(byTestid('notification-read-all')).toBeNull();
        expect(byTestid('head-link')).not.toBeNull();
    });

    it('draws no mark-all and no action with hideReadAll alone', async () => {
        const wrapper = mountList({ hideReadAll: true });
        await open(wrapper);
        expect(byTestid('notification-read-all')).toBeNull();
        expect(panel().firstElementChild!.children).toHaveLength(1);
    });
});

describe('NotificationList, focus that left for the page', () => {
    it('is not moved when the row it left goes', async () => {
        const list = ref<Entry[]>(items);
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
                    { row: rowSlot },
                ),
        });
        const wrapper = mount(Parent, { attachTo: document.body });
        mounted.push(wrapper as never);
        await flushPromises();
        const button = byTestid('notification-open-a')!;
        button.focus();
        button.blur();
        expect(document.activeElement).toBe(document.body);
        list.value = items.filter((item) => item.id !== 'a');
        await flushPromises();
        expect(document.activeElement).toBe(document.body);
    });
});

describe('NotificationList, the marker on the bell', () => {
    const marker = () =>
        trigger().querySelector<HTMLElement>('[data-slot="notification-list-marker"]');

    it('draws the dot only for a text that is not empty', () => {
        mountList({ marker: 'new messages from the workshop' });
        const dot = marker()!;
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        expect(dot.className).toContain('bg-primary');
        expect(dot.className).toContain('left-0.75');
        // Physical, as the count's `-right-1` is, so the two stay diagonal in right-to-left.
        expect(dot.className).not.toContain('start-');
        expect(dot.className).toContain('bottom-0.75');
        expect(trigger().lastElementChild).toBe(dot);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountList({ marker: '' });
        expect(marker()).toBeNull();
    });

    it('joins the name after the count, with and without one', () => {
        mountList({ marker: 'new messages from the workshop' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Notifications (2 unread), new messages from the workshop',
        );
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const read = items.map((item) => ({ ...item, readAt: '2026-12-01T09:00:00Z' }));
        mountList({ items: read, marker: 'new messages from the workshop' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Notifications, new messages from the workshop',
        );
    });

    it('joins a given label too, with and without a count', () => {
        mountList({ label: 'Bench news', marker: 'new from the workshop' });
        expect(trigger().getAttribute('aria-label')).toBe('Bench news, new from the workshop');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountList({ label: 'Bench news', marker: 'new from the workshop', items: [] });
        expect(trigger().getAttribute('aria-label')).toBe('Bench news, new from the workshop');
    });

    it("draws today's bell without a marker", async () => {
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const today = await markupOf({});
        expect(await markupOf({ marker: '' })).toEqual(today);
        expect(await markupOf({ marker: '   ' })).toEqual(today);
    });
});

describe('NotificationList, focus after a retry', () => {
    function mountDriven(start: Record<string, unknown>) {
        const state = ref<Record<string, unknown>>(start);
        const Parent = defineComponent({
            setup: () => () =>
                h(
                    NotificationList,
                    {
                        items,
                        filters: [],
                        activeFilter: 'all',
                        open: true,
                        onRetry: () => {
                            state.value = { ...state.value, loading: true };
                        },
                        ...state.value,
                    },
                    { row: rowSlot },
                ),
        });
        const wrapper = mount(Parent, { attachTo: document.body });
        mounted.push(wrapper as never);
        return state;
    }

    it('moves to the panel when the focused retry button goes for loading', async () => {
        mountDriven({ error: true });
        await flushPromises();
        const retry = byTestid('notification-retry')!;
        retry.focus();
        retry.click();
        await flushPromises();
        expect(byTestid('notification-retry')).toBeNull();
        expect(document.activeElement).toBe(panel());
    });

    it('moves to the panel when the error clears under it', async () => {
        const state = mountDriven({ error: true });
        await flushPromises();
        byTestid('notification-retry')!.focus();
        state.value = { error: false };
        await flushPromises();
        expect(document.activeElement).toBe(panel());
    });

    it('leaves focus alone when it is elsewhere', async () => {
        const state = mountDriven({ error: true });
        await flushPromises();
        const readAll = byTestid('notification-read-all')!;
        readAll.focus();
        state.value = { error: true, loading: true };
        await flushPromises();
        expect(document.activeElement).toBe(readAll);
    });
});

describe('NotificationList, slots that render nothing', () => {
    it('draws no head group and no after block for them', async () => {
        const plain = mountList();
        await open(plain);
        const today = strip(panel().innerHTML);
        plain.unmount();
        mounted.splice(0);
        document.body.innerHTML = '';
        const wrapper = mountList({}, { 'head-action': () => [], after: () => null });
        await open(wrapper);
        expect(strip(panel().innerHTML)).toBe(today);
        expect(panel().querySelector('[data-slot="notification-list-after"]')).toBeNull();
        expect(byTestid('notification-read-all')!.parentElement).toBe(panel().firstElementChild);
    });
});

describe('NotificationList, a marker with spaces around it', () => {
    it('joins the name trimmed', () => {
        mountList({ marker: '  new from the workshop  ' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Notifications (2 unread), new from the workshop',
        );
    });
});
