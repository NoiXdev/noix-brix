import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import NotificationList from './NotificationList.vue';
import type { Notification, NotificationFilter } from './notifications';

// Vue's development build tracks reads of `useAttrs()`, which hides the very defect the rebind test
// below guards: the production build hands back the raw, untracked attrs object, so this suite does too.
vi.mock('vue', async (importOriginal) => {
    const actual = await importOriginal<typeof import('vue')>();
    return { ...actual, useAttrs: () => actual.getCurrentInstance()!.attrs };
});

interface Entry extends Notification {
    title: string;
}

const items: Entry[] = [
    { id: 'a', title: 'Frame ready', readAt: null },
    { id: 'b', title: 'Wheel delivered', readAt: '2026-11-30T09:00:00Z' },
    { id: 'c', title: 'Brake pads low', readAt: null },
];

const filters: NotificationFilter[] = [
    { key: 'all', label: 'All', count: 3 },
    { key: 'unread', label: 'Unread', count: 2 },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

// Attached to the document: the open panel is portalled to <body>.
function mountList(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(NotificationList, {
        props: { items, filters, activeFilter: 'all', ...props },
        slots: { row: ({ item }: { item: Entry }) => h('span', item.title), ...slots } as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const trigger = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-slot="notification-list-trigger"]');
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const byTestid = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const rows = () => [
    ...document.body.querySelectorAll<HTMLElement>('[data-slot="notification-row"]'),
];

async function open(wrapper: VueWrapper) {
    await trigger(wrapper).trigger('click');
    await flushPromises();
}

async function press(id: string) {
    byTestid(id)?.click();
    await flushPromises();
}

describe('NotificationList', () => {
    describe('the trigger', () => {
        it('is a button named for the list, with the unread count in its name', () => {
            const wrapper = mountList();

            expect(trigger(wrapper).element.tagName).toBe('BUTTON');
            expect(trigger(wrapper).attributes('aria-label')).toBe('Notifications (2 unread)');
        });

        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            const wrapper = mountList({
                'aria-expanded': 'true',
                'aria-controls': 'mine',
                'data-state': 'open',
            });
            // The shell owns these three names, whatever a consumer forwards onto the trigger.
            expect(trigger(wrapper).element.getAttribute('aria-expanded')).toBe('false');
            expect(trigger(wrapper).element.hasAttribute('aria-controls')).toBe(false);
            expect(trigger(wrapper).element.getAttribute('data-state')).toBe('closed');
            await open(wrapper);
            expect(trigger(wrapper).element.getAttribute('aria-expanded')).toBe('true');
            expect(trigger(wrapper).element.getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger(wrapper).element.getAttribute('data-state')).toBe('open');
        });

        // Reddened by dropping `$attrs` from the trigger, or by sending them to the panel
        // (`PopoverPanel` binds its own `$attrs` on the portalled content).
        it('puts a consumer class and attributes on the trigger, and none on the panel', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mount(NotificationList, {
                props: { items, filters, activeFilter: 'all' },
                slots: { row: ({ item }: { item: Entry }) => h('span', item.title) } as never,
                attrs: { id: 'bell', class: 'ml-2', 'data-testid': 'bell', title: 'Inbox' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open(wrapper);

            const button = trigger(wrapper).element;
            expect(button.id).toBe('bell');
            expect(button.classList.contains('ml-2')).toBe(true);
            expect(button.classList.contains('rounded-full')).toBe(true);
            expect(button.getAttribute('title')).toBe('Inbox');
            expect(button.getAttribute('aria-label')).toBe('Notifications (2 unread)');
            expect(panel()?.classList.contains('ml-2')).toBe(false);
            expect(panel()?.id).not.toBe('bell');
            expect(panel()?.hasAttribute('data-testid')).toBe(false);
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
        });

        // Reddened by turning the trigger's attribute filter back into a `computed`: `useAttrs()` is not
        // reactive, so it caches what the component saw at mount and a rebind never reaches the button.
        it('follows a consumer attribute that is rebound after mount', async () => {
            const state = ref({ id: 'bell-a', 'data-ref': 'one' });
            const Parent = defineComponent({
                setup: () => () =>
                    h(NotificationList, {
                        items,
                        filters,
                        activeFilter: 'all',
                        class: 'ml-2',
                        ...state.value,
                    }),
            });
            const wrapper = mount(Parent, { attachTo: document.body });
            mounted.push(wrapper as never);
            expect(trigger(wrapper as never).element.id).toBe('bell-a');

            state.value = { id: 'bell-b', 'data-ref': 'two' };
            await flushPromises();

            const button = trigger(wrapper as never).element;
            expect(button.id).toBe('bell-b');
            expect(button.getAttribute('data-ref')).toBe('two');
            expect(button.classList.contains('ml-2')).toBe(true);
        });

        it('draws no panel until it is opened', async () => {
            const wrapper = mountList();
            expect(panel()).toBeNull();

            await open(wrapper);
            expect(panel()).not.toBeNull();
        });

        it('counts the unread items and nothing else', () => {
            const wrapper = mountList();
            expect(wrapper.get('[data-slot="badge"]').text()).toBe('2');
        });

        it('draws no count when nothing is unread', () => {
            const wrapper = mountList({ items: [items[1]] });
            expect(wrapper.find('[data-slot="badge"]').exists()).toBe(false);
            expect(trigger(wrapper).attributes('aria-label')).toBe('Notifications');
        });

        const many = (unread: number): Entry[] =>
            Array.from({ length: unread }, (_, index) => ({
                id: `n${index}`,
                title: `Item ${index}`,
                readAt: null,
            }));

        it('reads in full when no cap is given', () => {
            const wrapper = mountList({ items: many(120) });
            expect(wrapper.get('[data-slot="badge"]').text()).toBe('120');
        });

        it('caps above the cap and reads plainly at it', () => {
            const above = mountList({ items: many(10), cap: 9 });
            expect(above.get('[data-slot="badge"]').text()).toBe('9+');

            const at = mountList({ items: many(9), cap: 9 });
            expect(at.get('[data-slot="badge"]').text()).toBe('9');
        });

        it('draws its own bell, and lets a consumer replace it through the bell slot', () => {
            const plain = mountList();
            expect(trigger(plain).find('svg').exists()).toBe(true);

            const own = mountList({}, { bell: () => h('b', { 'data-testid': 'mine' }, 'x') });
            expect(trigger(own).find('[data-testid="mine"]').exists()).toBe(true);
            expect(trigger(own).find('svg').exists()).toBe(false);
        });

        it('reports the open state it is driven by', async () => {
            const wrapper = mountList();
            await open(wrapper);
            expect(wrapper.emitted('update:open')?.[0]).toEqual([true]);
        });
    });

    describe('the rows', () => {
        it('draws one row per item, in the order given, and the row slot draws the content', async () => {
            const wrapper = mountList(
                {},
                { row: ({ item }: { item: Entry }) => h('span', item.title) },
            );
            await open(wrapper);

            expect(rows().map((row) => row.textContent)).toEqual([
                expect.stringContaining('Frame ready'),
                expect.stringContaining('Wheel delivered'),
                expect.stringContaining('Brake pads low'),
            ]);
        });

        it('marks an unread row as unread and a read one as read', async () => {
            const wrapper = mountList();
            await open(wrapper);

            expect(rows().map((row) => row.getAttribute('data-unread'))).toEqual([
                'true',
                'false',
                'true',
            ]);
        });

        it('reports both the open and the read, in that order, for one gesture on an unread row', async () => {
            const log: string[] = [];
            const wrapper = mountList({
                onOpen: (id: string) => log.push(`open:${id}`),
                onRead: (id: string) => log.push(`read:${id}`),
            });
            await open(wrapper);

            await press('notification-open-a');

            expect(log).toEqual(['open:a', 'read:a']);
        });

        it('reports only the open for a row that is already read', async () => {
            const log: string[] = [];
            const wrapper = mountList({
                onOpen: (id: string) => log.push(`open:${id}`),
                onRead: (id: string) => log.push(`read:${id}`),
            });
            await open(wrapper);

            await press('notification-open-b');

            expect(log).toEqual(['open:b']);
        });

        it('marks one read without opening it, and only on an unread row', async () => {
            const log: string[] = [];
            const wrapper = mountList({
                onOpen: (id: string) => log.push(`open:${id}`),
                onRead: (id: string) => log.push(`read:${id}`),
            });
            await open(wrapper);

            expect(byTestid('notification-read-item-b')).toBeNull();
            await press('notification-read-item-c');

            expect(log).toEqual(['read:c']);
        });
    });

    describe('read-all', () => {
        it('is reachable and reports once', async () => {
            const wrapper = mountList();
            await open(wrapper);

            await press('notification-read-all');

            expect(wrapper.emitted('read-all')).toHaveLength(1);
        });

        it('is not gated on the unread items it was handed', async () => {
            const wrapper = mountList({ items: [items[1]] });
            await open(wrapper);

            expect(byTestid('notification-read-all')?.hasAttribute('disabled')).toBe(false);
            await press('notification-read-all');
            expect(wrapper.emitted('read-all')).toHaveLength(1);
        });
    });

    describe('the filters', () => {
        it('carries a pressed state, with exactly the active chip pressed', async () => {
            const wrapper = mountList({ activeFilter: 'unread' });
            await open(wrapper);

            const chips = [
                ...document.body.querySelectorAll<HTMLElement>('[data-slot="notification-chip"]'),
            ];
            expect(chips.map((chip) => chip.getAttribute('aria-pressed'))).toEqual([
                'false',
                'true',
            ]);
        });

        // Reddened by taking `focus-visible:ring-primary-foreground` off the active branch: the
        // chip's inset ring is then `--ring` over `--primary`, the same colour in five of six pairs.
        // The class lists are compared exactly on the ring colour, so `ring-ring/50` cannot pass.
        it('draws the focus ring of the pressed chip in its own ink, and the others in --ring', async () => {
            const wrapper = mountList({ activeFilter: 'unread' });
            await open(wrapper);

            const ringColours = (id: string) =>
                [...(byTestid(id)?.classList ?? [])].filter(
                    (name) =>
                        name.startsWith('focus-visible:ring-') && !/ring-(2|inset)$/.test(name),
                );
            expect(ringColours('notification-filter-unread')).toEqual([
                'focus-visible:ring-primary-foreground',
            ]);
            expect(ringColours('notification-filter-all')).toEqual(['focus-visible:ring-ring']);
        });

        it('draws the count on the chip that has one', async () => {
            const wrapper = mountList({ activeFilter: 'unread' });
            await open(wrapper);

            expect(byTestid('notification-filter-unread')?.textContent).toContain('Unread');
            expect(byTestid('notification-filter-unread')?.textContent).toContain('2');
        });

        it('reports the chip chosen and does not filter the items itself', async () => {
            const wrapper = mountList({ activeFilter: 'unread' });
            await open(wrapper);

            // The active filter is `unread` and a read item is still given: the family draws
            // all three, because what a filter means is the consumer's.
            expect(rows()).toHaveLength(3);

            await press('notification-filter-all');
            expect(wrapper.emitted('filter')).toEqual([['all']]);
            expect(rows()).toHaveLength(3);
        });
    });

    describe('the empty and loading states', () => {
        const status = () => byTestid('notification-status');

        it('says so when there is nothing to show', async () => {
            const wrapper = mountList({ items: [] });
            await open(wrapper);

            expect(status()?.getAttribute('data-state')).toBe('empty');
            expect(status()?.textContent).toContain('No notifications');
        });

        it('says it is loading, instead of claiming emptiness', async () => {
            const wrapper = mountList({ items: [], loading: true });
            await open(wrapper);

            expect(status()?.getAttribute('data-state')).toBe('loading');
            expect(status()?.textContent).toContain('Loading notifications');
        });

        it('keeps the rows it has while it loads more', async () => {
            const wrapper = mountList({ loading: true });
            await open(wrapper);

            expect(status()?.getAttribute('data-state')).toBe('loading');
            expect(rows()).toHaveLength(3);
        });

        // A live region is announced when its text CHANGES; one inserted already holding its
        // text is announced unreliably. So the same element must stay mounted across the change.
        it('keeps one status element mounted and changes its text when loading ends', async () => {
            const wrapper = mountList({ items: [], loading: true });
            await open(wrapper);
            const before = status();
            expect(before?.getAttribute('role')).toBe('status');
            const loadingText = before?.textContent;

            await wrapper.setProps({ loading: false });
            await flushPromises();

            expect(status()).toBe(before);
            expect(before?.textContent).not.toBe(loadingText);
            expect(before?.textContent).toContain('No notifications');
            expect(document.body.querySelectorAll('[role="status"]')).toHaveLength(1);

            await wrapper.setProps({ items });
            await flushPromises();
            expect(status()).toBe(before);
            expect(before?.textContent).toContain('3');
            expect(before?.getAttribute('data-state')).toBe('ready');
        });
    });

    describe('copy and names', () => {
        const german = (slots: Record<string, unknown> = {}) =>
            mount(
                defineComponent({
                    setup() {
                        provideUiLabels({
                            notificationsNameUnread: 'Benachrichtigungen ({count} ungelesen)',
                            notificationsName: 'Benachrichtigungen',
                            notificationsReadAll: 'Alle als gelesen markieren',
                            notificationsReadOne: 'Als gelesen markieren',
                        });
                        return () =>
                            h(
                                NotificationList,
                                { items, filters, activeFilter: 'all' },
                                {
                                    row: ({ item }: { item: Entry }) => h('span', item.title),
                                    ...slots,
                                },
                            );
                    },
                }),
                { attachTo: document.body },
            );

        it('takes the trigger name from the registry with no English left in it', () => {
            const wrapper = german();
            mounted.push(wrapper as unknown as VueWrapper);
            const name = wrapper
                .get('[data-slot="notification-list-trigger"]')
                .attributes('aria-label');

            expect(name).toBe('Benachrichtigungen (2 ungelesen)');
            expect(name).not.toMatch(/notifications|unread/i);
        });

        it('takes the panel buttons from the registry too', async () => {
            const wrapper = german();
            mounted.push(wrapper as unknown as VueWrapper);
            await wrapper.get('[data-slot="notification-list-trigger"]').trigger('click');
            await flushPromises();

            expect(byTestid('notification-read-all')?.textContent).toContain('Alle als gelesen');
            expect(byTestid('notification-read-item-a')?.getAttribute('aria-label')).toBe(
                'Als gelesen markieren',
            );
        });

        it('lets a prop override the registry for one instance, and the name whole', async () => {
            const wrapper = mountList({ label: 'Inbox', readAllLabel: 'Clear' });
            expect(trigger(wrapper).attributes('aria-label')).toBe('Inbox');
            await open(wrapper);
            expect(byTestid('notification-read-all')?.textContent).toContain('Clear');
        });

        it('gives a row whose id is all its own test id, apart from the mark-all button', async () => {
            const wrapper = mountList({
                items: [{ id: 'all', readAt: null }, ...items.slice(0, 1)],
            });
            await open(wrapper);
            const marks = document.body.querySelectorAll(
                '[data-testid^="notification-read-item-"]',
            );
            const testids = [...marks].map((el) => el.getAttribute('data-testid'));
            expect(new Set(testids).size).toBe(testids.length);
            expect(byTestid('notification-read-item-all')).not.toBeNull();
            expect(byTestid('notification-read-all')).not.toBe(
                byTestid('notification-read-item-all'),
            );
        });

        it('describes a button by its own row when ids differ only by whitespace', async () => {
            const wrapper = mountList({
                items: [
                    { id: '1', readAt: null },
                    { id: '1 ', readAt: null },
                ],
            });
            await open(wrapper);
            const buttons = ['1', '1 '].map((id) => byTestid(`notification-read-item-${id}`)!);
            const opens = ['1', '1 '].map((id) => byTestid(`notification-open-${id}`)!);
            buttons.forEach((button, index) => {
                const described = button.getAttribute('aria-describedby') ?? '';
                expect(described).not.toMatch(/\s/);
                expect(document.getElementById(described)).toBe(opens[index]);
            });
        });

        it('points each mark-read button at its own row, so two are distinguishable', async () => {
            const wrapper = mountList();
            await open(wrapper);

            const targets = ['a', 'c'].map((id) => {
                const described = byTestid(`notification-read-item-${id}`)?.getAttribute(
                    'aria-describedby',
                );
                const target = document.getElementById(described ?? '');
                expect(target, id).toBe(byTestid(`notification-open-${id}`));
                return described;
            });
            expect(targets[0]).not.toBe(targets[1]);
        });

        it('lets a consumer replace the read-one glyph through the check slot', async () => {
            const wrapper = mountList({}, { check: () => h('b', { 'data-testid': 'mine' }, 'v') });
            await open(wrapper);

            const button = byTestid('notification-read-item-a');
            expect(button?.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(button?.querySelector('svg')).toBeNull();
            // The slot is the glyph of every unread row, and the read row has no button at all.
            expect(
                byTestid('notification-read-item-c')?.querySelector('[data-testid="mine"]'),
            ).not.toBeNull();
        });

        it('draws the check by default', async () => {
            const wrapper = mountList();
            await open(wrapper);
            expect(byTestid('notification-read-item-a')?.querySelector('svg')).not.toBeNull();
        });

        it('draws nothing for a row without the row slot, and warns', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mount(NotificationList, {
                props: { items, filters, activeFilter: 'all' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open(wrapper);

            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('row');
            expect(byTestid('notification-open-a')?.textContent?.trim()).toBe('');
            warn.mockRestore();
        });
    });

    it('draws no grouping: the rows are one flat list', async () => {
        const wrapper = mountList();
        await open(wrapper);

        expect(
            document.body.querySelectorAll('[role="group"], [data-slot="notification-group"]'),
        ).toHaveLength(0);
        expect(document.body.querySelectorAll('ul')).toHaveLength(1);
    });
});

describe('the count from the application', () => {
    const eight: Entry[] = Array.from({ length: 8 }, (_, index) => ({
        id: `n${index}`,
        title: `Job #${1042 + index}`,
        readAt: index < 3 ? null : '2026-11-30T09:00:00Z',
    }));

    it('keeps the derived count without unreadCount', () => {
        const wrapper = mountList({ items: eight });
        expect(wrapper.get('[data-slot="badge"]').text()).toBe('3');
        expect(trigger(wrapper).attributes('aria-label')).toBe('Notifications (3 unread)');
    });

    it('shows the server’s count', () => {
        const wrapper = mountList({ items: eight, unreadCount: 30 });
        expect(wrapper.get('[data-slot="badge"]').text()).toBe('30');
        expect(trigger(wrapper).attributes('aria-label')).toBe('Notifications (30 unread)');
    });

    it('caps the server’s count', () => {
        const wrapper = mountList({ items: eight, unreadCount: 30, cap: 9 });
        expect(wrapper.get('[data-slot="badge"]').text()).toBe('9+');
    });

    it('offers mark-all from the server’s count', async () => {
        const wrapper = mountList({ items: [items[1]], unreadCount: 4 });
        expect(wrapper.get('[data-slot="badge"]').text()).toBe('4');
        await open(wrapper);
        expect(byTestid('notification-read-all')).not.toBeNull();
    });

    it('hides the count at zero', () => {
        const wrapper = mountList({ unreadCount: 0 });
        expect(wrapper.find('[data-slot="badge"]').exists()).toBe(false);
        expect(trigger(wrapper).attributes('aria-label')).toBe('Notifications');
    });

    it('reads a negative or fractional count safely', () => {
        const negative = mountList({ unreadCount: -2 });
        expect(negative.find('[data-slot="badge"]').exists()).toBe(false);
        const fractional = mountList({ unreadCount: 3.7 });
        expect(fractional.get('[data-slot="badge"]').text()).toBe('3');
    });

    it('warns about NaN', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const wrapper = mountList({ unreadCount: Number.NaN });
        expect(wrapper.find('[data-slot="badge"]').exists()).toBe(false);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('unreadCount');
        warn.mockRestore();
    });

    // Fails if: an infinite count prints "Infinity" in the badge and the name, or reads otherwise
    // than NaN does.
    it('reads an infinite count as NaN is read', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        for (const given of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
            const wrapper = mountList({ items: eight, unreadCount: given });
            expect(wrapper.find('[data-slot="badge"]').exists()).toBe(false);
            expect(trigger(wrapper).attributes('aria-label')).toBe('Notifications');
        }
        expect(warn).toHaveBeenCalledTimes(2);
        warn.mockRestore();
    });

    // Fails if: a server field handed on as `null` hides the derived count instead of being absent.
    it('reads null as no count given', () => {
        const wrapper = mountList({ items: eight, unreadCount: null });
        expect(wrapper.get('[data-slot="badge"]').text()).toBe('3');
    });
});

describe('NotificationList link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof NotificationList>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
