import de from '@noix-dev/brix-core/catalogues/de.json';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { stateToneDotClasses } from '../badge';
import { Timeline, type TimelineProps } from './Timeline';
import { TimelineEntry } from './TimelineEntry';
import type { TimelineItem } from './timelineItem';

installDomShims();
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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

function draw(props: Partial<TimelineProps> = {}) {
    return render(<Timeline items={job} now={NOW} timeZone={ZONE} locale="en-GB" {...props} />);
}

const q = (root: Element, selector: string) => root.querySelector<HTMLElement>(selector);
const all = (root: Element, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
const toggleOf = (root: Element) => q(root, '[data-slot="timeline-toggle"]')!;
const words = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

describe('Timeline groups', () => {
    it('draws a shut group with a toggle that counts its entries, and mounts no child', () => {
        const { container } = draw();
        const toggle = toggleOf(container);
        expect(toggle.tagName).toBe('BUTTON');
        expect(toggle.getAttribute('type')).toBe('button');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(toggle.hasAttribute('aria-controls')).toBe(false);
        expect(words(toggle.textContent)).toBe('Show entries: 4');
        expect(q(container, '[data-slot="timeline-children"]')).toBeNull();
        expect(all(container, '[data-slot="timeline-entry"]')).toHaveLength(3);
        for (const name of [
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'text-primary-on-wash',
        ])
            expect(toggle.classList).toContain(name);
    });

    it('opens on a press, draws the children as compact dot rows and reports the toggle', () => {
        const onGroupToggle = vi.fn();
        const onOpenGroupsChange = vi.fn();
        const { container } = draw({ onGroupToggle, onOpenGroupsChange });
        fireEvent.click(toggleOf(container));
        const toggle = toggleOf(container);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        expect(words(toggle.textContent)).toBe('Hide entries: 4');
        const list = q(container, '[data-slot="timeline-children"]')!;
        expect(list.tagName).toBe('UL');
        expect(toggle.getAttribute('aria-controls')).toBe(list.id);
        const rows = all(list, '[data-slot="timeline-child"]');
        expect(rows).toHaveLength(4);
        expect(rows[0]!.tagName).toBe('LI');
        const entry = q(rows[2]!, '[data-slot="timeline-entry"]')!;
        expect(entry.dataset.density).toBe('compact');
        expect(q(entry, '[data-slot="timeline-marker"] > span')!.classList).toContain(
            stateToneDotClasses.warning,
        );
        expect(onGroupToggle).toHaveBeenCalledWith({ item: job[1], open: true });
        expect(onOpenGroupsChange).toHaveBeenLastCalledWith(['fit']);
        fireEvent.click(toggleOf(container));
        expect(q(container, '[data-slot="timeline-children"]')).toBeNull();
        expect(onOpenGroupsChange).toHaveBeenLastCalledWith([]);
    });

    it('says one entry in the singular', () => {
        const { container } = draw({ items: [{ ...job[1]!, children: parts.slice(0, 1) }] });
        expect(words(toggleOf(container).textContent)).toBe('Show 1 entry');
    });

    it("takes the label contract's words", () => {
        const { container } = render(
            <UiLabelsProvider labels={de}>
                <Timeline items={job} now={NOW} timeZone={ZONE} locale="de-DE" />
            </UiLabelsProvider>,
        );
        expect(words(toggleOf(container).textContent)).toBe('Einträge zeigen: 4');
    });

    it('starts open where the item asks', () => {
        const { container } = draw({ items: [{ ...job[1]!, defaultOpen: true }] });
        expect(toggleOf(container).getAttribute('aria-expanded')).toBe('true');
        expect(all(container, '[data-slot="timeline-child"]')).toHaveLength(4);
    });

    it('starts open where the timeline is told to', () => {
        const { container } = draw({ defaultOpenGroups: ['fit'] });
        expect(toggleOf(container).getAttribute('aria-expanded')).toBe('true');
    });

    it('follows open groups the caller holds', () => {
        function Host() {
            const [open, setOpen] = useState<Array<string | number>>(['fit']);
            return (
                <Timeline
                    items={job}
                    now={NOW}
                    timeZone={ZONE}
                    openGroups={open}
                    onOpenGroupsChange={setOpen}
                />
            );
        }
        const { container } = render(<Host />);
        expect(toggleOf(container).getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(toggleOf(container));
        expect(toggleOf(container).getAttribute('aria-expanded')).toBe('false');
    });

    it('keeps a held set as it is when the caller does not take the change', () => {
        const onOpenGroupsChange = vi.fn();
        const { container } = draw({ openGroups: [], onOpenGroupsChange });
        fireEvent.click(toggleOf(container));
        expect(onOpenGroupsChange).toHaveBeenCalledWith(['fit']);
        expect(toggleOf(container).getAttribute('aria-expanded')).toBe('false');
    });

    it('draws the toggle for a count with nothing loaded, and skeleton rows while they load', () => {
        const lazy: TimelineItem = {
            id: 'lazy',
            actor: 'Parts desk',
            text: 'received 3 parts',
            at: '2026-12-09T11:00:00Z',
            children: [],
            childCount: 3,
        };
        const { container, rerender } = draw({ items: [lazy] });
        expect(words(toggleOf(container).textContent)).toBe('Show entries: 3');
        fireEvent.click(toggleOf(container));
        expect(q(container, '[data-slot="timeline-children"]')).toBeNull();
        expect(toggleOf(container).hasAttribute('aria-controls')).toBe(false);
        const again = (item: TimelineItem) =>
            rerender(<Timeline items={[item]} now={NOW} timeZone={ZONE} locale="en-GB" />);
        again({ ...lazy, childrenLoading: true });
        const list = q(container, '[data-slot="timeline-children"]')!;
        expect(list.getAttribute('aria-busy')).toBe('true');
        expect(all(list, '[data-slot="skeleton"]').length).toBeGreaterThan(0);
        expect(toggleOf(container).getAttribute('aria-controls')).toBe(list.id);
        again({ ...lazy, children: parts.slice(0, 3) });
        expect(all(container, '[data-slot="timeline-child"]')).toHaveLength(3);
    });

    it('draws an empty array with no count as an ordinary entry', () => {
        const { container } = draw({ items: [{ id: 1, at: NOW, text: 'noted', children: [] }] });
        expect(q(container, '[data-slot="timeline-toggle"]')).toBeNull();
    });

    it("shows the children's span for a group with no time of its own", () => {
        const { container } = draw({ items: [job[1]!] });
        const time = q(container, '[data-slot="timeline-entry"] [data-slot="timeline-time"]')!;
        expect(all(time, 'time').map((el) => el.textContent)).toEqual(['11:05', '11:40']);
        expect(words(time.textContent)).toBe('11:05 – to 11:40');
        expect(words(q(time, '[aria-hidden="true"]')!.textContent)).toBe('–');
        expect(q(time, '.sr-only')!.textContent!.trim()).toBe('to');
    });

    it("draws the group's own time where it has one", () => {
        const { container } = draw({ items: [{ ...job[1]!, at: '2026-12-09T12:00:00Z' }] });
        const time = q(container, '[data-slot="timeline-entry"] [data-slot="timeline-time"]')!;
        expect(all(time, 'time').map((el) => el.textContent)).toEqual(['13:00']);
    });

    describe('absolute times', () => {
        const dated = (at: string) =>
            new Intl.DateTimeFormat('en-GB', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: ZONE,
            }).format(new Date(at));
        const spanOf = (children: TimelineItem[]) => {
            const { container } = draw({ items: [{ id: 'g', text: 'fitted parts', children }] });
            return q(container, '[data-slot="timeline-entry"] [data-slot="timeline-time"]')!;
        };

        it('draws a span inside the hour as two clock times', () => {
            const time = spanOf([
                { id: 'a', at: '2026-12-09T14:40:00Z', text: 'a' },
                { id: 'b', at: '2026-12-09T14:09:00Z', text: 'b' },
            ]);
            expect(all(time, 'time').map((el) => el.textContent)).toEqual(['15:09', '15:40']);
            expect(words(time.textContent)).toBe('15:09 – to 15:40');
        });

        it('draws a span over two days with the date on each end', () => {
            const time = spanOf([
                { id: 'a', at: '2026-12-09T10:00:00Z', text: 'a' },
                { id: 'b', at: '2026-12-08T16:02:00Z', text: 'b' },
            ]);
            expect(all(time, 'time').map((el) => el.textContent)).toEqual([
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
                expect(all(time, 'time').map((el) => el.textContent)).toEqual(['15:40']);
                expect(q(time, '[aria-hidden="true"]')).toBeNull();
                cleanup();
            }
        });

        it("draws a child's clock time, with the date on another day than the first child's", () => {
            const { container } = draw({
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
            const times = all(container, '[data-slot="timeline-child"] time');
            expect(times.map((el) => el.textContent)).toEqual([
                '15:40',
                dated('2026-12-08T16:02:00Z'),
            ]);
            expect(times[0]!.getAttribute('datetime')).toBe('2026-12-09T14:40:00.000Z');
        });

        it('leaves a compact entry outside a group relative', () => {
            const { container } = draw({
                density: 'compact',
                label: 'Activity',
                items: [{ id: 1, at: '2026-12-09T14:40:00Z', text: 'noted' }],
            });
            expect(q(container, 'time')!.textContent).toBe('20 min ago');
        });
    });

    it('places a group with no time by its earliest child under a day heading', () => {
        const { container } = draw({
            items: [
                { id: 'y', at: '2026-12-08T09:00:00Z', text: 'booked in' },
                { id: 'g', text: 'fitted 4 parts', children: parts },
            ],
        });
        expect(all(container, '[data-slot="timeline-day"]').map((el) => el.textContent)).toEqual([
            'Yesterday',
            'Today',
        ]);
    });

    it('keeps a compact group to one line, with the count on the toggle', () => {
        const { container } = draw({ density: 'compact', label: 'Activity' });
        const toggle = toggleOf(container);
        expect(toggle.textContent).toBe('4');
        expect(toggle.getAttribute('aria-label')).toBe('Show entries: 4');
        const entry = all(container, '[data-slot="timeline-entry"]')[1]!;
        expect(entry.classList).toContain('grid-cols-[16px_minmax(0,1fr)_auto]');
        expect(entry.children[2]).toBe(toggle);
        fireEvent.click(toggle);
        expect(toggleOf(container).getAttribute('aria-label')).toBe('Hide entries: 4');
        expect(all(container, '[data-slot="timeline-child"]')).toHaveLength(4);
    });

    it('ignores a child of a child, and says so once', () => {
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
        const { container, rerender } = draw({ items: [deep] });
        expect(all(container, '[data-slot="timeline-toggle"]')).toHaveLength(1);
        expect(container.textContent).not.toContain('too deep');
        expect(warn).toHaveBeenCalledTimes(1);
        rerender(<Timeline items={[{ ...deep }]} now={NOW} timeZone={ZONE} />);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('returns the focus to the toggle when a group shuts around it', () => {
        const actions: TimelineProps['actions'] = ({ item, group }) =>
            group ? <button data-act={item.id}>Undo</button> : null;
        const { container, rerender } = draw({ openGroups: ['fit'], actions });
        q(container, '[data-act="p3"]')!.focus();
        rerender(
            <Timeline items={job} now={NOW} timeZone={ZONE} openGroups={[]} actions={actions} />,
        );
        expect(document.activeElement).toBe(toggleOf(container));
    });

    it('leaves the focus alone when it was not inside the children', () => {
        const { container, rerender } = draw({ openGroups: ['fit'] });
        const time = q(container, '[data-slot="timeline-time"] time')!;
        time.focus();
        act(() => rerender(<Timeline items={job} now={NOW} timeZone={ZONE} openGroups={[]} />));
        expect(document.activeElement).toBe(time);
    });
});

describe('Timeline actions', () => {
    const actions: TimelineProps['actions'] = ({ item, group }) => (
        <button data-act={`${item.id}${group ? `@${group.id}` : ''}`}>More</button>
    );

    it('draws the render prop at the end of every entry, a group and its children too', () => {
        const { container } = draw({ actions });
        const entries = all(container, '[data-slot="timeline-entry"]');
        expect(entries).toHaveLength(3);
        for (const entry of entries) {
            expect(entry.classList).toContain('grid-cols-[28px_minmax(0,1fr)_auto]');
            expect(entry.lastElementChild!.getAttribute('data-slot')).toBe('timeline-actions');
        }
        expect(q(container, '[data-act="fit"]')).not.toBeNull();
        fireEvent.click(toggleOf(container));
        expect(q(container, '[data-act="p2@fit"]')).not.toBeNull();
        const child = q(container, '[data-slot="timeline-child"] [data-slot="timeline-entry"]')!;
        expect(child.classList).toContain('grid-cols-[16px_minmax(0,1fr)_auto]');
    });

    it('draws no wrapper for an empty render prop', () => {
        const { container } = draw({ openGroups: ['fit'], actions: () => null });
        expect(all(container, '[data-slot="timeline-child"]')).toHaveLength(4);
        expect(q(container, '[data-slot="timeline-actions"]')).toBeNull();
        expect(all(container, '[data-slot="timeline-entry"]')[0]!.classList).toContain(
            'grid-cols-[28px_minmax(0,1fr)]',
        );
    });

    it('puts the toggle before the actions on a compact group', () => {
        const { container } = draw({ density: 'compact', label: 'Activity', actions });
        const entry = all(container, '[data-slot="timeline-entry"]')[1]!;
        expect(entry.classList).toContain('grid-cols-[16px_minmax(0,1fr)_auto_auto]');
        const cells = [...entry.children].map((el) => el.getAttribute('data-slot'));
        expect(cells.slice(2)).toEqual(['timeline-toggle', 'timeline-actions']);
    });

    it('hands the action render prop the child it draws', () => {
        const { container } = draw({
            openGroups: ['fit'],
            action: ({ item }) => `did: ${item.text}`,
        });
        expect(q(container, '[data-slot="timeline-child"]')!.textContent).toContain(
            'did: fitted the brake pads',
        );
    });
});

describe('TimelineEntry groups', () => {
    it('opens and shuts on its own when no one holds the state', () => {
        const onGroupToggle = vi.fn();
        const { container } = render(
            <TimelineEntry
                item={job[1]!}
                now={NOW}
                timeZone={ZONE}
                onGroupToggle={onGroupToggle}
            />,
        );
        fireEvent.click(toggleOf(container));
        expect(all(container, '[data-slot="timeline-child"]')).toHaveLength(4);
        expect(onGroupToggle).toHaveBeenCalledWith({ item: job[1], open: true });
    });
});
