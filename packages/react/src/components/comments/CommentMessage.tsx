import { COMMENTS_LABELS } from '@noix-dev/brix-core';
import type { ComponentProps, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent, nodeOr } from '../../lib/slotContent';
import { Badge } from '../badge';
import { RecordAvatar } from '../record-avatar';
import {
    levelTone,
    toneBadge,
    toneInk,
    type CommentLevel,
    type CommentTone,
} from './commentLevels';

export type CommentMessageProps = Omit<ComponentProps<'div'>, 'children' | 'role'> & {
    /** Who wrote it. Also the source of the initials, unless `initials` is given. */
    author: string;
    /** One or two letters. Without it the family derives them from `author`. */
    initials?: string;
    /** The author's picture. Null, undefined or empty all mean "no picture". */
    avatarSrc?: string | null;
    // The same contract both of the implementations this family replaces work under.

    /**
     * The body, as HTML. The consumer sanitises it: this family draws what it is given. A
     * consumer that will not hand over HTML uses `bodySlot` (or `children`) instead.
     */
    body?: string;
    /** Already formatted, by the consumer. */
    timestamp?: string;
    /** The machine value for `<time datetime>`. Without it no `<time>` element is drawn. */
    datetime?: string;
    /** `card` for a reading surface, `row` for a dense list; `card` when not given. */
    density?: 'card' | 'row';
    /** The answer role: the smaller avatar, at either density. */
    answer?: boolean;
    /** Draws a dot that marks the comment as not yet read. */
    unread?: boolean;
    /** The role pill's text — the consumer's own word for what the author is. */
    role?: string;
    // This file keeps no second copy of `Badge`'s default.

    /**
     * The role pill's tone: a hue, or `info`, `success`, `warning` or `danger` on the theme's role.
     * Left out, `Badge`'s own default stands.
     */
    roleTone?: CommentTone;
    /** Drawn as a 3px edge in the level's tone, plus a badge carrying its label. */
    level?: CommentLevel;
    /** The list the fallback tone is positioned in; only needed when `level.tone` is absent. */
    levels?: readonly CommentLevel[];
    /**
     * The unread dot's accessible name and tooltip; the contract's `commentsUnread` when not
     * given.
     */
    unreadLabel?: string;
    /**
     * Makes the message an `article` with this accessible name ("Comment by Mara"), so that a
     * screen reader's user can move from message to message. Not given or `''`, the root has no role.
     */
    label?: string;
    /** The body, written as children; the same place as `bodySlot`. */
    children?: ReactNode;
    /** Beside the author and the badges, before the timestamp. */
    meta?: ReactNode;
    /**
     * Replaces the rendered body, for example with an editor while the comment is edited. The
     * Vue family's `body` slot: it takes another name here because `body` is the HTML prop.
     */
    bodySlot?: ReactNode;
    /**
     * A row between the body and the actions, for what the message carries (a `FilePreview` for
     * each file). Drawn only when it holds content, so a thread's render prop draws no row under a
     * comment that carries nothing; it draws no look of its own.
     */
    attachments?: ReactNode;
    /** A row of actions under the body. */
    actions?: ReactNode;
    /** The answers to this comment, drawn indented under it as list items. */
    answers?: ReactNode;
};

/**
 * What the body draws for the markup it is handed. The figures are the approved record's: a
 * paragraph gap of 6px at the card density — the record draws 5px at the row density, which
 * `docs/design/README.md` carries as a deviation — lists indented one step with their own
 * markers, and links in
 * `--primary-on-wash`, which is the gated pair for ink on a wash of the primary. A mention
 * (`span[data-type="mention"]`) wears the rich editor's mention utilities, restated, so a
 * composer's text reads the same after it is sent.
 *
 * It is a constant rather than an attribute string, as in the Vue family, where it keeps the
 * start tag of the element that carries the markup short.
 */
const BODY_CLASS =
    'text-foreground [&_a]:text-primary-on-wash break-words [&_a]:font-semibold [&_a]:underline [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:ps-[18px] [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:ps-[18px] [&_[data-type=mention]]:bg-info/10 [&_[data-type=mention]]:text-info-on-wash [&_[data-type=mention]]:rounded-md [&_[data-type=mention]]:px-1.5 [&_[data-type=mention]]:py-px [&_[data-type=mention]]:font-semibold [&_[data-type=mention]]:whitespace-nowrap';

