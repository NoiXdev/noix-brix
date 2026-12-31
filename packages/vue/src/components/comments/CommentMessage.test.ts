import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { toneClasses, type Tone } from '../badge';
import { RICH_MENTION_RULES } from '../prose/contentRules';
import CommentMessage from './CommentMessage.vue';
import { toneInk, type CommentLevel } from './commentLevels';

const LEVELS: CommentLevel[] = [
    { key: 'private', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'public', label: 'Everyone involved', reach: 2, external: true },
];

const at = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
    mount(CommentMessage, { props: { author: 'Mara Linden', ...props }, slots });

/**
 * Whether any of the message's OWN surfaces draws a background. The dot and the level edge are
 * marks and the badges are washed by design, so they are excluded by name; everything else here
 * is structure, and requirement 2 is that structure takes no wash.
 *
 * Wider than `/^(dark:)?bg-/`: that missed `hover:bg-`, `md:bg-` and anything drawn on the body
 * column rather than the root.
 */
const STRUCTURE = [
    'comment-message',
    'comment-body-column',
    'comment-meta-line',
    'comment-body',
    'comment-attachments',
    'comment-actions',
    'comment-answers',
];

const washesAnywhere = (wrapper: ReturnType<typeof mount>): boolean =>
    STRUCTURE.flatMap((slot) => wrapper.findAll(`[data-slot="${slot}"]`)).some((el) =>
        el.classes().some((one) => /(^|:)bg-/.test(one)),
    );

