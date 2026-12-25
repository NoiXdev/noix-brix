<script setup lang="ts">
import { COMMENTS_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Badge, type Tone } from '../badge';
import { RecordAvatar } from '../record-avatar';
import { levelTone, toneInk, type CommentLevel } from './commentLevels';
import type { ElementPassThrough } from '../../lib/passThrough';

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
 * **The unread dot is `--primary`.** `--brand-alt` was proposed and measured 2.82 in noix dark
 * and 2.94 in graphite dark, against the 3:1 a non-text mark needs.
 *
 * **It formats no timestamp.** `timestamp` is already formatted and `datetime` is the machine
 * value. Choosing a formatter would choose a locale, a time zone and a relative-time policy for
 * every consumer, and would put a date library where ADR 0014 spent a slice keeping one out.
 *
 * **Editing in place is a slot, not a mode.** The `body` slot replaces the rendered body, so a
 * consumer puts its own editor there and this family owns no second one.
 *
 * @slot default - - The body, written as children; the same place as the `body` slot.
 * @slot meta - - Beside the author and the badges, before the timestamp.
 * @slot body - - Replaces the rendered body, for example with an editor while the comment is
 * edited.
 * @slot attachments - - A row between the body and the actions, for what the message carries (a
 * `FilePreview` for each file). Drawn only when the slot renders something, so a thread's slot
 * draws no row under a comment that carries nothing; it draws no look of its own.
 * @slot actions - - A row of actions under the body.
 * @slot answers - - The answers to this comment, drawn indented under it as list items.
 */
