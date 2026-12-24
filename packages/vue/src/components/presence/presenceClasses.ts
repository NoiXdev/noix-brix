/**
 * One constant per part of the presence family. The other package holds the same strings in its
 * own `presenceClasses.ts`, and `pnpm parity:check` fails on a difference.
 *
 * The geometry is the approved page's (`docs/design/stage-9-presence.html`, P1 B, P3 A, P5 B),
 * at four sizes: a 22, 28, 34 or 44px face with an 8, 10, 12 or 14px badge, and a 1.5px gap round
 * the badge at 22px and 2px above. The cut-out round the badge, and round the next face in a
 * stack, is a CSS mask written as an arbitrary property, so the whole look is a class string a
 * second package can restate token for token. Each mask has a right-to-left twin, because the
 * badge sits at the end of the face and the next face of a stack comes after it in reading order.
 */

/** The avatar: a box the face fills and the badge sits on. It sets the initials' size. */
export const AVATAR_ROOT = 'relative inline-block shrink-0 align-middle';

/** The avatar's box and its initials' size, at each size. */
export const AVATAR_XS = 'size-[22px] text-[9px]';
export const AVATAR_SM = 'size-7 text-[11px]';
export const AVATAR_MD = 'size-[34px] text-xs';
export const AVATAR_LG = 'size-11 text-sm';

/**
 * The face: `RecordAvatar`'s, round. The initials are `--primary-foreground` at weight 700 on the
 * `--primary` to `--brand-alt` mix, which stops at 65/35 so the ink keeps 4.5:1 or better under the
 * initials (the record avatar's docblock). The picture is laid over the initials, so a picture
 * that fails to load leaves them.
 */
export const AVATAR_FACE =
    'relative grid size-full place-items-center overflow-hidden rounded-full bg-[linear-gradient(135deg,var(--primary),color-mix(in_oklab,var(--primary)_65%,var(--brand-alt)))] font-bold leading-none text-primary-foreground';

/** The picture, over the initials. */
export const AVATAR_PICTURE = 'absolute inset-0 size-full object-cover';

/**
 * The face cut out round the badge: transparent inside the badge's radius plus the gap, opaque
 * half a pixel further out, centred on the badge at the bottom end.
 */
export const AVATAR_CUT_XS =
    '[mask:radial-gradient(circle_at_calc(100%_-_4px)_calc(100%_-_4px),transparent_5.5px,black_6px)] rtl:[mask:radial-gradient(circle_at_4px_calc(100%_-_4px),transparent_5.5px,black_6px)]';
export const AVATAR_CUT_SM =
    '[mask:radial-gradient(circle_at_calc(100%_-_5px)_calc(100%_-_5px),transparent_7px,black_7.5px)] rtl:[mask:radial-gradient(circle_at_5px_calc(100%_-_5px),transparent_7px,black_7.5px)]';
export const AVATAR_CUT_MD =
    '[mask:radial-gradient(circle_at_calc(100%_-_6px)_calc(100%_-_6px),transparent_8px,black_8.5px)] rtl:[mask:radial-gradient(circle_at_6px_calc(100%_-_6px),transparent_8px,black_8.5px)]';
export const AVATAR_CUT_LG =
    '[mask:radial-gradient(circle_at_calc(100%_-_7px)_calc(100%_-_7px),transparent_9px,black_9.5px)] rtl:[mask:radial-gradient(circle_at_7px_calc(100%_-_7px),transparent_9px,black_9.5px)]';

/** The badge: on the face's edge at the bottom end, a glyph centred in it. */
export const AVATAR_BADGE = 'absolute end-0 bottom-0 grid place-items-center rounded-full';

/** The badge at each size: 8, 10, 12 and 14px. */
export const AVATAR_BADGE_XS = 'size-2';
export const AVATAR_BADGE_SM = 'size-2.5';
export const AVATAR_BADGE_MD = 'size-3';
export const AVATAR_BADGE_LG = 'size-3.5';

/** Available: `--success` with its foreground ink, a gated pair, for the tick. */
export const AVATAR_BADGE_SUCCESS = 'bg-success text-success-foreground';

