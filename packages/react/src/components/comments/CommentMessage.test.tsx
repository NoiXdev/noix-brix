import { cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { toneClasses, type Tone } from '../badge';
import { RICH_MENTION_RULES } from '../prose/contentRules';
import { CommentMessage } from './CommentMessage';
import { toneInk, type CommentLevel } from './commentLevels';

/**
 * The Vue suite's cases, case for case. The default slot is `children`; the named slots are the
 * node props `meta`, `actions`, `answers` and `bodySlot` (the Vue `body` slot, renamed because
 * `body` is the HTML prop).
 */

afterEach(() => {
    cleanup();
});

const LEVELS: CommentLevel[] = [
    { key: 'private', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'public', label: 'Everyone involved', reach: 2, external: true },
];

type Props = Partial<ComponentProps<typeof CommentMessage>>;

const at = (props: Props = {}): HTMLElement =>
    render(<CommentMessage author="Mara Linden" {...props} />).container;

const get = (root: ParentNode, selector: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};

const classesOf = (element: Element): string[] => [...element.classList];

/**
 * Whether any of the message's OWN surfaces draws a background. The dot and the level edge are
 * marks and the badges are washed by design, so they are excluded by name; everything else here
 * is structure, and requirement 2 is that structure takes no wash.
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

const washesAnywhere = (root: HTMLElement): boolean =>
    STRUCTURE.flatMap((slot) => [...root.querySelectorAll(`[data-slot="${slot}"]`)]).some((el) =>
        classesOf(el).some((one) => /(^|:)bg-/.test(one)),
    );

describe('CommentMessage', () => {
    // Fails if: the avatar goes back to a hand-drawn gradient, or loses the round shape that is
    // RecordAvatar's one named exception — "an avatar that stands for a person's account".
    it('draws the account avatar as the round RecordAvatar with derived initials', () => {
        const avatar = get(at(), '[data-slot="record-avatar"]');

        expect(classesOf(avatar)).toContain('rounded-full');
        expect(avatar.textContent).toBe('ML');
    });

    // Fails if: the caller's own initials stop winning, or a one-word author loses its letter.
    it('takes given initials over derived ones, and copes with one word and with none', () => {
        const initials = (props: Props) =>
            get(at(props), '[data-slot="record-avatar"]').textContent;

        expect(initials({ initials: 'XX' })).toBe('XX');
        expect(initials({ author: 'Mara' })).toBe('M');
        expect(initials({ author: '  ' })).toBe('?');
        // Three words take the first two, not the first and the last.
        expect(initials({ author: 'Mara von Linden' })).toBe('MV');
    });

    // Fails if: the initials are read before the name again, or a nameless message loses its only name.
    it('hides the avatar beside the author’s name, and keeps it where it is the only name', () => {
        const avatarOf = (props: Props) => get(at(props), '[data-slot="record-avatar"]');

        expect(avatarOf({}).getAttribute('aria-hidden')).toBe('true');
        expect(avatarOf({ answer: true }).getAttribute('aria-hidden')).toBe('true');

        for (const author of ['', '  ']) {
            expect(avatarOf({ author, initials: 'ML' }).hasAttribute('aria-hidden')).toBe(false);
            expect(avatarOf({ author }).hasAttribute('aria-hidden')).toBe(false);
        }

        const picture = { avatarSrc: 'https://example.invalid/mara.png', initials: 'ML' };
        expect(get(avatarOf(picture), 'img').getAttribute('alt')).toBe('');
        expect(get(avatarOf({ ...picture, author: '' }), 'img').getAttribute('alt')).toBe('ML');
    });

    it('is an article once it is named, beside the role pill', () => {
        const rootOf = (props: Props) => get(at(props), '[data-slot="comment-message"]');
        const root = rootOf({ label: 'Comment by Mara', role: 'Workshop' });
        expect(root.getAttribute('role')).toBe('article');
        expect(root.getAttribute('aria-label')).toBe('Comment by Mara');
        expect(get(root, '[data-testid="comment-role"]').textContent).toBe('Workshop');

        for (const label of [undefined, '']) {
            expect(rootOf({ label }).hasAttribute('role')).toBe(false);
            expect(rootOf({ label }).hasAttribute('aria-label')).toBe(false);
        }
        // Without a label a caller's own `aria-label` is still handed on.
        expect(rootOf({ 'aria-label': 'Mine' }).getAttribute('aria-label')).toBe('Mine');
    });

    // Fails if: the two densities collapse into one, or the answer role is folded into the
    // density prop — the record draws them as two axes.
    it('sizes the avatar from the density, and again from the answer role', () => {
        const avatarOf = (props: Props) => classesOf(get(at(props), '[data-slot="record-avatar"]'));

        expect(avatarOf({ density: 'card' })).toContain('size-[34px]');
        expect(avatarOf({ density: 'row' })).toContain('size-[26px]');
        // The answer role shrinks the avatar at the card density too: the record's section 2.
        expect(avatarOf({ density: 'card', answer: true })).toContain('size-[26px]');
        // The size override has to beat RecordAvatar's own h-11 w-11, or nothing moved.
        expect(avatarOf({ density: 'card' })).not.toContain('h-11');
    });

    // Fails if: the body or the author stop following the density.
    it('sizes the author and the body from the density', () => {
        const of = (density: 'card' | 'row', slot: string) =>
            classesOf(get(at({ density, body: '<p>b</p>' }), `[data-slot="comment-${slot}"]`));

        expect(of('card', 'author')).toContain('text-[13.5px]');
        expect(of('row', 'author')).toContain('text-[12.5px]');
        expect(of('card', 'body')).toContain('text-[13.5px]');
        expect(of('row', 'body')).toContain('text-[12.5px]');
    });

    // Fails if: the dot goes back to --brand-alt, which measured 2.82 in noix dark against the
    // 3:1 a non-text mark needs, or loses the name it has no text to supply.
    it('draws the unread dot in --primary, names it, and draws nothing when read', () => {
        const dot = get(at({ unread: true }), '[data-slot="comment-unread"]');

        expect(classesOf(dot)).toContain('bg-primary');
        expect(dot.getAttribute('role')).toBe('img');
        expect(dot.getAttribute('aria-label')).toBe('Unread');
        expect(at().querySelector('[data-slot="comment-unread"]')).toBeNull();
    });

    // Fails if: the level stops being marked by an edge, or the edge's ink stops following the
    // tone, or the message starts taking a wash of its own — the record measured four grounds
    // for that wash and rejected all of them.
    it('marks a level with a 3px edge in the tone’s ink and a badge, and washes nothing', () => {
        const root = at({ level: LEVELS[0], levels: LEVELS });
        const edge = get(root, '[data-slot="comment-level-edge"]');

        expect(classesOf(edge)).toEqual(
            expect.arrayContaining([
                'w-[3px]',
                'bg-current',
                'inset-y-0',
                'start-0',
                ...toneInk('purple').split(/\s+/),
            ]),
        );
        expect(classesOf(edge)).not.toContain('end-0');
        // Decorative: the badge beside it carries the name.
        expect(edge.getAttribute('aria-hidden')).toBe('true');

        const badge = get(root, '[data-testid="comment-level"]');

        expect(badge.getAttribute('data-tone')).toBe('purple');
        expect(badge.textContent).toContain('My team only');

        expect(washesAnywhere(root)).toBe(false);
    });

    // Fails if: a wash arrives on a path the level case never visits.
    it('washes nothing on any path: no level, unread, or a role pill', () => {
        expect(washesAnywhere(at())).toBe(false);
        expect(washesAnywhere(at({ unread: true }))).toBe(false);
        expect(washesAnywhere(at({ role: 'Team', unread: true }))).toBe(false);
        expect(washesAnywhere(at({ level: LEVELS[2], levels: LEVELS }))).toBe(false);
    });

    // Fails if: a message with no level still draws an edge, or reserves its room.
    it('draws no edge and no badge without a level', () => {
        const root = at();

        expect(root.querySelector('[data-slot="comment-level-edge"]')).toBeNull();
        expect(root.querySelector('[data-testid="comment-level"]')).toBeNull();
    });

    // Fails if: a declared tone stops winning — the consumer's one hold on the marker's colour.
    it('lets a level’s declared tone reach both the badge and the edge', () => {
        const root = at({ level: { ...LEVELS[0]!, tone: 'red' as Tone }, levels: LEVELS });

        expect(get(root, '[data-testid="comment-level"]').getAttribute('data-tone')).toBe('red');
        expect(classesOf(get(root, '[data-slot="comment-level-edge"]'))).toEqual(
            expect.arrayContaining(toneInk('red').split(/\s+/)),
        );
    });

    // Fails if: a semantic tone reaches the badge as a hue, which it is not and which would draw it
    // without a colour, or the edge and the badge stop sharing their ink.
    it('draws a level and a role pill in the warning tone of the theme', () => {
        const root = at({
            level: { ...LEVELS[0]!, tone: 'warning' },
            levels: LEVELS,
            role: 'Team',
            roleTone: 'warning',
        });

        for (const id of ['comment-level', 'comment-role']) {
            const badge = get(root, `[data-testid="${id}"]`);
            expect(badge.getAttribute('data-tone')).toBe('warning');
            expect(classesOf(badge)).toEqual(
                expect.arrayContaining(['bg-warning/10', 'text-warning-on-wash']),
            );
        }
        expect(classesOf(get(root, '[data-slot="comment-level-edge"]'))).toContain(
            'text-warning-on-wash',
        );
    });

    // Fails if: the edge's ink stops coming from the shipped tone map, so a tone added to Badge
    // leaves an edge with no colour at all. Walks the whole map, not the three the record draws.
    it('draws an edge with ink for every tone the badge map holds', () => {
        for (const tone of Object.keys(toneClasses) as Tone[]) {
            const edge = get(
                at({ level: { key: 'k', label: 'L', reach: 0, tone }, levels: LEVELS }),
                '[data-slot="comment-level-edge"]',
            );

            expect(
                classesOf(edge).some((one) => /(^|:)text-/.test(one)),
                `no ink for ${tone}`,
            ).toBe(true);
            cleanup();
        }
    });

    // Fails if: the role pill stops defaulting to the tone whose figure (5.05 at worst) this family
    // inherits rather than repairs, or stops taking a named tone.
    it('draws the role pill as a neutral badge unless a tone is named', () => {
        expect(
            get(at({ role: 'Team' }), '[data-testid="comment-role"]').getAttribute('data-tone'),
        ).toBe('neutral');
        expect(
            get(
                at({ role: 'Team', roleTone: 'teal' }),
                '[data-testid="comment-role"]',
            ).getAttribute('data-tone'),
        ).toBe('teal');
        expect(at().querySelector('[data-testid="comment-role"]')).toBeNull();
    });

    // Fails if: <time> is drawn without a machine value, which is a timestamp nothing can read.
    it('draws the timestamp as <time> only when it has a machine value', () => {
        const both = at({ timestamp: 'today, 09:12', datetime: '2026-12-02T09:12:00Z' });

        expect(get(both, 'time').getAttribute('datetime')).toBe('2026-12-02T09:12:00Z');
        expect(get(both, 'time').textContent).toBe('today, 09:12');

        const textOnly = at({ timestamp: 'today, 09:12' });

        expect(textOnly.querySelector('time')).toBeNull();
        expect(get(textOnly, '[data-slot="comment-time"]').textContent).toBe('today, 09:12');
        expect(at().querySelector('[data-slot="comment-time"]')).toBeNull();
    });

    // Fails if: the body stops being rendered as markup, which is what both sources hand over.
    it('renders the sanitised body as markup', () => {
        expect(
            get(at({ body: '<p>first</p><ul><li>second</li></ul>' }), '[data-slot="comment-body"]')
                .innerHTML,
        ).toContain('<li>second</li>');
    });

    // Fails if: the body stops being drawn exactly as given. The family sanitises nothing, which
    // is the Vue family's `v-html` contract; a port that escaped the markup, or stripped an
    // attribute, would draw a different comment from the Vue one for the same HTML.
    it('draws the given markup unchanged, sanitising nothing', () => {
        const html = '<p>See <a href="https://example.invalid/hub" title="hub">the hub</a></p>';

        expect(get(at({ body: html }), '[data-slot="comment-body"]').innerHTML).toBe(html);
    });

    // Fails if: the body slot stops replacing the body — the hook an edit-in-place state hangs
    // on, and the reason this family owns no second editor.
    it('lets bodySlot replace the sanitised body', () => {
        const root = at({ body: '<p>stored</p>', bodySlot: <textarea data-testid="editing" /> });

        expect(root.querySelector('[data-testid="editing"]')).not.toBeNull();
        expect(root.textContent).not.toContain('stored');
    });

    // Fails if: the answers leave the body column, which is where the record's guide line
    // starts — on the parent's text, not on the card.
    it('puts the answers inside the body column, with the record’s guide line', () => {
        const root = at({ answers: <li data-testid="answer" /> });
        const answers = get(root, '[data-slot="comment-answers"]');

        expect(classesOf(answers)).toEqual(
            expect.arrayContaining(['border-s', 'border-border', 'ps-5']),
        );
        expect(answers.closest('[data-slot="comment-body-column"]')).not.toBeNull();
        expect(at().querySelector('[data-slot="comment-answers"]')).toBeNull();
    });

    // Fails if: the meta and actions regions stop being drawn, or move out of the meta line.
    it('draws meta in the meta line and actions under the body', () => {
        const root = at({
            body: '<p>b</p>',
            meta: <span data-testid="bell" />,
            actions: <button type="button" data-testid="reply" />,
        });

        expect(
            get(root, '[data-testid="bell"]').closest('[data-slot="comment-meta-line"]'),
        ).not.toBeNull();
        expect(
            get(root, '[data-slot="comment-actions"]').querySelector('[data-testid="reply"]'),
        ).not.toBeNull();
        expect(at().querySelector('[data-slot="comment-actions"]')).toBeNull();
    });

    // Fails if: the attachments row moves out of its place between the body and the actions.
    it('draws attachments between the body and the actions', () => {
        const root = at({
            body: '<p>b</p>',
            attachments: <span data-testid="photo" />,
            actions: <button type="button" data-testid="reply" />,
        });

        const row = get(root, '[data-slot="comment-attachments"]');
        expect(row.querySelector('[data-testid="photo"]')).not.toBeNull();
        expect(row.className).toBe('mt-[5px] flex flex-wrap gap-2.5');
        const order = [...get(root, '[data-slot="comment-body-column"]').children].map((child) =>
            child.getAttribute('data-slot'),
        );
        expect(order).toEqual([
            'comment-meta-line',
            'comment-body',
            'comment-attachments',
            'comment-actions',
        ]);
    });

    it('draws no attachments row when what it is given draws nothing', () => {
        const none: string[] = [];
        const root = at({
            body: '<p>b</p>',
            attachments: none.map((file) => <i key={file}>{file}</i>),
        });
        expect(root.querySelector('[data-slot="comment-attachments"]')).toBeNull();
    });

    it('draws no attachments row when none is given', () => {
        expect(
            at({ body: '<p>b</p>' }).querySelector('[data-slot="comment-attachments"]'),
        ).toBeNull();
    });

    // Fails if: the root writes `data-brix-table-density` again. That attribute is the
    // DOCUMENT ROOT's table-density preference (CLAUDE.md invariant 5).
    it('writes no data-brix-table-density attribute, which belongs to the document root', () => {
        expect(
            get(at({ density: 'row' }), '[data-slot="comment-message"]').hasAttribute(
                'data-brix-table-density',
            ),
        ).toBe(false);
    });

    // Fails if: a composed component's own `data-slot` is overwritten by this family's handle.
    it('leaves the badges their own data-slot and takes a testid for itself', () => {
        const root = at({ role: 'Team', level: LEVELS[0], levels: LEVELS });

        expect(root.querySelectorAll('[data-slot="badge"]')).toHaveLength(2);
        expect(get(root, '[data-testid="comment-role"]').getAttribute('data-slot')).toBe('badge');
    });

    // Fails if: the registry read is replaced by a literal, or the prop override is dropped. A
    // German value is the one kind that cannot agree with a hard-coded English one by coincidence.
    it('takes the unread name from the registry, and lets a prop override it', () => {
        const german = (props: Props = {}) =>
            render(
                <UiLabelsProvider labels={{ commentsUnread: 'Ungelesen' }}>
                    <CommentMessage author="Mara Linden" unread {...props} />
                </UiLabelsProvider>,
            ).container;

        expect(get(german(), '[data-slot="comment-unread"]').getAttribute('aria-label')).toBe(
            'Ungelesen',
        );
        expect(
            get(
                german({ unreadLabel: 'Noch nicht gelesen' }),
                '[data-slot="comment-unread"]',
            ).getAttribute('aria-label'),
        ).toBe('Noch nicht gelesen');
    });

    // Fails if: `levels` stops reaching `levelTone`, so every edge comes back purple.
    it('hands the whole level list to the tone fallback, so position decides', () => {
        const inkOf = (level: CommentLevel) =>
            classesOf(get(at({ level, levels: LEVELS }), '[data-slot="comment-level-edge"]'));

        expect(inkOf(LEVELS[0]!)).toEqual(expect.arrayContaining(toneInk('purple').split(/\s+/)));
        expect(inkOf(LEVELS[2]!)).toEqual(expect.arrayContaining(toneInk('green').split(/\s+/)));
        expect(inkOf(LEVELS[1]!)).toEqual(expect.arrayContaining(toneInk('blue').split(/\s+/)));
    });

    // Fails if: the room for the edge is reserved on every message, or on none.
    it('reserves room for the edge only under a level', () => {
        const rootClasses = (props: Props) =>
            classesOf(get(at(props), '[data-slot="comment-message"]'));

        expect(rootClasses({ level: LEVELS[0], levels: LEVELS })).toEqual(
            expect.arrayContaining(['-mx-3', 'px-3']),
        );
        expect(rootClasses({})).not.toContain('-mx-3');
        expect(rootClasses({})).not.toContain('px-3');
    });

    // Fails if: a figure the approved record measured drifts.
    it('draws the record’s body figures: the paragraph gap, the list step and the link ink', () => {
        expect(classesOf(get(at({ body: '<p>b</p>' }), '[data-slot="comment-body"]'))).toEqual(
            expect.arrayContaining([
                '[&_p]:mb-1.5',
                '[&_p:last-child]:mb-0',
                '[&_ul]:ps-[18px]',
                '[&_ol]:ps-[18px]',
                '[&_a]:text-primary-on-wash',
            ]),
        );
    });

    // Fails if: a sent mention stops reading like the composer's, or leaves the info tone.
    it('draws a mention in the rich editor’s mention utilities, in the info tone', () => {
        const body = classesOf(get(at({ body: '<p>b</p>' }), '[data-slot="comment-body"]'));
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
        expect(classesOf(get(at({ density: 'card' }), '[data-slot="record-avatar"]'))).toContain(
            'text-[12px]',
        );
        expect(classesOf(get(at({ density: 'row' }), '[data-slot="record-avatar"]'))).toContain(
            'text-[10.5px]',
        );

        const dot = get(
            get(at({ level: LEVELS[0], levels: LEVELS }), '[data-testid="comment-level"]'),
            'span',
        );

        expect(classesOf(dot)).toEqual(expect.arrayContaining(['size-1.5', 'bg-current']));
    });

    // Fails if: the slotted body stops following the density.
    it('sizes a slotted body from the density too', () => {
        const of = (density: 'card' | 'row') =>
            classesOf(get(at({ density, bodySlot: <span>x</span> }), '[data-slot="comment-body"]'));

        expect(of('card')).toContain('text-[13.5px]');
        expect(of('row')).toContain('text-[12.5px]');
    });

    // Fails if: `children` goes. Without it `<CommentMessage>text</CommentMessage>` renders
    // nothing at all — silently.
    it('takes the body as children too, and bodySlot wins', () => {
        expect(
            get(
                at({ children: <span data-testid="children">as children</span> }),
                '[data-slot="comment-body"]',
            ).textContent,
        ).toBe('as children');

        expect(
            get(
                at({ children: <span>children</span>, bodySlot: <span>named</span> }),
                '[data-slot="comment-body"]',
            ).textContent,
        ).toBe('named');
    });

    // Fails if: a consumer's class stops reaching the root, or stops winning the merge.
    it('merges a consumer’s className onto the root', () => {
        const root = get(at({ className: 'gap-8' }), '[data-slot="comment-message"]');

        expect(classesOf(root)).toContain('gap-8');
        expect(classesOf(root)).not.toContain('gap-3');
    });
});
