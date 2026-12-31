import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import CommentThread from './CommentThread.vue';
import { toneInk, type CommentLevel } from './commentLevels';
import type { CommentEvent, CommentNode, CommentThreadEntry } from './commentNode';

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

const at = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
    mount(CommentThread, { props: { comments: COMMENTS, ...props }, slots });

const status = (props: Record<string, unknown> = {}) =>
    mount(CommentThread, { props: { comments: [], ...props } }).get(
        '[data-slot="comment-thread-empty"]',
    );

describe('CommentThread', () => {
    // Fails if: the thread starts drawing a surface of its own. The record puts the head out of
    // scope and the implementation this replaces carries a `flat` prop for the same reason.
    // Wider than the root and wider than `bg-/border/rounded-`: a surface arrives just as easily
    // on the inner list, behind a variant, or as a shadow or a ring.
    it('draws no card: no surface on the thread or on its list, in any variant', () => {
        const wrapper = at();
        const surface = /(^|:)(bg-|border($|-)|rounded($|-)|shadow($|-)|ring($|-)|outline-)/;

        for (const slot of ['comment-thread', 'comment-thread-list']) {
            const el = wrapper.get(`[data-slot="${slot}"]`);

            expect(
                el.classes().filter((one) => surface.test(one)),
                slot,
            ).toEqual([]);
        }
    });

    // Fails if: the root writes `data-brix-table-density` again. That attribute is the
    // DOCUMENT ROOT's table-density preference (CLAUDE.md invariant 5), and `density.css` keys
    // its table rules on that attribute's values. It used to have one selector testing its mere
    // presence, `[data-brix-table-density] [data-slot='table-cell'] [data-slot='row-actions']`,
    // which now names `compact` and `dense`; while it did, a table cell with row actions in any
    // slot of this family lost its row padding on a page whose owner chose the default density.
    it('writes no data-brix-table-density attribute, which belongs to the document root', () => {
        expect(
            at({ density: 'row' }).get('[data-slot="comment-thread"]').attributes(),
        ).not.toHaveProperty('data-brix-table-density');
    });

    describe('the status line', () => {
        // Fails if: the line goes back to being a `v-else` that appears. What a screen reader
        // reliably gets is the TEXT CHANGING while the node stays put, not a new node arriving —
        // `NotificationList`, the nearest sibling with the same four states, records exactly this.
        it('is one node that stays put, named to assistive tech, hidden when there is nothing to say', () => {
            const ready = at().get('[data-slot="comment-thread-empty"]');

            expect(ready.attributes('role')).toBe('status');
            expect(ready.attributes('data-state')).toBe('ready');
            expect(ready.classes()).toContain('sr-only');
            expect(ready.text()).toBe('');
        });

        // Fails if: one empty state is used for all three, losing "your filter is hiding things".
        it('says three different things, and names the state for each', () => {
            expect(status({ loading: true }).attributes('data-state')).toBe('loading');
            expect(status({ loading: true }).text()).toBe('Loading comments');

            expect(status().attributes('data-state')).toBe('empty');
            expect(status().text()).toBe('No comments yet');

            const filtered = at({ levels: LEVELS, filterLevel: 'public' }).get(
                '[data-slot="comment-thread-empty"]',
            );

            expect(filtered.attributes('data-state')).toBe('filtered');
            expect(filtered.text()).toBe('No comments at this level');
            expect(filtered.classes()).not.toContain('sr-only');
        });

        // Fails if: the loading state starts replacing a conversation that is already on screen.
        // A consumer that polls would lose the reader's place on every poll.
        it('keeps the list while loading over comments it already has', () => {
            const wrapper = at({ loading: true });

            expect(wrapper.get('[data-slot="comment-thread-empty"]').attributes('data-state')).toBe(
                'loading',
            );
            expect(wrapper.find('[data-slot="comment-thread-list"]').exists()).toBe(true);
            expect(wrapper.text()).toContain('Rike Steinbach');
        });
    });

    // Fails if: a registry read is replaced by a literal, or a prop override is dropped. Asserting
    // the English default cannot tell those apart, because the literal someone would write IS the
    // English default. German values are the one kind that cannot agree by coincidence.
    it('takes all five strings from the registry, and lets props override them', () => {
        const german = (props: Record<string, unknown> = {}) =>
            mount(
                defineComponent({
                    setup() {
                        provideUiLabels({
                            commentsLoading: 'Kommentare werden geladen',
                            commentsEmpty: 'Noch keine Kommentare',
                            commentsEmptyFiltered: 'Keine Kommentare auf dieser Stufe',
                            commentsAllLevels: 'Alle Stufen',
                            commentsFilterName: 'Kommentare nach Stufe filtern',
                        });
                        return () => h(CommentThread, { comments: [], ...props });
                    },
                }),
            );

        expect(german({ loading: true }).get('[data-slot="comment-thread-empty"]').text()).toBe(
            'Kommentare werden geladen',
        );
        expect(german().get('[data-slot="comment-thread-empty"]').text()).toBe(
            'Noch keine Kommentare',
        );
        expect(
            german({ comments: COMMENTS, levels: LEVELS, filterLevel: 'public' })
                .get('[data-slot="comment-thread-empty"]')
                .text(),
        ).toBe('Keine Kommentare auf dieser Stufe');

        const filter = german({ levels: LEVELS }).get('[data-testid="comment-filter"]');

        // The group has no visible label, so this name is all a screen reader gets for it.
        expect(filter.attributes('aria-label')).toBe('Kommentare nach Stufe filtern');
        expect(filter.findAll('[role="radio"]')[0]!.text()).toBe('Alle Stufen');

        // Each override reaches past the registry.
        expect(
            german({ loading: true, loadingLabel: 'Lädt' })
                .get('[data-slot="comment-thread-empty"]')
                .text(),
        ).toBe('Lädt');
        expect(
            german({ emptyLabel: 'Leer' }).get('[data-slot="comment-thread-empty"]').text(),
        ).toBe('Leer');
        expect(
            german({
                comments: COMMENTS,
                levels: LEVELS,
                filterLevel: 'public',
                emptyFilteredLabel: 'Nichts hier',
            })
                .get('[data-slot="comment-thread-empty"]')
                .text(),
        ).toBe('Nichts hier');
        expect(
            german({ levels: LEVELS, allLevelsLabel: 'Alles' })
                .get('[data-testid="comment-filter"]')
                .findAll('[role="radio"]')[0]!
                .text(),
        ).toBe('Alles');
        expect(
            german({ levels: LEVELS, filterLabel: 'Stufenfilter' })
                .get('[data-testid="comment-filter"]')
                .attributes('aria-label'),
        ).toBe('Stufenfilter');
    });

    // Fails if: the nesting grows a second level, which neither application draws. Counted and
    // named rather than matched as substrings: the whole thread's text for this fixture is
    // "AABB" — avatar initials plus authors — so `toContain('B')` alone is satisfied by an
    // avatar initial, and `not.toContain('C')` would redden on any future copy holding a capital C.
    it('draws one level of answers and no deeper', () => {
        const deep: CommentNode[] = [
            {
                id: 1,
                author: 'Rike',
                answers: [{ id: 2, author: 'Mara', answers: [{ id: 3, author: 'Jonas' }] }],
            },
        ];
        const wrapper = mount(CommentThread, { props: { comments: deep } });

        expect(wrapper.findAll('[data-slot="comment-message"]')).toHaveLength(2);
        expect(wrapper.findAll('[data-slot="comment-author"]').map((one) => one.text())).toEqual([
            'Rike',
            'Mara',
        ]);
    });

    // Fails if: an answer loses the answer role, which is what gives it the smaller avatar.
    it('passes the answer role to an answer and not to its parent', () => {
        const avatars = at({ density: 'card' }).findAll('[data-slot="record-avatar"]');

        expect(avatars[0]!.classes()).toEqual(expect.arrayContaining(['size-[34px]']));
        expect(avatars[1]!.classes()).toEqual(expect.arrayContaining(['size-[26px]']));
    });

    // Fails if: the density stops reaching the list or the messages. Nothing exercised the row
    // density at all, and the only case passing one passed `'card'` — which is the default, so it
    // could not tell a forwarded density from a pinned one.
    it('takes the record’s thread gap from the density, and hands the density to every message', () => {
        const list = (density: 'card' | 'row') =>
            at({ density }).get('[data-slot="comment-thread-list"]').classes();

        expect(list('card')).toContain('gap-3.5');
        expect(list('row')).toContain('gap-2.5');

        // Both the comment and its answer follow it: at the row density the answer is already
        // small, so the author's size is what distinguishes a forwarded density here.
        expect(
            at({ density: 'row' })
                .findAll('[data-slot="comment-author"]')
                .map((one) => one.classes().includes('text-[12.5px]')),
        ).toEqual([true, true, true]);
        expect(
            at({ density: 'card' })
                .findAll('[data-slot="comment-author"]')
                .map((one) => one.classes().includes('text-[13.5px]')),
        ).toEqual([true, true, true]);
    });

    // Fails if: a field of `CommentNode` stops reaching the message. Seven of them were forwarded
    // and unasserted, so a refactor could drop the unread dot and the timestamp from every
    // comment in both applications with the whole suite green.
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
        const wrapper = mount(CommentThread, { props: { comments: [node], levels: LEVELS } });

        expect(wrapper.get('[data-slot="record-avatar"]').text()).toBe('ZZ');
        expect(wrapper.get('[data-slot="comment-body"]').html()).toContain(
            'the chain was slipping',
        );
        expect(wrapper.get('time').attributes('datetime')).toBe('2026-12-02T09:12:00Z');
        expect(wrapper.get('[data-slot="comment-time"]').text()).toBe('today, 09:12');
        expect(wrapper.get('[data-testid="comment-role"]').text()).toBe('Supplier');
        expect(wrapper.get('[data-testid="comment-role"]').attributes('data-tone')).toBe('teal');
        expect(wrapper.find('[data-slot="comment-unread"]').exists()).toBe(true);
        expect(wrapper.get('[data-testid="comment-level"]').text()).toContain('My team only');

        // The avatar source reaches it too: an <img> rather than initials.
        const pictured = mount(CommentThread, {
            props: { comments: [{ ...node, avatarSrc: 'https://example.invalid/rike.png' }] },
        });

        expect(pictured.get('img').attributes('src')).toBe('https://example.invalid/rike.png');
    });

    // Fails if: `levels` stops reaching the message, so `levelTone` sees a one-element list. Every
    // level is then both the lowest and the highest reach of its own list and EVERY marker comes
    // back purple — the widest level stops looking like the end of the row.
    it('hands the level list down, so a marker’s tone follows its position', () => {
        const wrapper = mount(CommentThread, {
            props: {
                comments: LEVELS.map((level, i) => ({ id: i, author: 'A', levelKey: level.key })),
                levels: LEVELS,
            },
        });
        const edges = wrapper.findAll('[data-slot="comment-level-edge"]');

        expect(edges).toHaveLength(3);
        expect(edges[0]!.classes()).toEqual(expect.arrayContaining(toneInk('purple').split(/\s+/)));
        expect(edges[1]!.classes()).toEqual(expect.arrayContaining(toneInk('blue').split(/\s+/)));
        expect(edges[2]!.classes()).toEqual(expect.arrayContaining(toneInk('green').split(/\s+/)));
    });

    describe('the level filter', () => {
        // Fails if: the filter renders for a list it cannot usefully filter (Review Focus 2) — a
        // radio group with one option is a control that cannot be used and says nothing.
        it('is drawn only above one level', () => {
            const has = (levels: CommentLevel[]) =>
                mount(CommentThread, { props: { comments: [], levels } })
                    .find('[data-testid="comment-filter"]')
                    .exists();

            expect(has([])).toBe(false);
            expect(has([LEVELS[0]!])).toBe(false);
            expect(has(LEVELS)).toBe(true);
        });

        // Fails if: the filter stops offering "all", or stops emitting rather than filtering
        // silently, or stops carrying its own test-id prefix.
        it('offers all levels plus one option per level and emits the choice', async () => {
            const wrapper = at({ levels: LEVELS, filterLevel: '' });
            const options = wrapper.get('[data-testid="comment-filter"]').findAll('[role="radio"]');

            expect(options.map((one) => one.text())).toEqual([
                'All levels',
                'My team only',
                'Shared inside',
                'Everyone involved',
            ]);
            expect(options[1]!.attributes('data-testid')).toBe('comment-filter-private');

            await options[1]!.trigger('click');

            expect(wrapper.emitted('update:filterLevel')).toEqual([['private']]);
        });

        // Fails if: `''` stops being reserved. It is the sentinel for "all levels", so a level
        // claiming it produced two options with the same value, BOTH rendering
        // `aria-checked="true"` in one radio group, and choosing the level emitted "all".
        it('leaves out a level that claims the all-levels sentinel', () => {
            const wrapper = mount(CommentThread, {
                props: {
                    comments: [],
                    levels: [{ key: '', label: 'Claims the sentinel', reach: 0 }, ...LEVELS],
                },
            });
            const options = wrapper.get('[data-testid="comment-filter"]').findAll('[role="radio"]');

            expect(options.map((one) => one.text())).not.toContain('Claims the sentinel');
            expect(options.filter((one) => one.attributes('aria-checked') === 'true')).toHaveLength(
                1,
            );
        });

        // Fails if: filtering starts hiding an answer away from the comment it answers — an
        // exchange would then read as though it never happened.
        it('filters top-level comments and keeps every answer with its parent', () => {
            const wrapper = at({ levels: LEVELS, filterLevel: 'private' });

            expect(wrapper.findAll('[data-slot="comment-message"]')).toHaveLength(2);
            expect(wrapper.text()).toContain('Rike Steinbach');
            expect(wrapper.text()).toContain('Mara Linden');

            expect(
                at({ levels: LEVELS, filterLevel: 'shared' }).findAll(
                    '[data-slot="comment-message"]',
                ),
            ).toHaveLength(1);
        });

        // Fails if: a filter hides something it cannot offer to unhide. Below two levels there is
        // no control, so honouring the prop left the reader looking at "No comments at this
        // level" with nothing to press. And a key the consumer no longer declares is not a level,
        // so it means "all" rather than emptying the thread at every level count.
        it('filters only by a declared level, and only where its control is drawn', () => {
            // One declared level, a filter naming it: no control, so nothing is hidden.
            const oneLevel = at({ levels: [LEVELS[0]!], filterLevel: 'private' });

            expect(oneLevel.find('[data-testid="comment-filter"]').exists()).toBe(false);
            expect(oneLevel.findAll('[data-slot="comment-message"]')).toHaveLength(3);
            expect(
                oneLevel.get('[data-slot="comment-thread-empty"]').attributes('data-state'),
            ).toBe('ready');

            // A key the consumer has stopped declaring: the control is drawn, nothing is hidden,
            // and the control honestly reads "All levels".
            const stale = at({ levels: LEVELS, filterLevel: 'a-level-since-removed' });

            expect(stale.findAll('[data-slot="comment-message"]')).toHaveLength(3);
            expect(
                stale
                    .get('[data-testid="comment-filter"]')
                    .findAll('[role="radio"]')[0]!
                    .attributes('aria-checked'),
            ).toBe('true');
        });
    });

    describe('the slots it forwards', () => {
        // Fails if: a scoped slot stops reaching a message, or stops saying which one is an
        // answer. All three are looped: only `#actions` was exercised, so both `#body` and `#meta`
        // could stop being forwarded with every case green.
        it.each(['meta', 'body', 'actions', 'attachments'])(
            'forwards #%s to every message, with the comment and whether it is an answer',
            (slot) => {
                const wrapper = at(
                    {},
                    {
                        // @vue/test-utils names a string slot's scope `params`. Measured: any
                        // other name throws rather than rendering empty, so this discriminates.
                        [slot]: '<i :data-answer="params.answer">{{ params.comment.id }}</i>',
                    },
                );
                const marks = wrapper.findAll('i');

                expect(marks.map((one) => one.attributes('data-answer'))).toEqual([
                    'false',
                    'true',
                    'false',
                ]);
                expect(marks.map((one) => one.text())).toEqual(['1', '11', '2']);
            },
        );

        // Fails if: the thread stands in for a slot the consumer did not give. `CommentMessage`
        // asks `$slots.body`, so an always-present forwarding template makes that true for every
        // message and silently drops every rendered body, and leaves an empty actions row under
        // each one. This is the only arrangement that shows it: a `body` prop and no `body` slot.
        it('does not stand in for a slot the consumer did not give', () => {
            const wrapper = mount(CommentThread, {
                props: { comments: [{ id: 1, author: 'A', body: '<p>kept</p>' }] },
            });

            expect(wrapper.get('[data-slot="comment-body"]').html()).toContain('<p>kept</p>');
            expect(wrapper.find('[data-slot="comment-actions"]').exists()).toBe(false);
            expect(wrapper.find('[data-slot="comment-attachments"]').exists()).toBe(false);
        });

        // Fails if: a message whose slot renders nothing still draws the row. The thread hands
        // the slot to every message, so most of a thread's messages, which carry no file, would
        // each get an empty row and its 5px.
        it('draws an attachments row only for a message the slot draws something for', () => {
            const wrapper = mount(CommentThread, {
                props: {
                    comments: [
                        { id: 1, author: 'A', body: '<p>with</p>' },
                        { id: 2, author: 'B', body: '<p>without</p>' },
                    ],
                },
                slots: {
                    attachments:
                        '<i v-for="file in params.comment.id === 1 ? [\'quote\'] : []" ' +
                        ':key="file" data-testid="file">{{ file }}</i>',
                },
            });

            const rows = wrapper.findAll('[data-slot="comment-attachments"]');
            expect(rows).toHaveLength(1);
            expect(rows[0]!.text()).toBe('quote');
        });

        // Fails if: a consumer giving one slot loses the others' default behaviour.
        it('keeps the rendered body when only #meta is given', () => {
            const wrapper = mount(CommentThread, {
                props: { comments: [{ id: 1, author: 'A', body: '<p>kept</p>' }] },
                slots: { meta: '<i data-testid="bell" />' },
            });

            expect(wrapper.get('[data-slot="comment-body"]').html()).toContain('<p>kept</p>');
            expect(wrapper.find('[data-testid="bell"]').exists()).toBe(true);
        });
    });

    // Fails if: a level key the list no longer holds starts drawing an unmarked marker. The
    // declared key is asserted alongside it, or the case would pass for a thread that drew
    // nothing at all — which is how it passed against an empty stub.
    it('draws no marker for a level key the consumer no longer declares', () => {
        const gone = mount(CommentThread, {
            props: { comments: [{ id: 1, author: 'A', levelKey: 'gone' }], levels: LEVELS },
        });

        expect(gone.findAll('[data-slot="comment-message"]')).toHaveLength(1);
        expect(gone.find('[data-slot="comment-level-edge"]').exists()).toBe(false);

        const declared = mount(CommentThread, {
            props: { comments: [{ id: 1, author: 'A', levelKey: 'private' }], levels: LEVELS },
        });

        expect(declared.find('[data-slot="comment-level-edge"]').exists()).toBe(true);
    });

    // Fails if: either list grows a child that is not a list item. Both are `<ul>`s — the
    // thread's own and the guide-lined one `CommentMessage` draws for answers — so a `<div>` in
    // place of an `<li>` is invalid markup that nothing else here would notice.
    it('fills both lists with list items and nothing else', () => {
        const wrapper = at();

        for (const slot of ['comment-thread-list', 'comment-answers']) {
            const list = wrapper.get(`[data-slot="${slot}"]`);

            expect(list.element.tagName, slot).toBe('UL');
            expect(
                [...list.element.children].map((one) => one.tagName),
                slot,
            ).toEqual([...list.element.children].map(() => 'LI'));
            expect([...list.element.children].length, slot).toBeGreaterThan(0);
        }
    });

    // Fails if: an empty answers array starts drawing the bordered guide line with nothing under
    // it — a rule hanging off a comment that has no answers.
    it('draws no answer list for an empty answers array', () => {
        const wrapper = mount(CommentThread, {
            props: { comments: [{ id: 1, author: 'A', answers: [] }] },
        });

        expect(wrapper.find('[data-slot="comment-answers"]').exists()).toBe(false);
    });

    // Fails if: a consumer's class stops reaching the root, or stops winning the merge. The root
    // has to carry `grid gap-3` for the second half to measure anything.
    it('merges a consumer’s class onto the root', () => {
        expect(at().get('[data-slot="comment-thread"]').classes()).toEqual(
            expect.arrayContaining(['grid', 'gap-3']),
        );

        const root = at({ class: 'gap-8' }).get('[data-slot="comment-thread"]');

        expect(root.classes()).toContain('gap-8');
        expect(root.classes()).not.toContain('gap-3');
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
    const events = (props: Record<string, unknown>, slots: Record<string, unknown> = {}) =>
        mount(CommentThread, { props: { comments: MIXED, ...props }, slots: slots as never });

    it('draws an event as a list item in its place, with an aria-hidden marker and a time', () => {
        const wrapper = events({});
        const items = wrapper.get('[data-slot="comment-thread-list"]').element.children;
        expect(items).toHaveLength(3);
        const event = items[1]!;
        expect(event.tagName).toBe('LI');
        expect(event.getAttribute('data-slot')).toBe('comment-thread-event');
        expect(
            event.querySelector('[data-slot="comment-event-marker"]')!.getAttribute('aria-hidden'),
        ).toBe('true');
        expect(event.querySelector('time')!.getAttribute('datetime')).toBe('2026-12-12T10:40:00Z');
        expect(event.querySelector('[tabindex]')).toBeNull();
        expect(event.querySelector('[role]')).toBeNull();
        expect(event.textContent).toContain('Jonas Brandt');
        expect(event.textContent).toContain('changed the status');
    });

    it('draws the tone marker in the tone, neutral when none is given', () => {
        const wrapper = events({
            comments: [EVENT, { kind: 'event', id: 'e2', text: 'Quote sent' }],
        });
        const marks = wrapper.findAll('[data-slot="comment-event-marker"] > span');
        expect(marks[0]!.classes()).toEqual(
            expect.arrayContaining(['size-6', 'bg-info/10', 'text-info-on-wash']),
        );
        expect(marks[1]!.classes()).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground']),
        );
    });

    it('lets the event slot replace the whole item, and the icon slot the dot', () => {
        const replaced = events(
            {},
            { event: ({ event }: { event: CommentEvent }) => h('b', `custom ${event.id}`) },
        );
        const item = replaced.get('[data-slot="comment-thread-event"]');
        expect(item.text()).toBe('custom e1');
        expect(item.find('[data-slot="comment-event-marker"]').exists()).toBe(false);

        const icon = events(
            {},
            {
                'event-icon': ({ event }: { event: CommentEvent }) =>
                    h('svg', { id: `i-${event.id}` }),
            },
        );
        expect(icon.find('[data-slot="comment-event-marker"] svg#i-e1').exists()).toBe(true);
    });

    it('hides an event of a filtered level only with filterEvents', () => {
        const tagged: CommentEvent = { ...EVENT, levelKey: 'private' };
        const untagged: CommentEvent = { kind: 'event', id: 'e2', text: 'Quote sent' };
        const comments = [COMMENTS[0]!, tagged, untagged, COMMENTS[1]!];
        const count = (props: Record<string, unknown>) =>
            mount(CommentThread, {
                props: { comments, levels: LEVELS, filterLevel: 'shared', ...props },
            }).findAll('[data-slot="comment-thread-event"]').length;
        expect(count({})).toBe(2);
        expect(count({ filterEvents: true })).toBe(1);
        expect(count({ filterEvents: true, filterLevel: 'private' })).toBe(2);
    });

    it('keys a comment and an event that share an id apart', async () => {
        const comment: CommentNode = { id: 5, author: 'Mara Linden' };
        const event: CommentEvent = { kind: 'event', id: 5, text: 'Quote sent' };
        const wrapper = mount(CommentThread, { props: { comments: [comment, event] } });
        const item = () =>
            wrapper.get('[data-slot="comment-thread-list"] > li:not([data-slot])').element;
        const before = item();
        // With one key for both, a reordering patches the comment's item into the event's in place
        // instead of moving it.
        await wrapper.setProps({ comments: [event, comment] });
        expect(item()).toBe(before);
        expect(wrapper.get('[data-slot="comment-thread-list"] > li').attributes('data-slot')).toBe(
            'comment-thread-event',
        );
    });

    it('skips an answer that is an event', () => {
        const comments = [
            { ...COMMENTS[1]!, answers: [EVENT as unknown as CommentNode, COMMENTS[0]!] },
        ];
        const wrapper = mount(CommentThread, { props: { comments } });
        expect(wrapper.findAll('[data-slot="comment-answers"] > li')).toHaveLength(1);
        expect(wrapper.find('[data-slot="comment-thread-event"]').exists()).toBe(false);
    });

    it('is ready with events alone, and says nothing beside them', () => {
        const line = (props: Record<string, unknown>) =>
            mount(CommentThread, { props: { comments: [EVENT], ...props } }).get(
                '[data-slot="comment-thread-empty"]',
            );
        expect(line({}).attributes('data-state')).toBe('ready');
        expect(line({}).text()).toBe('');
        expect(line({}).classes()).toEqual(['sr-only']);
        expect(line({ loading: true }).attributes('data-state')).toBe('loading');
        expect(line({ comments: [], emptyLabel: 'Nothing here' }).text()).toBe('Nothing here');

        const tagged = {
            comments: [{ ...EVENT, levelKey: 'private' }],
            levels: LEVELS,
            filterLevel: 'shared',
        };
        expect(line(tagged).attributes('data-state')).toBe('ready');
        expect(line({ ...tagged, filterEvents: true }).attributes('data-state')).toBe('filtered');
    });

    it('still says that no comment matches the filter beside events', () => {
        const filtered = mount(CommentThread, {
            props: { comments: [COMMENTS[1]!, EVENT], levels: LEVELS, filterLevel: 'public' },
        });
        expect(filtered.get('[data-slot="comment-thread-empty"]').attributes('data-state')).toBe(
            'filtered',
        );
        expect(filtered.find('[data-slot="comment-thread-event"]').exists()).toBe(true);
    });

    it('draws a thread of comments only exactly as before', () => {
        const wrapper = mount(CommentThread, { props: { comments: COMMENTS } });
        expect(wrapper.find('[data-slot="comment-thread-event"]').exists()).toBe(false);
        expect(wrapper.findAll('[data-slot="comment-thread-list"] > li')).toHaveLength(2);
    });
});