const props = withDefaults(
    defineProps<
        {
            /** Who wrote it. Also the source of the initials, unless `initials` is given. */
            author: string;
            /** One or two letters. Without it the family derives them from `author`. */
            initials?: string;
            /** The author's picture. Null, undefined or empty all mean "no picture". */
            avatarSrc?: string | null;
            // The same contract both of the implementations this family replaces work under.

            /**
             * The body, as HTML. The consumer sanitises it: this family draws what it is given. A
             * consumer that will not hand over HTML uses the `body` slot instead.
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

            /** The role pill's tone. Left out, `Badge`'s own default stands. */
            roleTone?: Tone;
            /** Drawn as a 3px edge in the level's tone, plus a badge carrying its label. */
            level?: CommentLevel;
            /** The list the fallback tone is positioned in; only needed when `level.tone` is absent. */
            levels?: readonly CommentLevel[];
            /**
             * The unread dot's accessible name and tooltip; the contract's `commentsUnread` when not
             * given.
             */
            unreadLabel?: string;
            class?: string;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    { density: 'card' },
);

const labels = useFamilyLabels(COMMENTS_LABELS);

const unreadText = computed(() => props.unreadLabel ?? labels.value.commentsUnread);

/** Two letters from the first two words, one from a single word, `?` from nothing at all. */
const initials = computed(() => {
    if (props.initials !== undefined && props.initials !== '') {
        return props.initials;
    }

    const letters = props.author
        .trim()
        .split(/\s+/)
        .filter((word) => word !== '')
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join('');

    return letters === '' ? '?' : letters;
});

/** The avatar shrinks for the row density and for an answer — two reasons, one size. */
const small = computed(() => props.density === 'row' || props.answer === true);

/**
 * What the body draws for the markup it is handed. The figures are the approved record's: a
 * paragraph gap of 6px at the card density — the record draws 5px at the row density, which
 * `docs/design/README.md` carries as a deviation — lists indented one step with their own
 * markers, and links in
 * `--primary-on-wash`, which is the gated pair for ink on a wash of the primary. A mention
 * (`span[data-type="mention"]`) wears the rich editor's mention utilities, restated, so a
 * composer's text reads the same after it is sent.
 *
 * It is a constant in the script, not a class string in the template, to keep this element's
 * start tag short: it already carries `v-html` and sits inside an eslint block suppression, and a
 * class attribute of this length between the two makes the pair hard to read. That is a
 * legibility reason and nothing more — under the block form, which is what this file uses, how
 * many lines the element spans constrains nothing. (An earlier version of this note claimed
 * `RichEditor` keeps a constant "for the same reason". It does not: `RichEditor` has no `v-html`
 * anywhere, and its own reason is that its class string goes to an element the library owns.)
 */
const BODY_CLASS =
    'text-foreground [&_a]:text-primary-on-wash break-words [&_a]:font-semibold [&_a]:underline [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:ps-[18px] [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:ps-[18px] [&_[data-type=mention]]:bg-info/10 [&_[data-type=mention]]:text-info-on-wash [&_[data-type=mention]]:rounded-md [&_[data-type=mention]]:px-1.5 [&_[data-type=mention]]:py-px [&_[data-type=mention]]:font-semibold [&_[data-type=mention]]:whitespace-nowrap';

/**
 * The timestamp's own classes, one constant for both branches. They were written out twice, once
 * on the `<time>` element and once on the plain `<span>`, which is two places for one figure to
 * drift apart in — and the density assertion touches neither.
 */
const TIME_CLASS = 'text-muted-foreground ms-auto text-[11px] whitespace-nowrap';

const bodySize = computed(() => (props.density === 'row' ? 'text-[12.5px]' : 'text-[13.5px]'));

const tone = computed(() =>
    props.level === undefined ? undefined : levelTone(props.levels ?? [props.level], props.level),
);
</script>

<template>
    <div
        data-testid="comment-message"
        data-slot="comment-message"
        :class="
            cn(
                'relative flex gap-3',
                // Room for the level edge at the message's own left, not at the card's.
                props.level === undefined ? '' : '-mx-3 px-3',
                props.class,
            )
        "
    >
        <span
            v-if="props.level !== undefined && tone !== undefined"
            data-slot="comment-level-edge"
            aria-hidden="true"
            :class="
                cn('absolute inset-y-0 start-0 w-[3px] rounded-e-[3px] bg-current', toneInk(tone))
            "
        />

        <RecordAvatar
            shape="round"
            :src="props.avatarSrc"
            :initials="initials"
            :class="small ? 'size-[26px] text-[10.5px]' : 'size-[34px] text-[12px]'"
        />

        <div data-slot="comment-body-column" class="min-w-0 flex-1">
            <div data-slot="comment-meta-line" class="mb-0.5 flex flex-wrap items-center gap-2">
                <span
                    v-if="props.unread"
                    data-slot="comment-unread"
                    role="img"
                    :aria-label="unreadText"
                    :title="unreadText"
                    class="bg-primary size-2 shrink-0 rounded-full"
                />
                <span
                    data-slot="comment-author"
                    :class="
                        cn('font-bold', props.density === 'row' ? 'text-[12.5px]' : 'text-[13.5px]')
                    "
                    >{{ props.author }}</span
                >
                <Badge
                    v-if="props.role !== undefined"
                    data-testid="comment-role"
                    :hue="props.roleTone"
                    >{{ props.role }}</Badge
                >
                <Badge
                    v-if="props.level !== undefined && tone !== undefined"
                    data-testid="comment-level"
                    :hue="tone"
                >
                    <span class="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
                    {{ props.level.label }}
                </Badge>
                <slot name="meta" />
                <time
                    v-if="props.timestamp !== undefined && props.datetime !== undefined"
                    data-slot="comment-time"
                    :datetime="props.datetime"
                    :class="TIME_CLASS"
                    >{{ props.timestamp }}</time
                >
                <span
                    v-else-if="props.timestamp !== undefined"
                    data-slot="comment-time"
                    :class="TIME_CLASS"
                    >{{ props.timestamp }}</span
                >
            </div>

            <!--
                `#body` is the named form, which is what a thread forwards; the default slot is
                the same door for a consumer writing the body as children. Without the default
                branch `<CommentMessage>text</CommentMessage>` renders nothing at all, silently.
            -->
            <div
                v-if="$slots.body || $slots.default"
                data-slot="comment-body"
                :class="cn('text-foreground break-words', bodySize)"
            >
                <slot name="body"><slot /></slot>
            </div>
            <!--
                eslint-disable vue/no-v-html -- The consumer sanitises the body; this family
                draws what it is given, which is the contract both implementations it replaces
                already work under. The `body` slot is the escape for a consumer that will not
                hand over HTML. The block form is used because an HTML comment cannot sit inside
                a start tag, and Prettier breaks this element's attributes across lines, so
                `eslint-disable-next-line` would reach the wrong one.
            -->
            <div
                v-else-if="props.body !== undefined"
                data-slot="comment-body"
                :class="cn(BODY_CLASS, bodySize)"
                v-html="props.body"
            />
            <!-- eslint-enable vue/no-v-html -->

            <!-- The attachments row is the actions row's shape: spacing and wrapping, no look. -->
            <div
                v-if="hasContent($slots.attachments)"
                data-slot="comment-attachments"
                class="mt-[5px] flex flex-wrap gap-2.5"
            >
                <slot name="attachments" />
            </div>

            <div
                v-if="$slots.actions"
                data-slot="comment-actions"
                class="mt-[5px] flex flex-wrap gap-2.5"
            >
                <slot name="actions" />
            </div>

            <ul
                v-if="$slots.answers"
                data-slot="comment-answers"
                class="border-border mt-3 grid list-none gap-3 border-s ps-5"
            >
                <slot name="answers" />
            </ul>
        </div>
    </div>
</template>