/** Away: `--warning` with its foreground ink, a gated pair, for the clock hands. */
export const AVATAR_BADGE_WARNING = 'bg-warning text-warning-foreground';

/**
 * Busy, in a meeting and do not disturb: a solid `--destructive` with `--destructive-foreground`
 * ink (`--background` where a theme leaves it unbound), the
 * gated pair of the navigation's urgent count, for the centre dot and the bar.
 */
export const AVATAR_BADGE_DANGER = 'bg-destructive text-destructive-foreground';

/** Unknown: the status dot's hollow ring in the secondary ink. */
export const AVATAR_BADGE_HOLLOW =
    'bg-transparent shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]';

/** The glyph inside the badge, 3px under the badge's size; the 8px badge draws none. */
export const AVATAR_GLYPH_SM = 'size-[7px]';
export const AVATAR_GLYPH_MD = 'size-[9px]';
export const AVATAR_GLYPH_LG = 'size-[11px]';

/** The chip: `CHIP_BASE`'s shape on the timer chip's resting ground, the 40% `--muted` wash, set on the middle of a line of text as the page sets it. */
export const PRESENCE_CHIP =
    'inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-muted/40 align-middle px-2.5 py-[3px] text-xs leading-[18px] whitespace-nowrap text-muted-foreground';

/** A titled chip: a tab stop with the recipe's focus ring and its gap. Hover changes nothing. */
export const PRESENCE_CHIP_FOCUS =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The face form: the 20px face sits 3px from the chip's start edge. */
export const PRESENCE_CHIP_WITH_FACE = 'ps-[3px]';

/** The 20px face in the chip, with no badge. */
export const PRESENCE_CHIP_FACE = 'me-px size-5 shrink-0 text-[8.5px]/none';

/** The name in the face form: `CHIP_LABEL`'s truncation, the only part that shrinks. */
export const PRESENCE_CHIP_NAME = 'min-w-0 truncate font-medium text-foreground';

/** The dot between the name and the word, read by nobody. */
export const PRESENCE_CHIP_SEPARATOR = 'shrink-0';

/** The status dot's dot, 7px. Its tone is the badge's tone, through `stateToneDotClasses`. */
export const PRESENCE_CHIP_DOT = 'size-[7px] shrink-0 rounded-full';

/** The face form's dot before the name, drawn only where a table density folds the face. */
export const PRESENCE_CHIP_LEAD_DOT = 'hidden';

/** The state word: never shrinks, at weight 600 in the primary ink. */
export const PRESENCE_CHIP_WORD = 'shrink-0 font-semibold text-foreground';

/** The words of the hidden state, in the chip's muted ink. */
export const PRESENCE_CHIP_HIDDEN_WORD = 'shrink-0';

/** The "until" time, in the chip's muted ink. */
export const PRESENCE_CHIP_UNTIL = 'shrink-0';

/** The pencil of a state set by hand, and the crossed eye of the hidden state: 12px. */
export const PRESENCE_CHIP_GLYPH = 'size-3 shrink-0';

/** "set by hand": read, not printed. */
export const PRESENCE_CHIP_MANUAL = 'sr-only';

/** A stack and the sentence beside it. */
export const AVATAR_GROUP = 'inline-flex items-center gap-2 align-middle text-[13px]';

/** The stack: each face after the first overlaps the one before by 28% of a face. */
export const AVATAR_GROUP_STACK = 'inline-flex items-center';

/** A face after the first, at each size: 28% of 22, 28, 34 and 44px. */
export const AVATAR_GROUP_OVERLAP_XS = '-ms-[6.16px]';
export const AVATAR_GROUP_OVERLAP_SM = '-ms-[7.84px]';
export const AVATAR_GROUP_OVERLAP_MD = '-ms-[9.52px]';
export const AVATAR_GROUP_OVERLAP_LG = '-ms-[12.32px]';

/**
 * A face cut out round the next one, at each size: the next face's centre is 1.22 faces from this
 * one's start, and the cut is its radius plus the gap.
 */
export const AVATAR_GROUP_CUT_XS =
    '[mask:radial-gradient(circle_at_26.84px_50%,transparent_12.5px,black_13px)] rtl:[mask:radial-gradient(circle_at_-4.84px_50%,transparent_12.5px,black_13px)]';