/**
 * The timestamp's own classes, one constant for both branches. They were written out twice, once
 * on the `<time>` element and once on the plain `<span>`, which is two places for one figure to
 * drift apart in — and the density assertion touches neither.
 */
const TIME_CLASS = 'text-muted-foreground ms-auto text-[11px] whitespace-nowrap';

/** Two letters from the first two words, one from a single word, `?` from nothing at all. */
function initialsOf(author: string, initials: string | undefined): string {
    if (initials !== undefined && initials !== '') {
        return initials;
    }

    const letters = author
        .trim()
        .split(/\s+/)
        .filter((word) => word !== '')
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join('');

    return letters === '' ? '?' : letters;
}

/**
 * One comment: an avatar, who wrote it, an optional level marker, when, the body, and whether it
 * has been read. The atom both of this family's surfaces are built from.
 *
 * **TWO DENSITIES, AND THE ANSWER ROLE IS NOT ONE OF THEM.** `density` is `card` for a reading
 * surface and `row` for a dense list; both ship, because an application that reads and an
 * application that works in a list need different ones and a forced middle fits neither.
 * `answer` is a separate axis: an answer carries the smaller avatar at either density, which is
 * the approved record's own distinction between the two.
 *
 * **THE LEVEL IS A 3px EDGE PLUS A BADGE, AND NEVER A WASH OF THE WHOLE MESSAGE.** That was
 * settled by measurement, not taste. Four grounds were tried for a wash — `--muted`,
 * `--accent-tint` and two washes of the level's own tone — over three themes and both modes, 24
 * readings: none exceeded 1.29 against the card, and every light-mode reading sat between 1.07
 * and 1.18. A surface nobody sees at a glance marks nothing, and a tinted ground would also move
 * the timestamp onto a pairing `badge/index.ts` records at 5.05 at worst (4.34 in kingfisher light before
 * 2026-12-25). The edge
 * reads 5.94 to 9.16 on every ground tried, in both modes, with each mode's own ink.
 *
 * **The figures that involve a fixed-palette tone are browser readings, and no gate can
 * reproduce those.** The level tones are Tailwind's fixed palette, which Tailwind 4 writes in
 * `oklch()`; several of those rungs are outside sRGB, where `packages/tokens/src/contrast.ts`
 * throws rather than clipping, so a `pairs` entry would make the gate throw instead of measure.
 * See `CLAUDE.md`'s invariant 3. The readings over `--muted` and `--accent-tint` are a different
 * case and this caveat does not cover them: both are contract roles the gate does read, in all
 * three themes.
 *
 * **The avatar is hidden from assistive technology**, because the author's name follows it: read
 * aloud, the initials and the name would say the same person twice. A message whose `author` is
 * blank has no name beside the avatar, so there the avatar stays readable, a picture under the
 * `initials` it was given.
 *
 * **`label` makes it an `article`.** The root is a plain element until the caller names it, because
 * an `article` without a name is a stop that says nothing. `role` is not the way there: it is the
 * pill's text.
 *
 * **The unread dot is `--primary`.** `--brand-alt` was proposed and measured 2.82 in noix dark
 * and 2.94 in graphite dark, against the 3:1 a non-text mark needs.
 *
 * **It formats no timestamp.** `timestamp` is already formatted and `datetime` is the machine
 * value. Choosing a formatter would choose a locale, a time zone and a relative-time policy for
 * every consumer, and would put a date library where ADR 0014 spent a slice keeping one out.
 *
 * **THE BODY IS HTML, DRAWN AS GIVEN.** `body` is set through `dangerouslySetInnerHTML` on the
 * body element, where the Vue family uses `v-html` on the same element: nothing here sanitises
 * it, because the consumer does, which is the contract both implementations this family replaces
 * already work under.
 *
 * **Editing in place is a node prop, not a mode.** `bodySlot` replaces the rendered body, so a
 * consumer puts its own editor there and this family owns no second one. It is the Vue family's
 * `body` slot under another name, because `body` is already the HTML prop. `children` is the same
 * place, and `bodySlot` wins over it.
 *
 * Attributes and `className` land on the root.
 */
