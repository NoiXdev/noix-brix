import de from '@noix-dev/brix-core/catalogues/de.json';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { createUiLabels } from '../../labels';
import { stateToneDotClasses } from '../badge';
import Timeline from './Timeline.vue';
import TimelineEntry from './TimelineEntry.vue';
import type { TimelineGroupToggle, TimelineItem } from './timelineItem';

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
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const NOW = Date.parse('2026-12-09T15:00:00Z');
const ZONE = 'Europe/Berlin';

const parts: TimelineItem[] = [
    { id: 'p4', at: '2026-12-09T10:40:00Z', text: 'fitted the brake pads', tone: 'info' },
    { id: 'p3', at: '2026-12-09T10:31:00Z', text: 'fitted the chain, 11-speed', tone: 'info' },
    { id: 'p2', at: '2026-12-09T10:18:00Z', text: 'reordered a gear cable', tone: 'warning' },
    { id: 'p1', at: '2026-12-09T10:05:00Z', text: 'fitted the inner tube', tone: 'info' },
];

const job: TimelineItem[] = [
    { id: 'done', at: '2026-12-09T13:20:00Z', actor: 'Mara Linden', text: 'closed the job' },
    { id: 'fit', actor: 'Jonas Brandt', text: 'fitted 4 parts', tone: 'info', children: parts },
    { id: 'new', at: '2026-12-09T08:12:00Z', actor: 'Hannah Voss', text: 'opened the job' },
];

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(Timeline, {
        props: { items: job, now: NOW, timeZone: ZONE, locale: 'en-GB', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const toggleOf = (wrapper: VueWrapper) => wrapper.get('[data-slot="timeline-toggle"]');
const words = (text: string) => text.replace(/\s+/g, ' ').trim();

describe('Timeline groups', () => {
    it('draws a shut group with a toggle that counts its entries, and mounts no child', () => {
        const wrapper = draw();
        const toggle = toggleOf(wrapper);
        expect(toggle.element.tagName).toBe('BUTTON');
        expect(toggle.attributes('type')).toBe('button');
        expect(toggle.attributes('aria-expanded')).toBe('false');
        expect(toggle.attributes('aria-controls')).toBeUndefined();
        expect(words(toggle.text())).toBe('Show entries: 4');
        expect(wrapper.find('[data-slot="timeline-children"]').exists()).toBe(false);
        // Only the three top-level entries are drawn.
        expect(wrapper.findAll('[data-slot="timeline-entry"]')).toHaveLength(3);
        for (const name of [
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'text-primary-on-wash',
        ])
            expect(toggle.classes()).toContain(name);
    });

    it('opens on a press, draws the children as compact dot rows and reports the toggle', async () => {
        const wrapper = draw();
        await toggleOf(wrapper).trigger('click');
        const toggle = toggleOf(wrapper);
        expect(toggle.attributes('aria-expanded')).toBe('true');
        expect(words(toggle.text())).toBe('Hide entries: 4');
        const list = wrapper.get('[data-slot="timeline-children"]');
        expect(list.element.tagName).toBe('UL');
        expect(toggle.attributes('aria-controls')).toBe(list.attributes('id'));
        const rows = list.findAll('[data-slot="timeline-child"]');
        expect(rows).toHaveLength(4);
        expect(rows[0]!.element.tagName).toBe('LI');
        const entry = rows[2]!.get('[data-slot="timeline-entry"]');
        expect(entry.attributes('data-density')).toBe('compact');
        expect(entry.get('[data-slot="timeline-marker"] > span').classes()).toContain(
            stateToneDotClasses.warning,
        );
        const toggles = wrapper.emitted('group-toggle') as [TimelineGroupToggle][];
        expect(toggles).toHaveLength(1);
        expect(toggles[0]![0].item).toBe(job[1]);
        expect(toggles[0]![0].open).toBe(true);
        expect(wrapper.emitted('update:openGroups')).toEqual([[['fit']]]);
        await toggleOf(wrapper).trigger('click');
        expect(wrapper.find('[data-slot="timeline-children"]').exists()).toBe(false);
        expect(wrapper.emitted('update:openGroups')![1]).toEqual([[]]);
    });

    it('says one entry in the singular', () => {
        const wrapper = draw({ items: [{ ...job[1]!, children: parts.slice(0, 1) }] });
        expect(words(toggleOf(wrapper).text())).toBe('Show 1 entry');
    });

    it("takes the label contract's words", () => {
        const wrapper = mount(Timeline, {
            props: { items: job, now: NOW, timeZone: ZONE, locale: 'de-DE' },
            global: { plugins: [createUiLabels(de)] },
        });
        mounted.push(wrapper);
        expect(words(wrapper.get('[data-slot="timeline-toggle"]').text())).toBe(
            'Einträge zeigen: 4',
        );
    });

    it('starts open where the item asks', () => {
        const wrapper = draw({ items: [{ ...job[1]!, defaultOpen: true }] });
        expect(toggleOf(wrapper).attributes('aria-expanded')).toBe('true');
        expect(wrapper.findAll('[data-slot="timeline-child"]')).toHaveLength(4);
    });

    it('follows open groups the caller holds', async () => {
        const Host = defineComponent({
            setup() {
                const open = ref<Array<string | number>>(['fit']);
                return { open };
            },
            render() {
                return h(Timeline, {
                    items: job,
                    now: NOW,
                    timeZone: ZONE,
                    openGroups: this.open,
                    'onUpdate:openGroups': (next: Array<string | number>) => (this.open = next),
                });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(toggleOf(wrapper).attributes('aria-expanded')).toBe('true');
        await toggleOf(wrapper).trigger('click');
        expect((wrapper.vm as unknown as { open: unknown[] }).open).toEqual([]);
        expect(toggleOf(wrapper).attributes('aria-expanded')).toBe('false');
    });

    it('keeps a held set as it is when the caller does not take the change', async () => {
        const wrapper = draw({ openGroups: [] });
        await toggleOf(wrapper).trigger('click');
        expect(wrapper.emitted('update:openGroups')).toEqual([[['fit']]]);
        expect(toggleOf(wrapper).attributes('aria-expanded')).toBe('false');
    });

    it('draws the toggle for a count with nothing loaded, and skeleton rows while they load', async () => {
        const lazy: TimelineItem = {
            id: 'lazy',
            actor: 'Parts desk',
            text: 'received 3 parts',
            at: '2026-12-09T11:00:00Z',
            children: [],
            childCount: 3,
        };
        const wrapper = draw({ items: [lazy] });
        expect(words(toggleOf(wrapper).text())).toBe('Show entries: 3');
        await toggleOf(wrapper).trigger('click');
        expect(wrapper.find('[data-slot="timeline-children"]').exists()).toBe(false);
        expect(toggleOf(wrapper).attributes('aria-controls')).toBeUndefined();
        await wrapper.setProps({ items: [{ ...lazy, childrenLoading: true }] });
        const list = wrapper.get('[data-slot="timeline-children"]');
        expect(list.attributes('aria-busy')).toBe('true');
        expect(list.findAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
        expect(toggleOf(wrapper).attributes('aria-controls')).toBe(list.attributes('id'));
        await wrapper.setProps({ items: [{ ...lazy, children: parts.slice(0, 3) }] });
        expect(wrapper.findAll('[data-slot="timeline-child"]')).toHaveLength(3);
    });

    it('draws an empty array with no count as an ordinary entry', () => {
        const wrapper = draw({ items: [{ id: 1, at: NOW, text: 'noted', children: [] }] });
        expect(wrapper.find('[data-slot="timeline-toggle"]').exists()).toBe(false);
    });

    it("shows the children's span for a group with no time of its own", () => {
        const wrapper = draw({ items: [job[1]!] });
        const time = wrapper.get('[data-slot="timeline-entry"] [data-slot="timeline-time"]');
        const stamps = time.findAll('time');
        expect(stamps.map((el) => el.text())).toEqual(['11:05', '11:40']);
        expect(words(time.text())).toBe('11:05 – to 11:40');
        expect(time.get('[aria-hidden="true"]').text()).toBe('–');
        expect(time.get('.sr-only').text()).toBe('to');
    });

    it("draws the group's own time where it has one", () => {
        const wrapper = draw({ items: [{ ...job[1]!, at: '2026-12-09T12:00:00Z' }] });
        const time = wrapper.get('[data-slot="timeline-entry"] [data-slot="timeline-time"]');
        expect(time.findAll('time').map((el) => el.text())).toEqual(['13:00']);
    });

    describe('absolute times', () => {
        const dated = (at: string) =>
            new Intl.DateTimeFormat('en-GB', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: ZONE,
            }).format(new Date(at));
        const spanOf = (children: TimelineItem[]) => {
            const wrapper = draw({ items: [{ id: 'g', text: 'fitted parts', children }] });
            return wrapper.get('[data-slot="timeline-entry"] [data-slot="timeline-time"]');
        };

        it('draws a span inside the hour as two clock times', () => {
            const time = spanOf([
                { id: 'a', at: '2026-12-09T14:40:00Z', text: 'a' },
                { id: 'b', at: '2026-12-09T14:09:00Z', text: 'b' },
            ]);
            expect(time.findAll('time').map((el) => el.text())).toEqual(['15:09', '15:40']);
            expect(words(time.text())).toBe('15:09 – to 15:40');
        });

        it('draws a span over two days with the date on each end', () => {
            const time = spanOf([
                { id: 'a', at: '2026-12-09T10:00:00Z', text: 'a' },
                { id: 'b', at: '2026-12-08T16:02:00Z', text: 'b' },
            ]);
            expect(time.findAll('time').map((el) => el.text())).toEqual([
                dated('2026-12-08T16:02:00Z'),
                dated('2026-12-09T10:00:00Z'),
            ]);
        });

        it('draws one clock time for one child, and for equal ends', () => {
            for (const children of [
                [{ id: 'a', at: '2026-12-09T14:40:00Z', text: 'a' }],
                [
                    { id: 'a', at: '2026-12-09T14:40:00Z', text: 'a' },
                    { id: 'b', at: '2026-12-09T14:40:00Z', text: 'b' },
                ],
            ]) {
                const time = spanOf(children);
                expect(time.findAll('time').map((el) => el.text())).toEqual(['15:40']);
                expect(time.find('[aria-hidden="true"]').exists()).toBe(false);
                mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            }
        });

        it("draws a child's clock time, with the date on another day than the first child's", () => {
            const wrapper = draw({
                items: [
                    {
                        id: 'g',
                        text: 'fitted parts',
                        defaultOpen: true,
                        children: [
                            { id: 'a', at: '2026-12-09T14:40:00Z', text: 'a' },
                            { id: 'b', at: '2026-12-08T16:02:00Z', text: 'b' },
                        ],
                    },
                ],
            });
            const times = wrapper.findAll('[data-slot="timeline-child"] time');
            expect(times.map((el) => el.text())).toEqual(['15:40', dated('2026-12-08T16:02:00Z')]);
            expect(times[0]!.attributes('datetime')).toBe('2026-12-09T14:40:00.000Z');
        });

        it('leaves a compact entry outside a group relative', () => {
            const wrapper = draw({
                density: 'compact',
                label: 'Activity',
                items: [{ id: 1, at: '2026-12-09T14:40:00Z', text: 'noted' }],
            });
            expect(wrapper.get('time').text()).toBe('20 min ago');
        });
    });

    it('places a group with no time by its earliest child under a day heading', () => {
        const wrapper = draw({
            items: [
                { id: 'y', at: '2026-12-08T09:00:00Z', text: 'booked in' },
                { id: 'g', text: 'fitted 4 parts', children: parts },
            ],
        });
        const days = wrapper.findAll('[data-slot="timeline-day"]').map((el) => el.text());
        expect(days).toEqual(['Yesterday', 'Today']);
    });

    it('keeps a compact group to one line, with the count on the toggle', async () => {
        const wrapper = draw({ density: 'compact', label: 'Activity' });
        const toggle = toggleOf(wrapper);
        expect(toggle.text()).toBe('4');
        expect(toggle.attributes('aria-label')).toBe('Show entries: 4');
        const entry = wrapper.findAll('[data-slot="timeline-entry"]')[1]!;
        expect(entry.classes()).toContain('grid-cols-[16px_minmax(0,1fr)_auto]');
        expect(entry.element.children[2]).toBe(toggle.element);
        await toggle.trigger('click');
        expect(toggleOf(wrapper).attributes('aria-label')).toBe('Hide entries: 4');
        expect(wrapper.findAll('[data-slot="timeline-child"]')).toHaveLength(4);
    });

    it('ignores a child of a child, and says so once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const deep: TimelineItem = {
            id: 'g',
            at: NOW,
            text: 'fitted parts',
            defaultOpen: true,
            children: [
                {
                    id: 'c1',
                    at: NOW,
                    text: 'a',
                    children: [{ id: 'x', at: NOW, text: 'too deep' }],
                },
                { id: 'c2', at: NOW, text: 'b', childCount: 2 },
            ],
        };
        const wrapper = draw({ items: [deep] });
        await nextTick();
        expect(wrapper.findAll('[data-slot="timeline-toggle"]')).toHaveLength(1);
        expect(wrapper.text()).not.toContain('too deep');
        expect(warn).toHaveBeenCalledTimes(1);
        await wrapper.setProps({ items: [{ ...deep }] });
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('returns the focus to the toggle when a group shuts around it', async () => {
        const Host = defineComponent({
            setup() {
                const open = ref<Array<string | number>>(['fit']);
                return { open };
            },
            render() {
                return h(
                    Timeline,
                    { items: job, now: NOW, timeZone: ZONE, openGroups: this.open },
                    {
                        actions: ({ item, group }: { item: TimelineItem; group?: TimelineItem }) =>
                            group ? h('button', { 'data-act': item.id }, 'Undo') : null,
                    },
                );
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        (wrapper.get('[data-act="p3"]').element as HTMLElement).focus();
        (wrapper.vm as unknown as { open: unknown[] }).open = [];
        await nextTick();
        await nextTick();
        expect(document.activeElement).toBe(toggleOf(wrapper).element);
    });

    it('leaves the focus alone when it was not inside the children', async () => {
        const wrapper = draw({ openGroups: ['fit'] });
        const time = wrapper.get('[data-slot="timeline-time"] time').element as HTMLElement;
        time.focus();
        await wrapper.setProps({ openGroups: [] });
        await nextTick();
        expect(document.activeElement).toBe(time);
    });
});

describe('Timeline actions', () => {
    const actions = ({ item, group }: { item: TimelineItem; group?: TimelineItem }) =>
        h('button', { 'data-act': `${item.id}${group ? `@${group.id}` : ''}` }, 'More');

    it('draws the slot at the end of every entry, a group and its children too', async () => {
        const wrapper = draw({}, { actions });
        const entries = wrapper.findAll('[data-slot="timeline-entry"]');
        expect(entries).toHaveLength(3);
        for (const entry of entries) {
            expect(entry.classes()).toContain('grid-cols-[28px_minmax(0,1fr)_auto]');
            const end = entry.element.lastElementChild!;
            expect(end.getAttribute('data-slot')).toBe('timeline-actions');
        }
        expect(wrapper.find('[data-act="fit"]').exists()).toBe(true);
        await toggleOf(wrapper).trigger('click');
        expect(wrapper.find('[data-act="p2@fit"]').exists()).toBe(true);
        const child = wrapper.get('[data-slot="timeline-child"] [data-slot="timeline-entry"]');
        expect(child.classes()).toContain('grid-cols-[16px_minmax(0,1fr)_auto]');
    });

    it('draws no wrapper for an empty slot', () => {
        const wrapper = draw({ openGroups: ['fit'] }, { actions: () => null });
        expect(wrapper.findAll('[data-slot="timeline-child"]')).toHaveLength(4);
        expect(wrapper.find('[data-slot="timeline-actions"]').exists()).toBe(false);
        expect(wrapper.findAll('[data-slot="timeline-entry"]')[0]!.classes()).toContain(
            'grid-cols-[28px_minmax(0,1fr)]',
        );
    });

    it('puts the toggle before the actions on a compact group', () => {
        const wrapper = draw({ density: 'compact', label: 'Activity' }, { actions });
        const entry = wrapper.findAll('[data-slot="timeline-entry"]')[1]!;
        expect(entry.classes()).toContain('grid-cols-[16px_minmax(0,1fr)_auto_auto]');
        const cells = [...entry.element.children].map((el) => el.getAttribute('data-slot'));
        expect(cells.slice(2)).toEqual(['timeline-toggle', 'timeline-actions']);
    });

    it('hands the action slot the child it draws', async () => {
        const wrapper = draw(
            { openGroups: ['fit'] },
            { action: ({ item }: { item: TimelineItem }) => `did: ${item.text}` },
        );
        await nextTick();
        expect(wrapper.get('[data-slot="timeline-child"]').text()).toContain(
            'did: fitted the brake pads',
        );
    });
});

describe('TimelineEntry groups', () => {
    it('opens and shuts on its own when no one holds the state', async () => {
        const wrapper = mount(TimelineEntry, {
            props: { item: job[1]!, now: NOW, timeZone: ZONE },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wrapper.get('[data-slot="timeline-toggle"]').trigger('click');
        expect(wrapper.findAll('[data-slot="timeline-child"]')).toHaveLength(4);
        expect(wrapper.emitted('group-toggle')).toEqual([[{ item: job[1], open: true }]]);
    });
});