export const AVATAR_GROUP_CUT_SM =
    '[mask:radial-gradient(circle_at_34.16px_50%,transparent_16px,black_16.5px)] rtl:[mask:radial-gradient(circle_at_-6.16px_50%,transparent_16px,black_16.5px)]';
export const AVATAR_GROUP_CUT_MD =
    '[mask:radial-gradient(circle_at_41.48px_50%,transparent_19px,black_19.5px)] rtl:[mask:radial-gradient(circle_at_-7.48px_50%,transparent_19px,black_19.5px)]';
export const AVATAR_GROUP_CUT_LG =
    '[mask:radial-gradient(circle_at_53.68px_50%,transparent_24px,black_24.5px)] rtl:[mask:radial-gradient(circle_at_-9.68px_50%,transparent_24px,black_24.5px)]';

/** The counter: a face of `--muted` with `--foreground` ink, a gated pair. */
export const AVATAR_GROUP_MORE =
    'grid size-full place-items-center rounded-full bg-muted font-bold leading-none text-foreground';

/** The sentence beside the stack, in the muted ink, with the names in the primary ink. */
export const AVATAR_GROUP_SUMMARY = 'text-muted-foreground';
export const AVATAR_GROUP_SUMMARY_NAMES = 'font-semibold text-foreground';

/** The four sizes of a face. */
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

/** `size` if it is one of the four, else `sm`, the default. */
export function avatarSize(size: unknown): AvatarSize {
    return size === 'xs' || size === 'md' || size === 'lg' ? size : 'sm';
}

/** The avatar's box and its initials' size. */
export function avatarBoxClass(size: AvatarSize): string {
    if (size === 'xs') return AVATAR_XS;
    if (size === 'md') return AVATAR_MD;
    if (size === 'lg') return AVATAR_LG;
    return AVATAR_SM;
}

/** The face cut out round the badge. */
export function avatarCutClass(size: AvatarSize): string {
    if (size === 'xs') return AVATAR_CUT_XS;
    if (size === 'md') return AVATAR_CUT_MD;
    if (size === 'lg') return AVATAR_CUT_LG;
    return AVATAR_CUT_SM;
}

/** The badge's size. */
export function avatarBadgeSizeClass(size: AvatarSize): string {
    if (size === 'xs') return AVATAR_BADGE_XS;
    if (size === 'md') return AVATAR_BADGE_MD;
    if (size === 'lg') return AVATAR_BADGE_LG;
    return AVATAR_BADGE_SM;
}

/** The glyph's size inside the badge; the 8px badge draws none. */
export function avatarGlyphClass(size: AvatarSize): string {
    if (size === 'md') return AVATAR_GLYPH_MD;
    if (size === 'lg') return AVATAR_GLYPH_LG;
    return AVATAR_GLYPH_SM;
}

/** The badge's fill and ink for a tone: success, warning, danger, or the hollow ring of neutral. */
export function avatarBadgeToneClass(tone: 'success' | 'warning' | 'danger' | 'neutral'): string {
    if (tone === 'success') return AVATAR_BADGE_SUCCESS;
    if (tone === 'warning') return AVATAR_BADGE_WARNING;
    if (tone === 'danger') return AVATAR_BADGE_DANGER;
    return AVATAR_BADGE_HOLLOW;
}

/** A stacked face's overlap of the one before it. */
export function avatarGroupOverlapClass(size: AvatarSize): string {
    if (size === 'xs') return AVATAR_GROUP_OVERLAP_XS;
    if (size === 'md') return AVATAR_GROUP_OVERLAP_MD;
    if (size === 'lg') return AVATAR_GROUP_OVERLAP_LG;
    return AVATAR_GROUP_OVERLAP_SM;
}

/** A stacked face cut out round the next one. */
export function avatarGroupCutClass(size: AvatarSize): string {
    if (size === 'xs') return AVATAR_GROUP_CUT_XS;
    if (size === 'md') return AVATAR_GROUP_CUT_MD;
    if (size === 'lg') return AVATAR_GROUP_CUT_LG;
    return AVATAR_GROUP_CUT_SM;
}
