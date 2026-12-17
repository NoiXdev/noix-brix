import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { stateToneClasses, stateToneDotClasses } from '../badge';
import Timeline from './Timeline.vue';
import TimelineRow from './TimelineRow.vue';
import type { TimelineItem } from './timelineItem';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const NOW = Date.parse('2026-12-09T15:00:00Z');
const ZONE = 'Europe/Berlin';

const items: TimelineItem[] = [
    { id: 1, at: '2026-12-09T14:12:00Z', actor: 'Mara Linden', text: 'commented on Job #1042' },
    {
        id: 2,
        at: '2026-12-09T10:40:00Z',
        actor: 'Jonas',
        text: 'changed the status',
        tone: 'info',
        transition: {
            from: { label: 'Waiting for parts', tone: 'warning' },
            to: { label: 'Ready', tone: 'success' },
        },
    },
    { id: 3, at: '2026-12-08T16:02:00Z', actor: 'Workshop', text: 'moved the pick-up' },
];

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(Timeline, {
        props: { items, now: NOW, timeZone: ZONE, locale: 'en-GB', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const all = (wrapper: VueWrapper, slot: string) => wrapper.findAll(`[data-slot="${slot}"]`);

describe('Timeline', () => {
    it('draws one list per day under a heading', () => {
        const wrapper = draw();
        const headings = all(wrapper, 'timeline-day');
        expect(headings.map((el) => el.text())).toEqual(['Today', 'Yesterday']);
        expect(headings.map((el) => el.element.tagName)).toEqual(['H3', 'H3']);
        const lists = all(wrapper, 'timeline-list');
        expect(lists).toHaveLength(2);
        expect(lists[0]!.element.tagName).toBe('OL');
        expect(lists[0]!.attributes('aria-labelledby')).toBe(headings[0]!.attributes('id'));
        expect(lists[1]!.attributes('aria-labelledby')).toBe(headings[1]!.attributes('id'));
        expect(lists[0]!.findAll('li')).toHaveLength(2);
    });

    it("keeps the caller's order", () => {
        const at = '2026-12-09T08:00:00Z';
        const wrapper = draw({
            items: [
                { id: 'c', at, text: 'third' },
                { id: 'a', at: '2026-12-08T08:00:00Z', text: 'first' },
                { id: 'b', at, text: 'second' },
            ],
        });
        expect(all(wrapper, 'timeline-action').map((el) => el.text())).toEqual([
            'third',
            'first',
            'second',
        ]);
        expect(all(wrapper, 'timeline-day').map((el) => el.text())).toEqual([
            'Today',
            'Yesterday',
            'Today',
        ]);
    });

    it('draws the tone on the marker', () => {
        const wrapper = draw({ items: [{ id: 1, at: NOW, text: 'finished', tone: 'success' }] });
        const marker = wrapper.get('[data-slot="timeline-marker"]');
        for (const name of stateToneClasses.success.split(' '))
            expect(marker.classes()).toContain(name);
        expect(marker.attributes('aria-hidden')).toBe('true');
        expect(wrapper.get('[data-slot="timeline-entry"]').attributes('data-tone')).toBe('success');
    });

    it('defaults to the neutral tone', () => {
        const wrapper = draw({ items: [{ id: 1, at: NOW, text: 'noted' }] });
        expect(wrapper.get('[data-slot="timeline-entry"]').attributes('data-tone')).toBe('neutral');
        expect(wrapper.get('[data-slot="timeline-marker"]').classes()).toContain('bg-muted');
    });

    it('takes a consumer tone', () => {
        const wrapper = draw({
            items: [
                {
                    id: 1,
                    at: NOW,
                    text: 'serviced',
                    tone: { wash: '--service', ink: '--service-on-wash' },
                },
            ],
        });
        const marker = wrapper.get('[data-slot="timeline-marker"]');
        expect(wrapper.get('[data-slot="timeline-entry"]').attributes('data-tone')).toBe('custom');
        expect(marker.attributes('style')).toContain('--brix-tone-wash: var(--service)');
        expect(marker.attributes('style')).toContain('--brix-tone-ink: var(--service-on-wash)');
    });

    it('draws an avatar instead of a glyph', () => {
        const wrapper = draw(
            { items: [{ id: 1, at: NOW, actor: 'Mara Linden', avatar: { initials: 'ML' } }] },
            { icon: () => h('svg', { 'data-testid': 'glyph' }) },
        );
        const marker = wrapper.get('[data-slot="timeline-marker"]');
        const avatar = marker.get('[data-slot="record-avatar"]');
        expect(avatar.text()).toBe('ML');
        expect(avatar.classes()).toContain('rounded-full');
        expect(avatar.classes()).toContain('size-7');
        expect(marker.find('[data-testid="glyph"]').exists()).toBe(false);
    });

    it('draws the glyph of the icon slot', () => {
        const wrapper = draw(
            { items: [{ id: 1, at: NOW, text: 'received', tone: 'success' }] },
            { icon: ({ item }: { item: TimelineItem }) => h('svg', { 'data-id': item.id }) },
        );
        expect(wrapper.get('[data-slot="timeline-marker"] svg').attributes('data-id')).toBe('1');
    });

    it("draws the tone's dot without a glyph", () => {
        const wrapper = draw({ items: [{ id: 1, at: NOW, text: 'refused', tone: 'danger' }] });
        const dot = wrapper.get('[data-slot="timeline-marker"] > span');
        expect(dot.classes()).toContain('size-1.5');
        expect(dot.classes()).toContain(stateToneDotClasses.danger);
    });

    it('reads a state change as from to', () => {
        const wrapper = draw({ items: [items[1]!] });
        const change = wrapper.get('[data-slot="timeline-transition"]');
        expect(change.text().replace(/\s+/g, ' ').trim()).toBe('Waiting for parts to Ready');
        const badges = change.findAll('[data-slot="badge"]');
        expect(badges.map((el) => el.attributes('data-tone'))).toEqual(['warning', 'success']);
        expect(change.get('svg').attributes('aria-hidden')).toBe('true');
        expect(change.get('.sr-only').text()).toBe('to');
    });

    it('draws the time with relative time and its tooltip', () => {
        const wrapper = draw({ items: [items[0]!] });
        const time = wrapper.get('[data-slot="timeline-time"] time');
        expect(time.attributes('datetime')).toBe('2026-12-09T14:12:00.000Z');
        expect(time.attributes('tabindex')).toBe('0');
        expect(time.text()).toBe('48 min ago');
    });

    it('turns the time into the clock time after an hour inside a day', () => {
        const wrapper = draw({ items: [items[1]!] });
        expect(wrapper.get('[data-slot="timeline-time"] time').text()).toBe('11:40');
    });

    it('draws the body and the action slots', () => {
        const wrapper = draw(
            { items: [{ id: 1, at: NOW, actor: 'Mara Linden', body: 'plain body' }] },
            {
                action: () => ['commented on ', h('a', { href: '#job' }, 'Job #1042')],
                body: ({ item }: { item: TimelineItem }) => h('p', `Body of ${item.actor}`),
            },
        );
        const action = wrapper.get('[data-slot="timeline-action"]');
        expect(action.get('a').text()).toBe('Job #1042');
        expect(action.classes()).toContain('[&_a]:text-primary-on-wash');
        expect(wrapper.get('[data-slot="timeline-body"]').text()).toBe('Body of Mara Linden');
    });

    it('draws a plain body on the 40% wash', () => {
        const wrapper = draw({ items: [{ id: 1, at: NOW, text: 'noted', body: 'The freehub.' }] });
        const body = wrapper.get('[data-slot="timeline-body"]');
        expect(body.text()).toBe('The freehub.');
        expect(body.classes()).toContain('bg-muted/40');
    });

    it('is compact on request', () => {
        const wrapper = draw({
            density: 'compact',
            label: 'Activity on Job #1042',
            items: [{ ...items[1]!, body: 'not drawn' }, items[2]!],
        });
        expect(all(wrapper, 'timeline-day')).toHaveLength(0);
        const lists = all(wrapper, 'timeline-list');
        expect(lists).toHaveLength(1);
        expect(lists[0]!.attributes('aria-label')).toBe('Activity on Job #1042');
        expect(all(wrapper, 'timeline-body')).toHaveLength(0);
        const dot = wrapper.get('[data-slot="timeline-marker"] > span');
        expect(dot.classes()).toContain('size-2');
        expect(dot.classes()).toContain(stateToneDotClasses.info);
        const change = wrapper.get('[data-slot="timeline-transition"]');
        expect(change.find('[data-slot="badge"]').exists()).toBe(false);
        expect(change.text()).toContain('→');
        expect(change.get('.sr-only').text()).toBe('to');
    });

    it('draws one named list with the day headings turned off', () => {
        const wrapper = draw({ groupByDay: false, label: 'Activity' });
        expect(all(wrapper, 'timeline-day')).toHaveLength(0);
        expect(all(wrapper, 'timeline-list')).toHaveLength(1);
        expect(wrapper.get('ol').attributes('aria-label')).toBe('Activity');
        expect(all(wrapper, 'timeline-item')).toHaveLength(3);
    });

    it('asks for more and keeps focus', async () => {
        const Host = defineComponent({
            setup() {
                const list = ref<TimelineItem[]>(items.slice(0, 1));
                return () =>
                    h(Timeline, {
                        items: list.value,
                        now: NOW,
                        timeZone: ZONE,
                        hasMore: true,
                        onLoadMore: () => {
                            list.value = [...list.value, ...items.slice(1)];
                        },
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const button = wrapper.get('[data-slot="timeline-more"] button');
        expect(button.text()).toBe('Load older activity');
        (button.element as HTMLElement).focus();
        await button.trigger('click');
        await flushPromises();
        expect(wrapper.findComponent(Timeline).emitted('load-more')).toHaveLength(1);
        expect(document.activeElement).toBe(button.element);
        expect(wrapper.get('[data-slot="timeline-status"]').text()).toBe('More entries: 2');
        expect(wrapper.get('[data-slot="timeline-status"]').attributes('role')).toBe('status');
    });

    it('marks a page in flight', () => {
        const wrapper = draw({ hasMore: true, loadingMore: true });
        const button = wrapper.get('[data-slot="timeline-more"] button');
        expect(button.attributes('disabled')).toBeDefined();
        expect(button.attributes('aria-busy')).toBe('true');
        expect(all(wrapper, 'timeline-item')).toHaveLength(3);
    });

    it('takes its own words for the button', () => {
        const wrapper = draw({ hasMore: true, loadMoreLabel: 'Older jobs' });
        expect(wrapper.get('[data-slot="timeline-more"] button').text()).toBe('Older jobs');
    });

    it('moves focus when the last page arrives', async () => {
        const Host = defineComponent({
            setup() {
                const list = ref<TimelineItem[]>(items.slice(0, 1));
                const more = ref(true);
                return () =>
                    h(Timeline, {
                        items: list.value,
                        now: NOW,
                        timeZone: ZONE,
                        hasMore: more.value,
                        onLoadMore: () => {
                            list.value = [...list.value, ...items.slice(1)];
                            more.value = false;
                        },
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const button = wrapper.get('[data-slot="timeline-more"] button');
        (button.element as HTMLElement).focus();
        await button.trigger('click');
        await flushPromises();
        expect(wrapper.find('[data-slot="timeline-more"]').exists()).toBe(false);
        const second = wrapper.findAll('[data-slot="timeline-item"]')[1]!;
        expect(document.activeElement).toBe(second.get('time').element);
    });

    /** A host that pages by hand: a press only marks the load, `arrive` delivers it. */
    function pager(start: TimelineItem[], extra: Record<string, unknown> = {}) {
        const list = ref<TimelineItem[]>(start);
        const busy = ref(false);
        const Host = defineComponent({
            setup() {
                return () =>
                    h(Timeline, {
                        items: list.value,
                        now: NOW,
                        timeZone: ZONE,
                        locale: 'en-GB',
                        hasMore: true,
                        loadingMore: busy.value,
                        onLoadMore: () => {
                            busy.value = true;
                        },
                        ...extra,
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const arrive = async (more: TimelineItem[]) => {
            list.value = [...list.value, ...more];
            busy.value = false;
            await flushPromises();
        };
        return { wrapper, list, busy, arrive };
    }
    const page = (from: number, count: number): TimelineItem[] =>
        Array.from({ length: count }, (_, i) => ({
            id: `p${from + i}`,
            at: new Date(NOW - (from + i + 1) * 60_000).toISOString(),
            text: `entry ${from + i}`,
        }));

    it('announces every load, also a second one of the same size', async () => {
        const { wrapper, arrive } = pager(page(0, 3));
        const status = () => wrapper.get('[data-slot="timeline-status"]').text();
        const press = async () => {
            await wrapper.get('[data-slot="timeline-more"] button').trigger('click');
            await flushPromises();
        };
        const seen: string[] = [];
        const observer = new MutationObserver(() => seen.push(status()));
        observer.observe(wrapper.get('[data-slot="timeline-status"]').element, {
            childList: true,
            characterData: true,
            subtree: true,
        });
        await press();
        await arrive(page(3, 3));
        expect(status()).toBe('More entries: 3');
        await press();
        expect(status()).toBe('');
        await arrive(page(6, 3));
        expect(status()).toBe('More entries: 3');
        await flushPromises();
        observer.disconnect();
        expect(seen.filter((text) => text === 'More entries: 3')).toHaveLength(2);
    });

    it('draws a button that does not submit the form it is in', async () => {
        const submitted = vi.fn((event: Event) => event.preventDefault());
        const Host = defineComponent({
            setup: () => () =>
                h('form', { onSubmit: submitted }, [
                    h(Timeline, { items, now: NOW, timeZone: ZONE, hasMore: true }),
                ]),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const button = wrapper.get('[data-slot="timeline-more"] button');
        expect(button.attributes('type')).toBe('button');
        await button.trigger('click');
        expect(submitted).not.toHaveBeenCalled();
    });

    it('disarms a press whose load brought nothing', async () => {
        const { wrapper, list, busy } = pager(page(0, 3));
        await wrapper.get('[data-slot="timeline-more"] button').trigger('click');
        await flushPromises();
        busy.value = false;
        await flushPromises();
        list.value = [{ id: 'live', at: new Date(NOW).toISOString(), text: 'live' }, ...list.value];
        await flushPromises();
        expect(wrapper.get('[data-slot="timeline-status"]').text()).toBe('');
    });

    it('leaves the focus where the reader moved it during a load', async () => {
        const { wrapper, arrive } = pager(page(0, 3));
        const elsewhere = document.createElement('input');
        document.body.append(elsewhere);
        const button = wrapper.get('[data-slot="timeline-more"] button');
        (button.element as HTMLElement).focus();
        await button.trigger('click');
        await flushPromises();
        elsewhere.focus();
        await arrive(page(3, 3));
        expect(document.activeElement).toBe(elsewhere);
    });

    it('draws no heading for an entry whose time is not an instant', () => {
        const wrapper = draw({
            label: 'Activity',
            items: [{ id: 'x', at: 'nonsense', text: 'broken' }, ...items],
        });
        const headings = all(wrapper, 'timeline-day');
        expect(headings.map((el) => el.text())).toEqual(['Today', 'Yesterday']);
        const first = all(wrapper, 'timeline-list')[0]!;
        expect(first.attributes('aria-labelledby')).toBeUndefined();
        expect(first.attributes('aria-label')).toBe('Activity');
    });

    it("takes the document's lang for the headings when no locale is given", async () => {
        expect(new Intl.DateTimeFormat().resolvedOptions().locale).not.toMatch(/^de/);
        document.documentElement.lang = 'de-DE';
        try {
            const wrapper = draw({
                locale: undefined,
                items: [{ id: 1, at: '2026-12-05T10:00:00Z', text: 'older' }],
            });
            // Read once the timeline has mounted, in the update after it.
            await nextTick();
            expect(wrapper.get('[data-slot="timeline-day"]').text()).toBe('Samstag, 5. Dezember');
        } finally {
            document.documentElement.lang = '';
        }
    });

    it('draws one entry through its private row, with the slots its key names', () => {
        const forward = {
            icon: () => null,
            action: ({ item }: { item: TimelineItem }) => `did ${item.text}`,
            body: () => 'never drawn',
            actions: () => null,
            toggle: () => {},
        };
        const wrapper = mount(TimelineRow, {
            props: {
                item: items[0]!,
                density: 'comfortable',
                grouped: false,
                open: false,
                slotKey: 'a',
                forward,
            },
        });
        mounted.push(wrapper);
        expect(wrapper.get('[data-slot="timeline-action"]').text()).toBe(
            'did commented on Job #1042',
        );
        expect(wrapper.find('[data-slot="timeline-body"]').exists()).toBe(false);
    });

    describe('re-rendering', () => {
        /** Counts the mounts and the updates of every entry under the timeline. */
        function counted() {
            const count = { mounted: 0, updated: 0 };
            const mixin = {
                mounted(this: { $options: { __name?: string } }) {
                    if (this.$options.__name === 'TimelineEntry') count.mounted += 1;
                },
                updated(this: { $options: { __name?: string } }) {
                    if (this.$options.__name === 'TimelineEntry') count.updated += 1;
                },
            };
            return { count, mixin };
        }

        function host(withSlots: boolean) {
            const { count, mixin } = counted();
            const list = ref<TimelineItem[]>(page(0, 500));
            const busy = ref(false);
            const Host = defineComponent({
                setup: () => () =>
                    h(
                        Timeline,
                        {
                            items: list.value,
                            now: NOW,
                            timeZone: ZONE,
                            locale: 'en-GB',
                            hasMore: true,
                            loadingMore: busy.value,
                        },
                        withSlots
                            ? { action: ({ item }: { item: TimelineItem }) => item.text }
                            : undefined,
                    ),
            });
            const wrapper = mount(Host, { global: { mixins: [mixin] } });
            mounted.push(wrapper);
            return { count, list, busy };
        }

        for (const withSlots of [false, true]) {
            it(`re-renders no existing entry on a busy flip or a page (${withSlots ? 'with' : 'without'} slots)`, async () => {
                const { count, list, busy } = host(withSlots);
                expect(count.mounted).toBe(500);
                busy.value = true;
                await nextTick();
                busy.value = false;
                await nextTick();
                expect(count.updated).toBe(0);
                list.value = [...list.value, ...page(500, 50)];
                await nextTick();
                expect(count.mounted).toBe(550);
                expect(count.updated).toBe(0);
            }, 60_000);
        }
    });

    it('draws skeletons while loading', () => {
        const wrapper = draw({ loading: true });
        const list = wrapper.get('[data-slot="timeline-list"]');
        expect(list.attributes('aria-busy')).toBe('true');
        expect(list.findAll('li')).toHaveLength(3);
        expect(list.findAll('[data-shape="circle"]')).toHaveLength(3);
        expect(wrapper.findAll('[data-slot="skeleton-group-status"]')).toHaveLength(1);
        expect(all(wrapper, 'timeline-entry')).toHaveLength(0);
    });

    it('draws the empty state', () => {
        const wrapper = draw({ items: [] });
        const empty = wrapper.get('[data-slot="empty-state"]');
        expect(empty.text()).toContain('No activity yet');
        expect(empty.text()).toContain('Changes will be listed here.');
        expect(all(wrapper, 'timeline-list')).toHaveLength(0);
    });

    it('takes an empty slot', () => {
        const wrapper = draw({ items: [] }, { empty: () => h('p', 'Nothing on this bike') });
        expect(wrapper.text()).toContain('Nothing on this bike');
        expect(wrapper.find('[data-slot="empty-state"]').exists()).toBe(false);
    });

    it('takes a heading level', () => {
        const wrapper = draw({ dayHeadingAs: 'h4' });
        expect(wrapper.get('[data-slot="timeline-day"]').element.tagName).toBe('H4');
    });

    it('draws a rail on every item but the last of a list', () => {
        const wrapper = draw();
        const lists = all(wrapper, 'timeline-list');
        expect(lists[0]!.findAll('li > span[aria-hidden="true"]')).toHaveLength(1);
        expect(lists[1]!.findAll('li > span[aria-hidden="true"]')).toHaveLength(0);
    });

    it('merges a consumer class on the root', () => {
        const wrapper = draw({ class: 'max-w-xl' });
        expect(wrapper.get('[data-slot="timeline"]').classes()).toContain('max-w-xl');
    });
});

describe('Timeline types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no tabindex, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof Timeline>['$props']>[] = [
            // @ts-expect-error — the list writes its own `tabindex`, `-1`
            { tabindex: 0 },
        ];
        expect(written).toHaveLength(1);
    });
});