export function CommentMessage({
    author,
    initials,
    avatarSrc,
    body,
    timestamp,
    datetime,
    density = 'card',
    answer,
    unread,
    role,
    roleTone,
    level,
    levels,
    unreadLabel,
    label,
    children,
    meta,
    bodySlot,
    attachments,
    actions,
    answers,
    className,
    ...rest
}: CommentMessageProps) {
    const labels = useFamilyLabels(COMMENTS_LABELS);
    const unreadText = unreadLabel ?? labels.commentsUnread;
    /** Whether the author's name is drawn beside the avatar, which then says nothing of its own. */
    const named = author.trim() !== '';
    /** The avatar shrinks for the row density and for an answer — two reasons, one size. */
    const small = density === 'row' || answer === true;
    const bodySize = density === 'row' ? 'text-[12.5px]' : 'text-[13.5px]';
    const tone = level === undefined ? undefined : levelTone(levels ?? [level], level);
    const slotted = hasContent(bodySlot) || hasContent(children);

    return (
        <div
            data-testid="comment-message"
            {...rest}
            {...(label ? { role: 'article', 'aria-label': label } : undefined)}
            data-slot="comment-message"
            className={cn(
                'relative flex gap-3',
                // Room for the level edge at the message's own left, not at the card's.
                level === undefined ? '' : '-mx-3 px-3',
                className,
            )}
        >
            {level !== undefined && tone !== undefined ? (
                <span
                    data-slot="comment-level-edge"
                    aria-hidden="true"
                    className={cn(
                        'absolute inset-y-0 start-0 w-[3px] rounded-e-[3px] bg-current',
                        toneInk(tone),
                    )}
                />
            ) : null}

            <RecordAvatar
                shape="round"
                src={avatarSrc}
                initials={initialsOf(author, initials)}
                alt={named ? undefined : initials}
                aria-hidden={named ? 'true' : undefined}
                className={small ? 'size-[26px] text-[10.5px]' : 'size-[34px] text-[12px]'}
            />

            <div data-slot="comment-body-column" className="min-w-0 flex-1">
                <div
                    data-slot="comment-meta-line"
                    className="mb-0.5 flex flex-wrap items-center gap-2"
                >
                    {unread ? (
                        <span
                            data-slot="comment-unread"
                            role="img"
                            aria-label={unreadText}
                            title={unreadText}
                            className="bg-primary size-2 shrink-0 rounded-full"
                        />
                    ) : null}
                    <span
                        data-slot="comment-author"
                        className={cn(
                            'font-bold',
                            density === 'row' ? 'text-[12.5px]' : 'text-[13.5px]',
                        )}
                    >
                        {author}
                    </span>
                    {role !== undefined ? (
                        <Badge data-testid="comment-role" {...toneBadge(roleTone)}>
                            {role}
                        </Badge>
                    ) : null}
                    {level !== undefined && tone !== undefined ? (
                        <Badge data-testid="comment-level" {...toneBadge(tone)}>
                            <span
                                className="size-1.5 shrink-0 rounded-full bg-current"
                                aria-hidden="true"
                            />
                            {level.label}
                        </Badge>
                    ) : null}
                    {meta}
                    {timestamp !== undefined && datetime !== undefined ? (
                        <time data-slot="comment-time" dateTime={datetime} className={TIME_CLASS}>
                            {timestamp}
                        </time>
                    ) : timestamp !== undefined ? (
                        <span data-slot="comment-time" className={TIME_CLASS}>
                            {timestamp}
                        </span>
                    ) : null}
                </div>

                {/* `bodySlot` is the named form, which is what a thread forwards; `children` is
                    the same door for a consumer writing the body as children. */}
                {slotted ? (
                    <div
                        data-slot="comment-body"
                        className={cn('text-foreground break-words', bodySize)}
                    >
                        {nodeOr(bodySlot, children)}
                    </div>
                ) : body !== undefined ? (
                    <div
                        data-slot="comment-body"
                        className={cn(BODY_CLASS, bodySize)}
                        // The consumer sanitises the body; this family draws what it is given,
                        // as the Vue family's `v-html` does on the same element.
                        dangerouslySetInnerHTML={{ __html: body }}
                    />
                ) : null}

                {/* The attachments row is the actions row's shape: spacing and wrapping, no look. */}
                {hasContent(attachments) ? (
                    <div
                        data-slot="comment-attachments"
                        className="mt-[5px] flex flex-wrap gap-2.5"
                    >
                        {attachments}
                    </div>
                ) : null}

                {hasContent(actions) ? (
                    <div data-slot="comment-actions" className="mt-[5px] flex flex-wrap gap-2.5">
                        {actions}
                    </div>
                ) : null}

                {hasContent(answers) ? (
                    <ul
                        data-slot="comment-answers"
                        className="border-border mt-3 grid list-none gap-3 border-s ps-5"
                    >
                        {answers}
                    </ul>
                ) : null}
            </div>
        </div>
    );
}
