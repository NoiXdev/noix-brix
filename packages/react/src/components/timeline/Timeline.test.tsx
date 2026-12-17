import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { stateToneClasses, stateToneDotClasses } from '../badge';
import { Timeline, type TimelineProps } from './Timeline';
import type { TimelineItem } from './timelineItem';

installDomShims();
afterEach(cleanup);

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

function draw(props: Partial<TimelineProps> = {}) {
    return render(<Timeline items={items} now={NOW} timeZone={ZONE} locale="en-GB" {...props} />)
        .container;
}

const all = (root: Element, slot: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: Element, selector: string) => root.querySelector<HTMLElement>(selector)!;

describe('Timeline', () => {
    it('draws one list per day under a heading', () => {
        const root = draw();
        const headings = all(root, 'timeline-day');
        expect(headings.map((el) => el.textContent)).toEqual(['Today', 'Yesterday']);
        expect(headings.map((el) => el.tagName)).toEqual(['H3', 'H3']);
        const lists = all(root, 'timeline-list');
        expect(lists).toHaveLength(2);
        expect(lists[0]!.tagName).toBe('OL');
        expect(lists[0]!.getAttribute('aria-labelledby')).toBe(headings[0]!.id);
        expect(lists[1]!.getAttribute('aria-labelledby')).toBe(headings[1]!.id);
        expect(lists[0]!.querySelectorAll('li')).toHaveLength(2);
    });

    it("keeps the caller's order", () => {
        const at = '2026-12-09T08:00:00Z';
        const root = draw({
            items: [
                { id: 'c', at, text: 'third' },
                { id: 'a', at: '2026-12-08T08:00:00Z', text: 'first' },
                { id: 'b', at, text: 'second' },
            ],
        });
        expect(all(root, 'timeline-action').map((el) => el.textContent)).toEqual([
            'third',
            'first',
            'second',
        ]);
        expect(all(root, 'timeline-day').map((el) => el.textContent)).toEqual([
            'Today',
            'Yesterday',
            'Today',
        ]);
    });

    it('draws the tone on the marker', () => {
        const root = draw({ items: [{ id: 1, at: NOW, text: 'finished', tone: 'success' }] });
        const marker = one(root, '[data-slot="timeline-marker"]');
        for (const name of stateToneClasses.success.split(' '))
            expect(marker.classList).toContain(name);
        expect(marker.getAttribute('aria-hidden')).toBe('true');
        expect(one(root, '[data-slot="timeline-entry"]').dataset.tone).toBe('success');
    });

    it('defaults to the neutral tone', () => {
        const root = draw({ items: [{ id: 1, at: NOW, text: 'noted' }] });
        expect(one(root, '[data-slot="timeline-entry"]').dataset.tone).toBe('neutral');
        expect(one(root, '[data-slot="timeline-marker"]').classList).toContain('bg-muted');
    });

    it('takes a consumer tone', () => {
        const root = draw({
            items: [
                {
                    id: 1,
                    at: NOW,
                    text: 'serviced',
                    tone: { wash: '--service', ink: '--service-on-wash' },
                },
            ],
        });
        const marker = one(root, '[data-slot="timeline-marker"]');
        expect(one(root, '[data-slot="timeline-entry"]').dataset.tone).toBe('custom');
        expect(marker.style.getPropertyValue('--brix-tone-wash')).toBe('var(--service)');
        expect(marker.style.getPropertyValue('--brix-tone-ink')).toBe('var(--service-on-wash)');
    });

    it('draws an avatar instead of a glyph', () => {
        const root = draw({
            items: [{ id: 1, at: NOW, actor: 'Mara Linden', avatar: { initials: 'ML' } }],
            icon: () => <svg data-testid="glyph" />,
        });
        const marker = one(root, '[data-slot="timeline-marker"]');
        const avatar = one(marker, '[data-slot="record-avatar"]');
        expect(avatar.textContent).toBe('ML');
        expect(avatar.classList).toContain('rounded-full');
        expect(avatar.classList).toContain('size-7');
        expect(marker.querySelector('[data-testid="glyph"]')).toBeNull();
    });

    it('draws the glyph of the icon render prop', () => {
        const root = draw({
            items: [{ id: 1, at: NOW, text: 'received', tone: 'success' }],
            icon: ({ item }) => <svg data-id={item.id} />,
        });
        expect(one(root, '[data-slot="timeline-marker"] svg').dataset.id).toBe('1');
    });

    it("draws the tone's dot without a glyph", () => {
        const root = draw({ items: [{ id: 1, at: NOW, text: 'refused', tone: 'danger' }] });
        const dot = one(root, '[data-slot="timeline-marker"] > span');
        expect(dot.classList).toContain('size-1.5');
        expect(dot.classList).toContain(stateToneDotClasses.danger);
    });

    it('reads a state change as from to', () => {
        const root = draw({ items: [items[1]!] });
        const change = one(root, '[data-slot="timeline-transition"]');
        expect(change.textContent!.replace(/\s+/g, ' ').trim()).toBe('Waiting for parts to Ready');
        const badges = [...change.querySelectorAll<HTMLElement>('[data-slot="badge"]')];
        expect(badges.map((el) => el.dataset.tone)).toEqual(['warning', 'success']);
        expect(one(change, 'svg').getAttribute('aria-hidden')).toBe('true');
        expect(one(change, '.sr-only').textContent!.trim()).toBe('to');
    });

    it('draws the time with relative time and its tooltip', () => {
        const root = draw({ items: [items[0]!] });
        const time = one(root, '[data-slot="timeline-time"] time');
        expect(time.getAttribute('datetime')).toBe('2026-12-09T14:12:00.000Z');
        expect(time.getAttribute('tabindex')).toBe('0');
        expect(time.textContent).toBe('48 min ago');
    });

    it('turns the time into the clock time after an hour inside a day', () => {
        const root = draw({ items: [items[1]!] });
        expect(one(root, '[data-slot="timeline-time"] time').textContent).toBe('11:40');
    });

    it('draws the body and the action slots', () => {
        const root = draw({
            items: [{ id: 1, at: NOW, actor: 'Mara Linden', body: 'plain body' }],
            action: () => (
                <>
                    commented on <a href="#job">Job #1042</a>
                </>
            ),
            body: ({ item }) => <p>Body of {item.actor}</p>,
        });
        const action = one(root, '[data-slot="timeline-action"]');
        expect(one(action, 'a').textContent).toBe('Job #1042');
        expect(action.classList).toContain('[&_a]:text-primary-on-wash');
        expect(one(root, '[data-slot="timeline-body"]').textContent).toBe('Body of Mara Linden');
    });

    it('draws a plain body on the 40% wash', () => {
        const root = draw({ items: [{ id: 1, at: NOW, text: 'noted', body: 'The freehub.' }] });
        const body = one(root, '[data-slot="timeline-body"]');
        expect(body.textContent).toBe('The freehub.');
        expect(body.classList).toContain('bg-muted/40');
    });

    it('is compact on request', () => {
        const root = draw({
            density: 'compact',
            label: 'Activity on Job #1042',
            items: [{ ...items[1]!, body: 'not drawn' }, items[2]!],
        });
        expect(all(root, 'timeline-day')).toHaveLength(0);
        const lists = all(root, 'timeline-list');
        expect(lists).toHaveLength(1);
        expect(lists[0]!.getAttribute('aria-label')).toBe('Activity on Job #1042');
        expect(all(root, 'timeline-body')).toHaveLength(0);
        const dot = one(root, '[data-slot="timeline-marker"] > span');
        expect(dot.classList).toContain('size-2');
        expect(dot.classList).toContain(stateToneDotClasses.info);
        const change = one(root, '[data-slot="timeline-transition"]');
        expect(change.querySelector('[data-slot="badge"]')).toBeNull();
        expect(change.textContent).toContain('→');
        expect(one(change, '.sr-only').textContent!.trim()).toBe('to');
    });

    it('draws one named list with the day headings turned off', () => {
        const root = draw({ groupByDay: false, label: 'Activity' });
        expect(all(root, 'timeline-day')).toHaveLength(0);
        expect(all(root, 'timeline-list')).toHaveLength(1);
        expect(one(root, 'ol').getAttribute('aria-label')).toBe('Activity');
        expect(all(root, 'timeline-item')).toHaveLength(3);
    });

    function Paged({ last = false }: { last?: boolean }) {
        const [list, setList] = useState<TimelineItem[]>(items.slice(0, 1));
        const [more, setMore] = useState(true);
        return (
            <Timeline
                items={list}
                now={NOW}
                timeZone={ZONE}
                hasMore={more}
                onLoadMore={() => {
                    setList([...list, ...items.slice(1)]);
                    if (last) setMore(false);
                }}
            />
        );
    }

    it('asks for more and keeps focus', () => {
        const { container } = render(<Paged />);
        const button = one(container, '[data-slot="timeline-more"] button');
        expect(button.textContent).toBe('Load older activity');
        button.focus();
        act(() => fireEvent.click(button));
        expect(all(container, 'timeline-item')).toHaveLength(3);
        expect(document.activeElement).toBe(button);
        const status = one(container, '[data-slot="timeline-status"]');
        expect(status.textContent).toBe('More entries: 2');
        expect(status.getAttribute('role')).toBe('status');
    });

    it("runs the consumer's onLoadMore", () => {
        const onLoadMore = vi.fn();
        const root = draw({ hasMore: true, onLoadMore });
        fireEvent.click(one(root, '[data-slot="timeline-more"] button'));
        expect(onLoadMore).toHaveBeenCalledTimes(1);
    });

    it('marks a page in flight', () => {
        const root = draw({ hasMore: true, loadingMore: true });
        const button = one(root, '[data-slot="timeline-more"] button');
        expect(button.hasAttribute('disabled')).toBe(true);
        expect(button.getAttribute('aria-busy')).toBe('true');
        expect(all(root, 'timeline-item')).toHaveLength(3);
    });

    it('takes its own words for the button', () => {
        const root = draw({ hasMore: true, loadMoreLabel: 'Older jobs' });
        expect(one(root, '[data-slot="timeline-more"] button').textContent).toBe('Older jobs');
    });

    it('moves focus when the last page arrives', () => {
        const { container } = render(<Paged last />);
        const button = one(container, '[data-slot="timeline-more"] button');
        button.focus();
        act(() => fireEvent.click(button));
        expect(container.querySelector('[data-slot="timeline-more"]')).toBeNull();
        const second = all(container, 'timeline-item')[1]!;
        expect(document.activeElement).toBe(one(second, 'time'));
    });

    const page = (from: number, count: number): TimelineItem[] =>
        Array.from({ length: count }, (_, i) => ({
            id: `p${from + i}`,
            at: new Date(NOW - (from + i + 1) * 60_000).toISOString(),
            text: `entry ${from + i}`,
        }));

    /** A host that pages by hand: a press only marks the load, `arrive` delivers it. */
    function pager(start: TimelineItem[], extra: Partial<TimelineProps> = {}) {
        const handle: {
            arrive: (more: TimelineItem[]) => void;
            settle: () => void;
            prepend: (item: TimelineItem) => void;
        } = { arrive: () => {}, settle: () => {}, prepend: () => {} };
        function Host() {
            const [list, setList] = useState(start);
            const [busy, setBusy] = useState(false);
            handle.arrive = (more) => {
                setList((was) => [...was, ...more]);
                setBusy(false);
            };
            handle.settle = () => setBusy(false);
            handle.prepend = (item) => setList((was) => [item, ...was]);
            return (
                <Timeline
                    items={list}
                    now={NOW}
                    timeZone={ZONE}
                    locale="en-GB"
                    hasMore
                    loadingMore={busy}
                    onLoadMore={() => setBusy(true)}
                    {...extra}
                />
            );
        }
        const { container } = render(<Host />);
        return { container, handle };
    }

    it('announces every load, also a second one of the same size', async () => {
        const { container, handle } = pager(page(0, 3));
        const status = one(container, '[data-slot="timeline-status"]');
        const seen: string[] = [];
        const observer = new MutationObserver(() => seen.push(status.textContent ?? ''));
        observer.observe(status, { childList: true, characterData: true, subtree: true });
        const press = () =>
            act(() => fireEvent.click(one(container, '[data-slot="timeline-more"] button')));
        press();
        act(() => handle.arrive(page(3, 3)));
        await act(async () => {});
        expect(status.textContent).toBe('More entries: 3');
        press();
        await act(async () => {});
        expect(status.textContent).toBe('');
        act(() => handle.arrive(page(6, 3)));
        await act(async () => {});
        expect(status.textContent).toBe('More entries: 3');
        observer.disconnect();
        expect(seen.filter((text) => text === 'More entries: 3')).toHaveLength(2);
    });

    it('draws a button that does not submit the form it is in', () => {
        const submitted = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
        const { container } = render(
            <form onSubmit={submitted}>
                <Timeline items={items} now={NOW} timeZone={ZONE} hasMore />
            </form>,
        );
        const button = one(container, '[data-slot="timeline-more"] button');
        expect(button.getAttribute('type')).toBe('button');
        fireEvent.click(button);
        expect(submitted).not.toHaveBeenCalled();
    });

    it('disarms a press whose load brought nothing', () => {
        const { container, handle } = pager(page(0, 3));
        act(() => fireEvent.click(one(container, '[data-slot="timeline-more"] button')));
        act(() => handle.settle());
        act(() => handle.prepend({ id: 'live', at: new Date(NOW).toISOString(), text: 'live' }));
        expect(one(container, '[data-slot="timeline-status"]').textContent).toBe('');
    });

    it('leaves the focus where the reader moved it during a load', () => {
        const { container, handle } = pager(page(0, 3));
        const elsewhere = document.createElement('input');
        document.body.append(elsewhere);
        const button = one(container, '[data-slot="timeline-more"] button');
        button.focus();
        act(() => fireEvent.click(button));
        elsewhere.focus();
        act(() => handle.arrive(page(3, 3)));
        expect(document.activeElement).toBe(elsewhere);
        elsewhere.remove();
    });

    it('draws no heading for an entry whose time is not an instant', () => {
        const root = draw({
            label: 'Activity',
            items: [{ id: 'x', at: 'nonsense', text: 'broken' }, ...items],
        });
        expect(all(root, 'timeline-day').map((el) => el.textContent)).toEqual([
            'Today',
            'Yesterday',
        ]);
        const first = all(root, 'timeline-list')[0]!;
        expect(first.getAttribute('aria-labelledby')).toBeNull();
        expect(first.getAttribute('aria-label')).toBe('Activity');
    });

    it("takes the document's lang for the headings when no locale is given", () => {
        expect(new Intl.DateTimeFormat().resolvedOptions().locale).not.toMatch(/^de/);
        document.documentElement.lang = 'de-DE';
        try {
            const root = draw({
                locale: undefined,
                items: [{ id: 1, at: '2026-12-05T10:00:00Z', text: 'older' }],
            });
            expect(one(root, '[data-slot="timeline-day"]').textContent).toBe(
                'Samstag, 5. Dezember',
            );
        } finally {
            document.documentElement.lang = '';
        }
    });

    it('re-renders no existing entry on a busy flip or a page', () => {
        let renders = 0;
        const action = ({ item }: { item: TimelineItem }) => {
            renders += 1;
            return item.text;
        };
        const { container, handle } = pager(page(0, 500), { action });
        expect(renders).toBe(500);
        act(() => fireEvent.click(one(container, '[data-slot="timeline-more"] button')));
        act(() => handle.settle());
        expect(renders).toBe(500);
        act(() => handle.arrive(page(500, 50)));
        expect(renders).toBe(550);
    }, 60_000);

    it('draws skeletons while loading', () => {
        const root = draw({ loading: true });
        const list = one(root, '[data-slot="timeline-list"]');
        expect(list.getAttribute('aria-busy')).toBe('true');
        expect(list.querySelectorAll('li')).toHaveLength(3);
        expect(list.querySelectorAll('[data-shape="circle"]')).toHaveLength(3);
        expect(all(root, 'skeleton-group-status')).toHaveLength(1);
        expect(all(root, 'timeline-entry')).toHaveLength(0);
    });

    it('draws the empty state', () => {
        const root = draw({ items: [] });
        const empty = one(root, '[data-slot="empty-state"]');
        expect(empty.textContent).toContain('No activity yet');
        expect(empty.textContent).toContain('Changes will be listed here.');
        expect(all(root, 'timeline-list')).toHaveLength(0);
    });

    it('takes an empty node', () => {
        const root = draw({ items: [], empty: <p>Nothing on this bike</p> });
        expect(root.textContent).toContain('Nothing on this bike');
        expect(root.querySelector('[data-slot="empty-state"]')).toBeNull();
    });

    it('takes a heading level', () => {
        const root = draw({ dayHeadingAs: 'h4' });
        expect(one(root, '[data-slot="timeline-day"]').tagName).toBe('H4');
    });

    it('draws a rail on every item but the last of a list', () => {
        const lists = all(draw(), 'timeline-list');
        expect(lists[0]!.querySelectorAll('li > span[aria-hidden="true"]')).toHaveLength(1);
        expect(lists[1]!.querySelectorAll('li > span[aria-hidden="true"]')).toHaveLength(0);
    });

    it('merges a consumer class on the root', () => {
        const root = draw({ className: 'max-w-xl' });
        expect(one(root, '[data-slot="timeline"]').classList).toContain('max-w-xl');
    });
});

describe('Timeline types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no tabIndex, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof Timeline>[0]>[] = [
            // @ts-expect-error — the list writes its own `tabIndex`, `-1`
            { tabIndex: 0 },
        ];
        expect(written).toHaveLength(1);
    });
});