describe('CommentMessage', () => {
    // Fails if: the avatar goes back to a hand-drawn gradient, or loses the round shape that is
    // RecordAvatar's one named exception — "an avatar that stands for a person's account".
    it('draws the account avatar as the round RecordAvatar with derived initials', () => {
        const avatar = at().get('[data-slot="record-avatar"]');

        expect(avatar.classes()).toContain('rounded-full');
        expect(avatar.text()).toBe('ML');
    });

    // Fails if: the caller's own initials stop winning, or a one-word author loses its letter.
    it('takes given initials over derived ones, and copes with one word and with none', () => {
        expect(at({ initials: 'XX' }).get('[data-slot="record-avatar"]').text()).toBe('XX');
        expect(at({ author: 'Mara' }).get('[data-slot="record-avatar"]').text()).toBe('M');
        expect(at({ author: '  ' }).get('[data-slot="record-avatar"]').text()).toBe('?');
        // Three words take the first two, not the first and the last.
        expect(at({ author: 'Mara von Linden' }).get('[data-slot="record-avatar"]').text()).toBe(
            'MV',
        );
    });

    // Fails if: the initials are read before the name again, or a nameless message loses its only name.
    it('hides the avatar beside the author’s name, and keeps it where it is the only name', () => {
        const avatarOf = (props: Record<string, unknown>) =>
            at(props).get('[data-slot="record-avatar"]');

        expect(avatarOf({}).attributes('aria-hidden')).toBe('true');
        expect(avatarOf({ answer: true }).attributes('aria-hidden')).toBe('true');

        for (const author of ['', '  ']) {
            expect(avatarOf({ author, initials: 'ML' }).attributes()).not.toHaveProperty(
                'aria-hidden',
            );
            expect(avatarOf({ author }).attributes()).not.toHaveProperty('aria-hidden');
        }

        const picture = { avatarSrc: 'https://example.invalid/mara.png', initials: 'ML' };
        expect(avatarOf(picture).get('img').attributes('alt')).toBe('');
        expect(
            avatarOf({ ...picture, author: '' })
                .get('img')
                .attributes('alt'),
        ).toBe('ML');
    });

    it('is an article once it is named, beside the role pill', () => {
        const root = at({ label: 'Comment by Mara', role: 'Workshop' });
        expect(root.attributes('role')).toBe('article');
        expect(root.attributes('aria-label')).toBe('Comment by Mara');
        expect(root.get('[data-testid="comment-role"]').text()).toBe('Workshop');

        for (const label of [undefined, '']) {
            expect(at({ label }).attributes()).not.toHaveProperty('role');
            expect(at({ label }).attributes()).not.toHaveProperty('aria-label');
        }
    });

    // Fails if: the two densities collapse into one, or the answer role is folded into the
    // density prop — the record draws them as two axes.
    it('sizes the avatar from the density, and again from the answer role', () => {
        const avatarOf = (props: Record<string, unknown>) =>
            at(props).get('[data-slot="record-avatar"]').classes();

        expect(avatarOf({ density: 'card' })).toContain('size-[34px]');
        expect(avatarOf({ density: 'row' })).toContain('size-[26px]');
        // The answer role shrinks the avatar at the card density too: the record's section 2.
        expect(avatarOf({ density: 'card', answer: true })).toContain('size-[26px]');
        // The size override has to beat RecordAvatar's own h-11 w-11, or nothing moved.
        expect(avatarOf({ density: 'card' })).not.toContain('h-11');
    });

    // Fails if: the body or the author stop following the density.
    it('sizes the author and the body from the density', () => {
        const classesOf = (density: 'card' | 'row', slot: string) =>
            at({ density, body: '<p>b</p>' }).get(`[data-slot="comment-${slot}"]`).classes();

        expect(classesOf('card', 'author')).toContain('text-[13.5px]');
        expect(classesOf('row', 'author')).toContain('text-[12.5px]');
        expect(classesOf('card', 'body')).toContain('text-[13.5px]');
        expect(classesOf('row', 'body')).toContain('text-[12.5px]');
    });

    // Fails if: the dot goes back to --brand-alt, which measured 2.82 in noix dark against the
    // 3:1 a non-text mark needs, or loses the name it has no text to supply.
    it('draws the unread dot in --primary, names it, and draws nothing when read', () => {
        const dot = at({ unread: true }).get('[data-slot="comment-unread"]');

        expect(dot.classes()).toContain('bg-primary');
        expect(dot.attributes('role')).toBe('img');
        expect(dot.attributes('aria-label')).toBe('Unread');
        expect(at().find('[data-slot="comment-unread"]').exists()).toBe(false);
    });

    // Fails if: the level stops being marked by an edge, or the edge's ink stops following the
    // tone, or the message starts taking a wash of its own — the record measured four grounds
    // for that wash and rejected all of them.
    it('marks a level with a 3px edge in the tone’s ink and a badge, and washes nothing', () => {
        const wrapper = at({ level: LEVELS[0], levels: LEVELS });
        const edge = wrapper.get('[data-slot="comment-level-edge"]');

        // The ink is derived from the shipped map, not restated: a copy of the palette inside
        // this component would pass a test that names `text-purple-700` itself.
        expect(edge.classes()).toEqual(
            expect.arrayContaining([
                'w-[3px]',
                'bg-current',
                // Height and side, which nothing pinned: without `inset-y-0` the bar is a
                // zero-height box, and `end-0` puts it on the wrong edge. Both are "a level
                // marking that cannot be seen", the specification's third anti-goal.
                'inset-y-0',
                'start-0',
                ...toneInk('purple').split(/\s+/),
            ]),
        );
        expect(edge.classes()).not.toContain('end-0');
        // Decorative: the badge beside it carries the name.
        expect(edge.attributes('aria-hidden')).toBe('true');

        const badge = wrapper.get('[data-testid="comment-level"]');

        expect(badge.attributes('data-tone')).toBe('purple');
        expect(badge.text()).toContain('My team only');

        expect(washesAnywhere(wrapper)).toBe(false);
    });

    // Fails if: a wash arrives on a path the level case never visits. The next one anyone will
    // try is already written down: the specification's "Not what it looked like" item 1 records
    // one source tinting every unread comment, and the record declines to rule on it.
    it('washes nothing on any path: no level, unread, or a role pill', () => {
        expect(washesAnywhere(at())).toBe(false);
        expect(washesAnywhere(at({ unread: true }))).toBe(false);
        expect(washesAnywhere(at({ role: 'Team', unread: true }))).toBe(false);
        expect(washesAnywhere(at({ level: LEVELS[2], levels: LEVELS }))).toBe(false);
    });

    // Fails if: a message with no level still draws an edge, or reserves its room.
    it('draws no edge and no badge without a level', () => {
        const wrapper = at();

        expect(wrapper.find('[data-slot="comment-level-edge"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="comment-level"]').exists()).toBe(false);
    });

    // Fails if: a declared tone stops winning — the consumer's one hold on the marker's colour.
    it('lets a level’s declared tone reach both the badge and the edge', () => {
        const wrapper = at({ level: { ...LEVELS[0]!, tone: 'red' as Tone }, levels: LEVELS });

        expect(wrapper.get('[data-testid="comment-level"]').attributes('data-tone')).toBe('red');
        expect(wrapper.get('[data-slot="comment-level-edge"]').classes()).toEqual(
            expect.arrayContaining(toneInk('red').split(/\s+/)),
        );
    });

    // Fails if: a semantic tone reaches the badge as a hue, which it is not and which would draw it
    // without a colour, or the edge and the badge stop sharing their ink.
    it('draws a level and a role pill in the warning tone of the theme', () => {
        const wrapper = at({
            level: { ...LEVELS[0]!, tone: 'warning' },
            levels: LEVELS,
            role: 'Team',
            roleTone: 'warning',
        });

        for (const id of ['comment-level', 'comment-role']) {
            const badge = wrapper.get(`[data-testid="${id}"]`);
            expect(badge.attributes('data-tone')).toBe('warning');
            expect(badge.classes()).toEqual(
                expect.arrayContaining(['bg-warning/10', 'text-warning-on-wash']),
            );
        }
        expect(wrapper.get('[data-slot="comment-level-edge"]').classes()).toContain(
            'text-warning-on-wash',
        );
    });

    // Fails if: the edge's ink stops coming from the shipped tone map, so a tone added to Badge
    // leaves an edge with no colour at all. Walks the whole map, not the three the record draws.
    it('draws an edge with ink for every tone the badge map holds', () => {
        for (const tone of Object.keys(toneClasses) as Tone[]) {
            const edge = at({
                level: { key: 'k', label: 'L', reach: 0, tone },
                levels: LEVELS,
            }).get('[data-slot="comment-level-edge"]');

            expect(
                edge.classes().some((one) => /(^|:)text-/.test(one)),
                `no ink for ${tone}`,
            ).toBe(true);
        }
    });

    // Fails if: the role pill stops defaulting to the tone whose figure (5.05 at worst) this family
    // inherits rather than repairs, or stops taking a named tone.
    it('draws the role pill as a neutral badge unless a tone is named', () => {
        expect(
            at({ role: 'Team' }).get('[data-testid="comment-role"]').attributes('data-tone'),
        ).toBe('neutral');
        expect(
            at({ role: 'Team', roleTone: 'teal' })
                .get('[data-testid="comment-role"]')
                .attributes('data-tone'),
        ).toBe('teal');
        expect(at().find('[data-testid="comment-role"]').exists()).toBe(false);
    });

    // Fails if: <time> is drawn without a machine value, which is a timestamp nothing can read.
    it('draws the timestamp as <time> only when it has a machine value', () => {
        const both = at({ timestamp: 'today, 09:12', datetime: '2026-12-02T09:12:00Z' });

        expect(both.get('time').attributes('datetime')).toBe('2026-12-02T09:12:00Z');
        expect(both.get('time').text()).toBe('today, 09:12');

        const textOnly = at({ timestamp: 'today, 09:12' });

        expect(textOnly.find('time').exists()).toBe(false);
        expect(textOnly.get('[data-slot="comment-time"]').text()).toBe('today, 09:12');
        expect(at().find('[data-slot="comment-time"]').exists()).toBe(false);
    });

    // Fails if: the body stops being rendered as markup, which is what both sources hand over.
    it('renders the sanitised body as markup', () => {
        expect(
            at({ body: '<p>first</p><ul><li>second</li></ul>' })
                .get('[data-slot="comment-body"]')
                .html(),
        ).toContain('<li>second</li>');
    });

    // Fails if: the body slot stops replacing the body — the hook an edit-in-place state hangs
    // on, and the reason this family owns no second editor.
    it('lets a slot replace the sanitised body', () => {
        const wrapper = at(
            { body: '<p>stored</p>' },
            { body: '<textarea data-testid="editing" />' },
        );

        expect(wrapper.find('[data-testid="editing"]').exists()).toBe(true);
        expect(wrapper.text()).not.toContain('stored');
    });

    // Fails if: the answers slot leaves the body column, which is where the record's guide line
    // starts — on the parent's text, not on the card.
    it('puts the answers slot inside the body column, with the record’s guide line', () => {
        const wrapper = at({}, { answers: '<li data-testid="answer" />' });
        const answers = wrapper.get('[data-slot="comment-answers"]');

        expect(answers.classes()).toEqual(
            // The logical forms, which is this repository's style (`-start-2`, `rounded-e-[3px]`
            // in nav): the record's `padding-left: 20px` and `border-left` are `ps-5` and
            // `border-s`, 20px at the 16px root nothing here overrides.
            expect.arrayContaining(['border-s', 'border-border', 'ps-5']),
        );
        expect(answers.element.closest('[data-slot="comment-body-column"]')).not.toBeNull();
        expect(at().find('[data-slot="comment-answers"]').exists()).toBe(false);
    });

    // Fails if: the meta and actions slots stop being drawn, or move out of the meta line.
    it('draws the meta slot in the meta line and the actions slot under the body', () => {
        const wrapper = at(
            { body: '<p>b</p>' },
            {
                meta: '<span data-testid="bell" />',
                actions: '<button data-testid="reply" />',
            },
        );

        expect(
            wrapper.get('[data-testid="bell"]').element.closest('[data-slot="comment-meta-line"]'),
        ).not.toBeNull();
        expect(
            wrapper.get('[data-slot="comment-actions"]').find('[data-testid="reply"]').exists(),
        ).toBe(true);
        expect(at().find('[data-slot="comment-actions"]').exists()).toBe(false);
    });

    it('draws attachments between the body and the actions', () => {
        const wrapper = at(
            { body: '<p>b</p>' },
            {
                attachments: '<span data-testid="photo" />',
                actions: '<button data-testid="reply" />',
            },
        );

        const row = wrapper.get('[data-slot="comment-attachments"]');
        expect(row.find('[data-testid="photo"]').exists()).toBe(true);
        expect(row.classes()).toEqual(['mt-[5px]', 'flex', 'flex-wrap', 'gap-2.5']);
        const order = [...wrapper.get('[data-slot="comment-body-column"]').element.children].map(
            (child) => child.getAttribute('data-slot'),
        );
        expect(order).toEqual([
            'comment-meta-line',
            'comment-body',
            'comment-attachments',
            'comment-actions',
        ]);
    });

    it('draws no attachments row when the slot renders nothing', () => {
        const wrapper = at(
            { body: '<p>b</p>' },
            { attachments: '<span v-for="file in []" :key="file">{{ file }}</span>' },
        );
        expect(wrapper.find('[data-slot="comment-attachments"]').exists()).toBe(false);
    });

    it('draws no attachments row when none is given', () => {
        expect(at({ body: '<p>b</p>' }).find('[data-slot="comment-attachments"]').exists()).toBe(
            false,
        );
    });

    // Fails if: the root writes `data-brix-table-density` again. That attribute is the
    // DOCUMENT ROOT's table-density preference (CLAUDE.md invariant 5), and
    // `packages/tokens/src/density.css` keys its table rules on that attribute's values. It
    // used to have one selector testing its mere presence, `[data-brix-table-density]
    // [data-slot='table-cell'] [data-slot='row-actions']`, which now names `compact` and
    // `dense`; while it did, a table cell with row actions placed in any slot of this component
    // lost its row padding on a page whose owner chose the default density. The values written
    // here — `card` and `row` — are not even in that vocabulary.
    it('writes no data-brix-table-density attribute, which belongs to the document root', () => {
        expect(
            at({ density: 'row' }).get('[data-slot="comment-message"]').attributes(),
        ).not.toHaveProperty('data-brix-table-density');
    });

    // Fails if: a composed component's own `data-slot` is overwritten by this family's handle.
    // `Badge` ships `data-slot="badge"` as a styling hook, not only a test hook, and putting
    // `data-slot="comment-role"` on it erased it from the tree.
    it('leaves the badges their own data-slot and takes a testid for itself', () => {
        const wrapper = at({ role: 'Team', level: LEVELS[0], levels: LEVELS });

        expect(wrapper.findAll('[data-slot="badge"]')).toHaveLength(2);
        expect(wrapper.get('[data-testid="comment-role"]').attributes('data-slot')).toBe('badge');
    });

    // Fails if: the registry read is replaced by a literal, or the prop override is dropped.
    // Asserting the English default could not tell those apart, because the literal someone
    // would write is the English default. A German value is the one kind that cannot agree by
    // coincidence — the house pattern, as `NotificationList.test.ts` uses it.
    it('takes the unread name from the registry, and lets a prop override it', () => {
        const german = (props: Record<string, unknown> = {}) =>
            mount(
                defineComponent({
                    setup() {
                        provideUiLabels({ commentsUnread: 'Ungelesen' });
                        return () =>
                            h(CommentMessage, { author: 'Mara Linden', unread: true, ...props });
                    },
                }),
            );

        expect(german().get('[data-slot="comment-unread"]').attributes('aria-label')).toBe(
            'Ungelesen',
        );
        expect(
            german({ unreadLabel: 'Noch nicht gelesen' })
                .get('[data-slot="comment-unread"]')
                .attributes('aria-label'),
        ).toBe('Noch nicht gelesen');
    });

    // Fails if: `levels` stops reaching `levelTone`. Passing only the level itself makes that
    // level both the lowest and the highest reach of a one-element list, so EVERY edge comes back
    // purple — the widest level stops looking like the end of the row — and no case that checks
    // one tone would notice. So all three positions are asserted through one list.
    it('hands the whole level list to the tone fallback, so position decides', () => {
        const inkOf = (level: CommentLevel) =>
            at({ level, levels: LEVELS }).get('[data-slot="comment-level-edge"]').classes();

        expect(inkOf(LEVELS[0]!)).toEqual(expect.arrayContaining(toneInk('purple').split(/\s+/)));
        expect(inkOf(LEVELS[2]!)).toEqual(expect.arrayContaining(toneInk('green').split(/\s+/)));
        expect(inkOf(LEVELS[1]!)).toEqual(expect.arrayContaining(toneInk('blue').split(/\s+/)));
    });

    // Fails if: the room for the edge is reserved on every message, or on none. The edge sits
    // 12px outside the content box, so without the pair it is drawn over the text, and with it
    // unconditionally every message is pulled 12px wider than its neighbours.
    it('reserves room for the edge only under a level', () => {
        const classesOf = (props: Record<string, unknown>) =>
            at(props).get('[data-slot="comment-message"]').classes();

        expect(classesOf({ level: LEVELS[0], levels: LEVELS })).toEqual(
            expect.arrayContaining(['-mx-3', 'px-3']),
        );
        expect(classesOf({})).not.toContain('-mx-3');
        expect(classesOf({})).not.toContain('px-3');
    });

    // Fails if: a figure the approved record measured drifts. Each of these survived every other
    // case in this file, so the claim that "the figures are the record's" rested on nothing.
    it('draws the record’s body figures: the paragraph gap, the list step and the link ink', () => {
        const body = at({ body: '<p>b</p>' }).get('[data-slot="comment-body"]').classes();

        expect(body).toEqual(
            expect.arrayContaining([
                '[&_p]:mb-1.5',
                '[&_p:last-child]:mb-0',
                '[&_ul]:ps-[18px]',
                '[&_ol]:ps-[18px]',
                // The gated pair for ink on a wash of the primary, which is what the record
                // draws. `--primary` is the editor's choice on the other side of posting.
                '[&_a]:text-primary-on-wash',
            ]),
        );
    });

    // Fails if: a sent mention stops reading like the composer's, or leaves the info tone.
    it('draws a mention in the rich editor’s mention utilities, in the info tone', () => {
        const body = at({ body: '<p>b</p>' }).get('[data-slot="comment-body"]').classes();
        expect(body).toEqual(expect.arrayContaining(RICH_MENTION_RULES.split(' ')));
        expect(body).toEqual(
            expect.arrayContaining([
                '[&_[data-type=mention]]:bg-info/10',
                '[&_[data-type=mention]]:text-info-on-wash',
            ]),
        );
    });

    // Fails if: the avatar's two text sizes go, or the level badge loses the record's 6px dot.
    it('draws the record’s avatar text sizes and the badge’s own dot', () => {
        expect(at({ density: 'card' }).get('[data-slot="record-avatar"]').classes()).toContain(
            'text-[12px]',
        );
        expect(at({ density: 'row' }).get('[data-slot="record-avatar"]').classes()).toContain(
            'text-[10.5px]',
        );

        const dot = at({ level: LEVELS[0], levels: LEVELS })
            .get('[data-testid="comment-level"]')
            .find('span');

        expect(dot.exists()).toBe(true);
        expect(dot.classes()).toEqual(expect.arrayContaining(['size-1.5', 'bg-current']));
    });

    // Fails if: the slotted body stops following the density. Only the rendered branch was
    // measured, so the slot branch could lose its size with every case still green.
    it('sizes a slotted body from the density too', () => {
        const classesOf = (density: 'card' | 'row') =>
            mount(CommentMessage, {
                props: { author: 'Mara Linden', density },
                slots: { body: '<span>x</span>' },
            })
                .get('[data-slot="comment-body"]')
                .classes();

        expect(classesOf('card')).toContain('text-[13.5px]');
        expect(classesOf('row')).toContain('text-[12.5px]');
    });

    // Fails if: the default slot goes. The plan promised it beside `#body`, and without it
    // `<CommentMessage>text</CommentMessage>` renders nothing at all — silently.
    it('takes the body as children too, and the named slot wins', () => {
        expect(
            mount(CommentMessage, {
                props: { author: 'Mara Linden' },
                slots: { default: '<span data-testid="children">as children</span>' },
            })
                .get('[data-slot="comment-body"]')
                .text(),
        ).toBe('as children');

        const both = mount(CommentMessage, {
            props: { author: 'Mara Linden' },
            slots: { default: '<span>children</span>', body: '<span>named</span>' },
        });

        expect(both.get('[data-slot="comment-body"]').text()).toBe('named');
    });

    // Fails if: a consumer's class stops reaching the root, or stops winning the merge.
    it('merges a consumer’s class onto the root', () => {
        expect(at({ class: 'gap-8' }).get('[data-slot="comment-message"]').classes()).toContain(
            'gap-8',
        );
        expect(at({ class: 'gap-8' }).get('[data-slot="comment-message"]').classes()).not.toContain(
            'gap-3',
        );
    });
});
