import { cleanup, fireEvent, render } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { CommentThread } from './CommentThread';
import { toneInk, type CommentLevel } from './commentLevels';
import type {
    CommentEntryContext,
    CommentEvent,
    CommentNode,
    CommentThreadEntry,
} from './commentNode';

/**
 * The Vue suite's cases, case for case. The filter's model is `filterLevel`,
 * `onFilterLevelChange` and `defaultFilterLevel`; the three scoped slots are the render props
 * `meta`, `bodySlot` and `actions`. One case is added: the filter the thread keeps when no
 * `filterLevel` is given, which the fixed prop translation brings.
 */

afterEach(() => {
    cleanup();
});

const LEVELS: CommentLevel[] = [
    { key: 'private', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    // No comment in the fixture carries this one, so it is the DECLARED key that matches nothing
    // — the filtered-empty state a reader can actually reach by pressing an option.
    { key: 'public', label: 'Everyone involved', reach: 2, external: true },
];

const COMMENTS: CommentNode[] = [
    {
        id: 1,
        author: 'Rike Steinbach',
        levelKey: 'private',
        answers: [{ id: 11, author: 'Mara Linden', levelKey: 'shared' }],
    },
    { id: 2, author: 'Mara Linden', levelKey: 'shared' },
];

type Props = Partial<ComponentProps<typeof CommentThread>>;

const at = (props: Props = {}): HTMLElement =>
    render(<CommentThread comments={COMMENTS} {...props} />).container;

const get = (root: ParentNode, selector: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};

const all = (root: ParentNode, selector: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(selector),
];

const classesOf = (element: Element): string[] => [...element.classList];

const status = (props: Props = {}) =>
    get(
        render(<CommentThread comments={[]} {...props} />).container,
        '[data-slot="comment-thread-empty"]',
    );

const radios = (root: ParentNode): HTMLElement[] =>
    all(get(root, '[data-testid="comment-filter"]'), '[role="radio"]');

describe('CommentThread', () => {
    // Fails if: the thread starts drawing a surface of its own.
    it('draws no card: no surface on the thread or on its list, in any variant', () => {
        const root = at();
        const surface = /(^|:)(bg-|border($|-)|rounded($|-)|shadow($|-)|ring($|-)|outline-)/;

        for (const slot of ['comment-thread', 'comment-thread-list']) {
            expect(
                classesOf(get(root, `[data-slot="${slot}"]`)).filter((one) => surface.test(one)),
                slot,
            ).toEqual([]);
        }
    });

    // Fails if: the root writes `data-brix-table-density` again (CLAUDE.md invariant 5).
    it('writes no data-brix-table-density attribute, which belongs to the document root', () => {
        expect(
            get(at({ density: 'row' }), '[data-slot="comment-thread"]').hasAttribute(
                'data-brix-table-density',
            ),
        ).toBe(false);
    });

    describe('the status line', () => {
        // Fails if: the line goes back to being a node that appears. What a screen reader
        // reliably gets is the TEXT CHANGING while the node stays put.
        it('is one node that stays put, named to assistive tech, hidden when there is nothing to say', () => {
            const ready = get(at(), '[data-slot="comment-thread-empty"]');

            expect(ready.getAttribute('role')).toBe('status');
            expect(ready.getAttribute('data-state')).toBe('ready');
            expect(classesOf(ready)).toContain('sr-only');
            expect(ready.textContent).toBe('');
        });

        // Fails if: one empty state is used for all three, losing "your filter is hiding things".
        it('says three different things, and names the state for each', () => {
            expect(status({ loading: true }).getAttribute('data-state')).toBe('loading');
            expect(status({ loading: true }).textContent).toBe('Loading comments');

            expect(status().getAttribute('data-state')).toBe('empty');
            expect(status().textContent).toBe('No comments yet');

            const filtered = get(
                at({ levels: LEVELS, filterLevel: 'public' }),
                '[data-slot="comment-thread-empty"]',
            );

            expect(filtered.getAttribute('data-state')).toBe('filtered');
            expect(filtered.textContent).toBe('No comments at this level');
            expect(classesOf(filtered)).not.toContain('sr-only');
        });

        // Fails if: the loading state starts replacing a conversation already on screen.
        it('keeps the list while loading over comments it already has', () => {
            const root = at({ loading: true });

            expect(get(root, '[data-slot="comment-thread-empty"]').getAttribute('data-state')).toBe(
                'loading',
            );
            expect(root.querySelector('[data-slot="comment-thread-list"]')).not.toBeNull();
            expect(root.textContent).toContain('Rike Steinbach');
        });

        // Fails if: the status node is replaced rather than kept when the state changes. The Vue
        // family keeps it by construction; a React port that keyed or branched it would hand a
        // screen reader a new node instead of a changed text.
        it('keeps the same node when the state changes', () => {
            const view = render(<CommentThread comments={[]} loading />);
            const before = get(view.container, '[data-slot="comment-thread-empty"]');

            view.rerender(<CommentThread comments={[]} />);

            expect(get(view.container, '[data-slot="comment-thread-empty"]')).toBe(before);
            expect(before.getAttribute('data-state')).toBe('empty');
        });
    });

    // Fails if: a registry read is replaced by a literal, or a prop override is dropped.
    it('takes all five strings from the registry, and lets props override them', () => {
        const german = (props: Props = {}) =>
            render(
                <UiLabelsProvider
                    labels={{
                        commentsLoading: 'Kommentare werden geladen',
                        commentsEmpty: 'Noch keine Kommentare',
                        commentsEmptyFiltered: 'Keine Kommentare auf dieser Stufe',
                        commentsAllLevels: 'Alle Stufen',
                        commentsFilterName: 'Kommentare nach Stufe filtern',
                    }}
                >
                    <CommentThread comments={[]} {...props} />
                </UiLabelsProvider>,
            ).container;
        const line = (props: Props) =>
            get(german(props), '[data-slot="comment-thread-empty"]').textContent;

        expect(line({ loading: true })).toBe('Kommentare werden geladen');
        expect(line({})).toBe('Noch keine Kommentare');
        expect(line({ comments: COMMENTS, levels: LEVELS, filterLevel: 'public' })).toBe(
            'Keine Kommentare auf dieser Stufe',
        );

        const filter = get(german({ levels: LEVELS }), '[data-testid="comment-filter"]');

        // The group has no visible label, so this name is all a screen reader gets for it.
        expect(filter.getAttribute('aria-label')).toBe('Kommentare nach Stufe filtern');
        expect(all(filter, '[role="radio"]')[0]!.textContent).toBe('Alle Stufen');

        // Each override reaches past the registry.
        expect(line({ loading: true, loadingLabel: 'Lädt' })).toBe('Lädt');
        expect(line({ emptyLabel: 'Leer' })).toBe('Leer');
        expect(
            line({
                comments: COMMENTS,
                levels: LEVELS,
                filterLevel: 'public',
                emptyFilteredLabel: 'Nichts hier',
            }),
        ).toBe('Nichts hier');
        expect(radios(german({ levels: LEVELS, allLevelsLabel: 'Alles' }))[0]!.textContent).toBe(
            'Alles',
        );
        expect(
            get(
                german({ levels: LEVELS, filterLabel: 'Stufenfilter' }),
                '[data-testid="comment-filter"]',
            ).getAttribute('aria-label'),
        ).toBe('Stufenfilter');
    });

    // Fails if: the nesting grows a second level, which neither application draws.
    it('draws one level of answers and no deeper', () => {
        const deep: CommentNode[] = [
            {
                id: 1,
                author: 'Rike',
                answers: [{ id: 2, author: 'Mara', answers: [{ id: 3, author: 'Jonas' }] }],
            },
        ];
        const root = render(<CommentThread comments={deep} />).container;

        expect(all(root, '[data-slot="comment-message"]')).toHaveLength(2);
        expect(all(root, '[data-slot="comment-author"]').map((one) => one.textContent)).toEqual([
            'Rike',
            'Mara',
        ]);
    });

    // Fails if: an answer loses the answer role, which is what gives it the smaller avatar.
    it('passes the answer role to an answer and not to its parent', () => {
        const avatars = all(at({ density: 'card' }), '[data-slot="record-avatar"]');

        expect(classesOf(avatars[0]!)).toContain('size-[34px]');
        expect(classesOf(avatars[1]!)).toContain('size-[26px]');
    });

    // Fails if: the density stops reaching the list or the messages.
    it('takes the record’s thread gap from the density, and hands the density to every message', () => {
        const list = (density: 'card' | 'row') =>
            classesOf(get(at({ density }), '[data-slot="comment-thread-list"]'));

        expect(list('card')).toContain('gap-3.5');
        expect(list('row')).toContain('gap-2.5');

        expect(
            all(at({ density: 'row' }), '[data-slot="comment-author"]').map((one) =>
                one.classList.contains('text-[12.5px]'),
            ),
        ).toEqual([true, true, true]);
        expect(
            all(at({ density: 'card' }), '[data-slot="comment-author"]').map((one) =>
                one.classList.contains('text-[13.5px]'),
            ),
        ).toEqual([true, true, true]);
    });

    // Fails if: a field of `CommentNode` stops reaching the message.
    it('maps every field of a node onto the message it draws', () => {
        const node: CommentNode = {
            id: 7,
            author: 'Rike Steinbach',
            initials: 'ZZ',
            body: '<p>the chain was slipping</p>',
            timestamp: 'today, 09:12',
            datetime: '2026-12-02T09:12:00Z',
            role: 'Supplier',
            roleTone: 'teal',
            unread: true,
            levelKey: 'private',
        };
        const root = render(<CommentThread comments={[node]} levels={LEVELS} />).container;

        expect(get(root, '[data-slot="record-avatar"]').textContent).toBe('ZZ');
        expect(get(root, '[data-slot="comment-body"]').innerHTML).toContain(
            'the chain was slipping',
        );
        expect(get(root, 'time').getAttribute('datetime')).toBe('2026-12-02T09:12:00Z');
        expect(get(root, '[data-slot="comment-time"]').textContent).toBe('today, 09:12');
        expect(get(root, '[data-testid="comment-role"]').textContent).toBe('Supplier');
        expect(get(root, '[data-testid="comment-role"]').getAttribute('data-tone')).toBe('teal');
        expect(root.querySelector('[data-slot="comment-unread"]')).not.toBeNull();
        expect(get(root, '[data-testid="comment-level"]').textContent).toContain('My team only');

        // The avatar source reaches it too: an <img> rather than initials.
        const pictured = render(
            <CommentThread
                comments={[{ ...node, avatarSrc: 'https://example.invalid/rike.png' }]}
            />,
        ).container;

        expect(get(pictured, 'img').getAttribute('src')).toBe('https://example.invalid/rike.png');
    });

    // Fails if: `levels` stops reaching the message, so every marker comes back purple.
    it('hands the level list down, so a marker’s tone follows its position', () => {
        const root = render(
            <CommentThread
                comments={LEVELS.map((level, i) => ({ id: i, author: 'A', levelKey: level.key }))}
                levels={LEVELS}
            />,
        ).container;
        const edges = all(root, '[data-slot="comment-level-edge"]');

        expect(edges).toHaveLength(3);
        expect(classesOf(edges[0]!)).toEqual(
            expect.arrayContaining(toneInk('purple').split(/\s+/)),
        );
        expect(classesOf(edges[1]!)).toEqual(expect.arrayContaining(toneInk('blue').split(/\s+/)));
        expect(classesOf(edges[2]!)).toEqual(expect.arrayContaining(toneInk('green').split(/\s+/)));
    });

    describe('the level filter', () => {
        // Fails if: the filter renders for a list it cannot usefully filter (Review Focus 2).
        it('is drawn only above one level', () => {
            const has = (levels: CommentLevel[]) => {
                const found =
                    render(<CommentThread comments={[]} levels={levels} />).container.querySelector(
                        '[data-testid="comment-filter"]',
                    ) !== null;
                cleanup();
                return found;
            };

            expect(has([])).toBe(false);
            expect(has([LEVELS[0]!])).toBe(false);
            expect(has(LEVELS)).toBe(true);
        });

        // Fails if: the filter stops offering "all", or stops reporting rather than filtering
        // silently, or stops carrying its own test-id prefix.
        it('offers all levels plus one option per level and reports the choice', () => {
            const onFilterLevelChange = vi.fn();
            const options = radios(at({ levels: LEVELS, filterLevel: '', onFilterLevelChange }));

            expect(options.map((one) => one.textContent)).toEqual([
                'All levels',
                'My team only',
                'Shared inside',
                'Everyone involved',
            ]);
            expect(options[1]!.getAttribute('data-testid')).toBe('comment-filter-private');

            fireEvent.click(options[1]!);

            expect(onFilterLevelChange.mock.calls).toEqual([['private']]);
            // Controlled: it draws what it is given, not what was pressed.
            expect(options[0]!.getAttribute('aria-checked')).toBe('true');
        });

        // Added by the port: without `filterLevel` the thread keeps the filter itself, starting
        // from `defaultFilterLevel`, and still reports each choice.
        it('keeps its own filter when none is given, starting from defaultFilterLevel', () => {
            const onFilterLevelChange = vi.fn();
            const root = at({ levels: LEVELS, defaultFilterLevel: 'shared', onFilterLevelChange });

            expect(all(root, '[data-slot="comment-message"]')).toHaveLength(1);

            fireEvent.click(get(root, '[data-testid="comment-filter-private"]'));

            expect(onFilterLevelChange.mock.calls).toEqual([['private']]);
            expect(all(root, '[data-slot="comment-message"]')).toHaveLength(2);
            expect(
                get(root, '[data-testid="comment-filter-private"]').getAttribute('aria-checked'),
            ).toBe('true');
        });

        // Fails if: `''` stops being reserved for "all levels".
        it('leaves out a level that claims the all-levels sentinel', () => {
            const options = radios(
                render(
                    <CommentThread
                        comments={[]}
                        levels={[{ key: '', label: 'Claims the sentinel', reach: 0 }, ...LEVELS]}
                    />,
                ).container,
            );

            expect(options.map((one) => one.textContent)).not.toContain('Claims the sentinel');
            expect(
                options.filter((one) => one.getAttribute('aria-checked') === 'true'),
            ).toHaveLength(1);
        });

        // Fails if: filtering starts hiding an answer away from the comment it answers.
        it('filters top-level comments and keeps every answer with its parent', () => {
            const root = at({ levels: LEVELS, filterLevel: 'private' });

            expect(all(root, '[data-slot="comment-message"]')).toHaveLength(2);
            expect(root.textContent).toContain('Rike Steinbach');
            expect(root.textContent).toContain('Mara Linden');

            expect(
                all(at({ levels: LEVELS, filterLevel: 'shared' }), '[data-slot="comment-message"]'),
            ).toHaveLength(1);
        });

        // Fails if: a filter hides something it cannot offer to unhide.
        it('filters only by a declared level, and only where its control is drawn', () => {
            const oneLevel = at({ levels: [LEVELS[0]!], filterLevel: 'private' });

            expect(oneLevel.querySelector('[data-testid="comment-filter"]')).toBeNull();
            expect(all(oneLevel, '[data-slot="comment-message"]')).toHaveLength(3);
            expect(
                get(oneLevel, '[data-slot="comment-thread-empty"]').getAttribute('data-state'),
            ).toBe('ready');

            const stale = at({ levels: LEVELS, filterLevel: 'a-level-since-removed' });

            expect(all(stale, '[data-slot="comment-message"]')).toHaveLength(3);
            expect(radios(stale)[0]!.getAttribute('aria-checked')).toBe('true');
        });
    });

    describe('the render props it hands on', () => {
        // Fails if: a render prop stops reaching a message, or stops saying which one is an
        // answer. All three are looped.
        it.each(['meta', 'bodySlot', 'actions', 'attachments'] as const)(
            'hands %s to every message, with the comment and whether it is an answer',
            (name) => {
                const root = at({
                    [name]: ({ comment, answer }: { comment: CommentNode; answer: boolean }) => (
                        <i data-answer={String(answer)}>{comment.id}</i>
                    ),
                });
                const marks = all(root, 'i');

                expect(marks.map((one) => one.getAttribute('data-answer'))).toEqual([
                    'false',
                    'true',
                    'false',
                ]);
                expect(marks.map((one) => one.textContent)).toEqual(['1', '11', '2']);
            },
        );

        // Fails if: the thread's render prop is called `body` again, which is the HTML string of a
        // `CommentMessage`. The type error is the pin: the old name is not a prop at all.
        it('has no `body` render prop any more', () => {
            // @ts-expect-error `body` was renamed `bodySlot`
            const old: Props = { body: () => <i>x</i> };

            expect(typeof old.bodySlot).toBe('undefined');
        });

        // Fails if: the thread stands in for a render prop the consumer did not give.
        it('does not stand in for a render prop the consumer did not give', () => {
            const root = render(
                <CommentThread comments={[{ id: 1, author: 'A', body: '<p>kept</p>' }]} />,
            ).container;

            expect(get(root, '[data-slot="comment-body"]').innerHTML).toContain('<p>kept</p>');
            expect(root.querySelector('[data-slot="comment-actions"]')).toBeNull();
            expect(root.querySelector('[data-slot="comment-attachments"]')).toBeNull();
        });

        // Fails if: a message whose render prop draws nothing still draws the row.
        it('draws an attachments row only for a message the render prop draws something for', () => {
            const root = render(
                <CommentThread
                    comments={[
                        { id: 1, author: 'A', body: '<p>with</p>' },
                        { id: 2, author: 'B', body: '<p>without</p>' },
                    ]}
                    attachments={({ comment }) =>
                        (comment.id === 1 ? ['quote'] : []).map((file) => <i key={file}>{file}</i>)
                    }
                />,
            ).container;

            const rows = all(root, '[data-slot="comment-attachments"]');
            expect(rows).toHaveLength(1);
            expect(rows[0]!.textContent).toBe('quote');
        });

        // Fails if: a consumer giving one render prop loses the others' default behaviour.
        it('keeps the rendered body when only meta is given', () => {
            const root = render(
                <CommentThread
                    comments={[{ id: 1, author: 'A', body: '<p>kept</p>' }]}
                    meta={() => <i data-testid="bell" />}
                />,
            ).container;

            expect(get(root, '[data-slot="comment-body"]').innerHTML).toContain('<p>kept</p>');
            expect(root.querySelector('[data-testid="bell"]')).not.toBeNull();
        });
    });

    // Fails if: a level key the list no longer holds starts drawing an unmarked marker.
    it('draws no marker for a level key the consumer no longer declares', () => {
        const gone = render(
            <CommentThread comments={[{ id: 1, author: 'A', levelKey: 'gone' }]} levels={LEVELS} />,
        ).container;

        expect(all(gone, '[data-slot="comment-message"]')).toHaveLength(1);
        expect(gone.querySelector('[data-slot="comment-level-edge"]')).toBeNull();

        const declared = render(
            <CommentThread
                comments={[{ id: 1, author: 'A', levelKey: 'private' }]}
                levels={LEVELS}
            />,
        ).container;

        expect(declared.querySelector('[data-slot="comment-level-edge"]')).not.toBeNull();
    });

    // Fails if: either list grows a child that is not a list item.
    it('fills both lists with list items and nothing else', () => {
        const root = at();

        for (const slot of ['comment-thread-list', 'comment-answers']) {
            const list = get(root, `[data-slot="${slot}"]`);
            const children = [...list.children];

            expect(list.tagName, slot).toBe('UL');
            expect(
                children.map((one) => one.tagName),
                slot,
            ).toEqual(children.map(() => 'LI'));
            expect(children.length, slot).toBeGreaterThan(0);
        }
    });

    // Fails if: an empty answers array starts drawing the bordered guide line with nothing under
    // it.
    it('draws no answer list for an empty answers array', () => {
        const root = render(
            <CommentThread comments={[{ id: 1, author: 'A', answers: [] }]} />,
        ).container;

        expect(root.querySelector('[data-slot="comment-answers"]')).toBeNull();
    });

    // Fails if: a consumer's class stops reaching the root, or stops winning the merge.
    it('merges a consumer’s className onto the root', () => {
        expect(classesOf(get(at(), '[data-slot="comment-thread"]'))).toEqual(
            expect.arrayContaining(['grid', 'gap-3']),
        );

        const root = get(at({ className: 'gap-8' }), '[data-slot="comment-thread"]');

        expect(classesOf(root)).toContain('gap-8');
        expect(classesOf(root)).not.toContain('gap-3');
    });

    // Added by the port: StrictMode renders twice and changes nothing the thread draws.
    it('draws the same thread under StrictMode', () => {
        const root = render(
            <StrictMode>
                <CommentThread comments={COMMENTS} levels={LEVELS} />
            </StrictMode>,
        ).container;

        expect(all(root, '[data-slot="comment-message"]')).toHaveLength(3);
        expect(root.querySelectorAll('[role="status"]')).toHaveLength(1);
    });
});

describe('CommentThread: events', () => {
    const EVENT: CommentEvent = {
        kind: 'event',
        id: 'e1',
        actor: 'Jonas Brandt',
        text: 'changed the status',
        datetime: '2026-12-12T10:40:00Z',
        timestamp: '10:40',
        tone: 'info',
    };
    const MIXED: CommentThreadEntry[] = [COMMENTS[0]!, EVENT, COMMENTS[1]!];

    it('draws an event as a list item in its place, with an aria-hidden marker and a time', () => {
        const root = at({ comments: MIXED });
        const items = get(root, '[data-slot="comment-thread-list"]').children;
        expect(items).toHaveLength(3);
        const event = items[1]!;
        expect(event.tagName).toBe('LI');
        expect(event.getAttribute('data-slot')).toBe('comment-thread-event');
        expect(get(event, '[data-slot="comment-event-marker"]').getAttribute('aria-hidden')).toBe(
            'true',
        );
        expect(get(event, 'time').getAttribute('dateTime')).toBe('2026-12-12T10:40:00Z');
        expect(event.querySelector('[tabindex]')).toBeNull();
        expect(event.querySelector('[role]')).toBeNull();
        expect(event.textContent).toContain('Jonas Brandt');
        expect(event.textContent).toContain('changed the status');
    });

    it('draws the tone marker in the tone, neutral when none is given', () => {
        const root = at({ comments: [EVENT, { kind: 'event', id: 'e2', text: 'Quote sent' }] });
        const marks = [...root.querySelectorAll('[data-slot="comment-event-marker"] > span')];
        expect([...marks[0]!.classList]).toEqual(
            expect.arrayContaining(['size-6', 'bg-info/10', 'text-info-on-wash']),
        );
        expect([...marks[1]!.classList]).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground']),
        );
    });

    it('lets the event render prop replace the whole item, and renderEventIcon the dot', () => {
        const replaced = at({ comments: MIXED, event: ({ event }) => <b>custom {event.id}</b> });
        const item = get(replaced, '[data-slot="comment-thread-event"]');
        expect(item.textContent).toBe('custom e1');
        expect(item.querySelector('[data-slot="comment-event-marker"]')).toBeNull();
        cleanup();
        const icon = at({
            comments: MIXED,
            renderEventIcon: (event) => <svg id={`i-${event.id}`} />,
        });
        expect(icon.querySelector('[data-slot="comment-event-marker"] svg#i-e1')).not.toBeNull();
    });

    it('hides an event of a filtered level only with filterEvents', () => {
        const tagged: CommentEvent = { ...EVENT, levelKey: 'private' };
        const untagged: CommentEvent = { kind: 'event', id: 'e2', text: 'Quote sent' };
        const comments = [COMMENTS[0]!, tagged, untagged, COMMENTS[1]!];
        const count = (props: Props): number => {
            const root = at({ comments, levels: LEVELS, filterLevel: 'shared', ...props });
            const found = root.querySelectorAll('[data-slot="comment-thread-event"]').length;
            cleanup();
            return found;
        };
        expect(count({})).toBe(2);
        expect(count({ filterEvents: true })).toBe(1);
        expect(count({ filterEvents: true, filterLevel: 'private' })).toBe(2);
    });

    it('keys a comment and an event that share an id apart', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const comment: CommentNode = { id: 5, author: 'Mara Linden' };
            const event: CommentEvent = { kind: 'event', id: 5, text: 'Quote sent' };
            const view = render(<CommentThread comments={[comment, event]} />);
            const item = () =>
                view.container.querySelector(
                    '[data-slot="comment-thread-list"] > li:not([data-slot])',
                );
            const before = item();
            view.rerender(<CommentThread comments={[event, comment]} />);
            expect(item()).toBe(before);
            expect(error.mock.calls.some((call) => String(call[0]).includes('same key'))).toBe(
                false,
            );
        } finally {
            error.mockRestore();
        }
    });

    it('skips an answer that is an event', () => {
        const root = at({
            comments: [
                { ...COMMENTS[1]!, answers: [EVENT as unknown as CommentNode, COMMENTS[0]!] },
            ],
        });
        expect(root.querySelectorAll('[data-slot="comment-answers"] > li')).toHaveLength(1);
        expect(root.querySelector('[data-slot="comment-thread-event"]')).toBeNull();
    });

    it('is ready with events alone, and says nothing beside them', () => {
        const line = (props: Props) => status({ comments: [EVENT], ...props });
        expect(line({}).getAttribute('data-state')).toBe('ready');
        expect(line({}).textContent).toBe('');
        expect(classesOf(line({}))).toEqual(['sr-only']);
        expect(line({ loading: true }).getAttribute('data-state')).toBe('loading');
        expect(line({ comments: [], emptyLabel: 'Nothing here' }).textContent).toBe('Nothing here');

        const tagged: Props = {
            comments: [{ ...EVENT, levelKey: 'private' }],
            levels: LEVELS,
            filterLevel: 'shared',
        };
        expect(line(tagged).getAttribute('data-state')).toBe('ready');
        expect(line({ ...tagged, filterEvents: true }).getAttribute('data-state')).toBe('filtered');
    });

    it('still says that no comment matches the filter beside events', () => {
        const filtered = at({
            comments: [COMMENTS[1]!, EVENT],
            levels: LEVELS,
            filterLevel: 'public',
        });
        expect(get(filtered, '[data-slot="comment-thread-empty"]').getAttribute('data-state')).toBe(
            'filtered',
        );
        expect(filtered.querySelector('[data-slot="comment-thread-event"]')).not.toBeNull();
    });

    // Taken before `entryAttributes` and `entryLabel` existed.
    it('draws the same markup without the entry functions, or when they return nothing', () => {
        const markup = (props: Props = {}) =>
            get(
                at({ comments: MIXED.slice(0, 2), levels: LEVELS.slice(0, 1), ...props }),
                '[data-slot="comment-thread-list"]',
            ).outerHTML.replaceAll('><', '>\n<');
        expect(markup()).toMatchInlineSnapshot(`
          "<ul data-slot="comment-thread-list" class="grid gap-3.5">
          <li>
          <div data-testid="comment-message" data-slot="comment-message" class="relative flex gap-3 -mx-3 px-3">
          <span data-slot="comment-level-edge" aria-hidden="true" class="absolute inset-y-0 start-0 w-[3px] rounded-e-[3px] bg-current text-purple-700 dark:text-purple-300">
          </span>
          <div data-testid="record-avatar" aria-hidden="true" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden font-bold rounded-full size-[34px] text-[12px]" style="background: linear-gradient(135deg, var(--primary), color-mix(in oklab, var(--primary) 65%, var(--brand-alt)));">RS</div>
          <div data-slot="comment-body-column" class="min-w-0 flex-1">
          <div data-slot="comment-meta-line" class="mb-0.5 flex flex-wrap items-center gap-2">
          <span data-slot="comment-author" class="font-bold text-[13.5px]">Rike Steinbach</span>
          <span data-testid="comment-level" data-slot="badge" data-tone="purple" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300">
          <span class="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true">
          </span>My team only</span>
          </div>
          <ul data-slot="comment-answers" class="border-border mt-3 grid list-none gap-3 border-s ps-5">
          <li>
          <div data-testid="comment-message" data-slot="comment-message" class="relative flex gap-3">
          <div data-testid="record-avatar" aria-hidden="true" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden font-bold rounded-full size-[26px] text-[10.5px]" style="background: linear-gradient(135deg, var(--primary), color-mix(in oklab, var(--primary) 65%, var(--brand-alt)));">ML</div>
          <div data-slot="comment-body-column" class="min-w-0 flex-1">
          <div data-slot="comment-meta-line" class="mb-0.5 flex flex-wrap items-center gap-2">
          <span data-slot="comment-author" class="font-bold text-[13.5px]">Mara Linden</span>
          </div>
          </div>
          </div>
          </li>
          </ul>
          </div>
          </div>
          </li>
          <li data-slot="comment-thread-event">
          <div data-slot="comment-event" class="flex items-center gap-3">
          <span data-slot="comment-event-marker" aria-hidden="true" class="grid w-[34px] shrink-0 place-items-center">
          <span class="grid size-6 place-items-center rounded-full [&amp;_svg]:size-[13px] bg-info/10 text-info-on-wash">
          <span class="size-1.5 rounded-full bg-current">
          </span>
          </span>
          </span>
          <span data-slot="comment-event-text" class="text-foreground flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[12.5px]">
          <span class="font-semibold">Jonas Brandt</span>
          <span>changed the status</span>
          </span>
          <time datetime="2026-12-12T10:40:00Z" class="text-muted-foreground ms-auto text-[11px] whitespace-nowrap">10:40</time>
          </div>
          </li>
          </ul>"
        `);
        const plain = markup();
        expect(markup({ entryAttributes: () => undefined, entryLabel: () => undefined })).toBe(
            plain,
        );
        expect(markup({ entryAttributes: () => ({}), entryLabel: () => '' })).toBe(plain);
    });

    describe('the entry functions', () => {
        const comments: CommentThreadEntry[] = [COMMENTS[0]!, EVENT];
        const draw = (props: Props) => at({ comments, ...props });
        const items = (root: ParentNode) => [...root.querySelectorAll('li')];

        it('puts attributes on the item of a comment, an answer and an event', () => {
            const root = draw({
                entryAttributes: ({ entry, answer }: CommentEntryContext) => ({
                    id: `${entry.kind ?? 'comment'}-${entry.id}`,
                    className: answer ? 'rounded-lg ring-2' : undefined,
                    'data-answer': answer,
                    'data-slot': 'mine',
                    'aria-current': answer ? true : undefined,
                }),
            });
            const [comment, answer, event] = items(root);

            expect(items(root).map((item) => item.id)).toEqual([
                'comment-1',
                'comment-11',
                'event-e1',
            ]);
            expect(answer!.className).toBe('rounded-lg ring-2');
            expect(answer!.getAttribute('aria-current')).toBe('true');
            expect(answer!.dataset.answer).toBe('true');
            expect(comment!.hasAttribute('class')).toBe(false);
            expect(comment!.dataset.answer).toBe('false');
            // An event's item has a slot of its own, which wins; a comment's has none.
            expect(event!.dataset.slot).toBe('comment-thread-event');
            expect(comment!.dataset.slot).toBe('mine');
        });

        it('makes each entry it names an article, and leaves the list items alone', () => {
            const root = draw({
                entryLabel: ({ entry, answer }: CommentEntryContext) =>
                    entry.kind === 'event'
                        ? `Event: ${entry.text}`
                        : `${answer ? 'Answer' : 'Comment'} by ${entry.author}`,
            });
            const articles = [...root.querySelectorAll('[role="article"]')];

            expect(articles.map((one) => one.getAttribute('aria-label'))).toEqual([
                'Comment by Rike Steinbach',
                'Answer by Mara Linden',
                'Event: changed the status',
            ]);
            expect(articles.map((one) => one.getAttribute('data-slot'))).toEqual([
                'comment-message',
                'comment-message',
                'comment-event',
            ]);
            expect(items(root).some((item) => item.hasAttribute('role'))).toBe(false);
        });

        it('leaves an entry it returns nothing for as it is', () => {
            const root = draw({
                entryLabel: ({ entry }: CommentEntryContext) =>
                    entry.kind === 'event' ? undefined : entry.author,
            });
            const row = root.querySelector('[data-slot="comment-event"]')!;

            expect(root.querySelectorAll('[role="article"]')).toHaveLength(2);
            expect(row.hasAttribute('role')).toBe(false);
            expect(row.hasAttribute('aria-label')).toBe(false);
        });
    });

    it('draws a thread of comments only exactly as before', () => {
        const root = at();
        expect(root.querySelector('[data-slot="comment-thread-event"]')).toBeNull();
        expect(root.querySelectorAll('[data-slot="comment-thread-list"] > li')).toHaveLength(2);
    });
});
