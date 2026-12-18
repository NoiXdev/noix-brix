/** A small coloured label for a status or a count. */
import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';
import {
    colourToneStyle,
    isColourTone,
    isDerivedTone,
    isPairShaped,
    resolveColourTone,
    warnRejectedPair,
    warnUnknownTone,
} from '../../lib/toneColour';

export { default as Badge } from './Badge.vue';

/**
 * The colour half of every tone — background, text and their dark-mode variants, with no
 * size or shape. `Badge` adds its own shape on top; a chip that sets its own size takes
 * these classes directly instead of spelling out hex values, which is how a chip of that
 * kind otherwise ends up with no dark mode at all.
 *
 * `badgeVariants` is built from this map, so the two can never drift apart.
 *
 * `teal` is the theme's own primary pair — `--primary` as the wash, `--primary-on-wash`
 * as the text — and not a brand rung. A hue that clears WCAG AA on the page does not
 * clear it on a 10% wash of itself, which is why the contract carries a separate
 * on-wash role and gates that pair in every theme: bound to the raw rung this tone
 * measured 2.93 in one of the three shipped themes. One consequence worth knowing: an
 * accent set rebinds `--primary`, so inside `[data-brix-accent]` this tone follows the
 * section's hue — and stays readable, because every accent set restates
 * `--primary-on-wash`.
 *
 * `orange` is where the rung half of that rule is spent, and the only place in
 * `packages/vue/src` where a rung's own ink carries **text** or is carried on. There are six other
 * production sites that bind a rung — `grep -rnE -- '--brand|brand-alt' packages/vue/src`
 * finds them, where a bare `--brand` misses the utilities:
 *
 *   - `../rating/Rating.vue` draws a given star in `text-brand-alt`, which is a rung as ink.
 *     It is a glyph rather than text and clears the 3:1 a graphic needs in all six theme/mode
 *     pairs (3.04 at its floor, kingfisher light), with a shape cue beside the colour; the six
 *     figures and that judgement are in CLAUDE.md's invariant 3, item 1.
 *   - `../record-avatar/RecordAvatar.vue` takes `var(--brand-alt)` as a gradient stop, and its
 *     initials are read on it: `--primary-foreground` on a 65/35 mix of `--primary` and
 *     `--brand-alt`, held at 4.5:1 or better by hand in its docblock and by no entry.
 *     `../input/Input.vue` takes a 4% tint of `--brand` as a shadow; nothing is read on that.
 *   - `../date-picker/CalendarPanel.vue` draws today's day with an inset ring of
 *     `--brand-alt`. A ring, not ink: the day's number is `--foreground`.
 *     `../calendar-view/calendarClasses.ts` draws the same ring on its today cell.
 *   - `../presence/presenceClasses.ts` takes the record avatar's gradient for the presence face,
 *     and its initials are read on it as on the record avatar, by the same hand measurement.
 *
 * The button's gradient and shadows name `--primary`, and the comment above its `brand`
 * variant in `../button/index.ts` says why.
 *
 * `orange` itself draws the second brand ramp on a wash of itself —
 * `--brand-alt-dark` on 10% `--brand-alt` in light,
 * `--brand-alt-light` on 15% in dark — which is rung ink on a rung's wash, the shape the
 * rule exists to forbid. There is no role pair to bind instead: the alternate ramp has
 * rungs only. Nothing catches it either. The eight brand rungs are themselves
 * contract roles, so `portability.test.ts` passes this line by construction — a rung being
 * in the contract is a promise that every theme BINDS it, never a promise that anything is
 * readable on it. Only `pairs` is that promise, and it covers the two `--primary` pairings
 * and nothing else.
 *
 * So it was measured by hand, over `--background`, in all three shipped themes:
 *
 *   light, `--brand-alt-dark` on 10%:   kingfisher 3.40  graphite 6.99  noix 7.84
 *   dark,  `--brand-alt-light` on 15%:  kingfisher 7.38  graphite 7.42  noix 7.13
 *
 * kingfisher's light tone is therefore below AA — the 2.93 failure again, in the ramp that
 * has no role to move to.
 *
 * `neutral` — the tone a badge gets when the caller names none — is the same exposure one
 * step further in, and it took a reviewer rather than a gate to find it. `bg-muted` with
 * `text-muted-foreground` is role on role, so nothing in this repository objects to it, and
 * nothing measures it either: both tokens are names every theme binds, and only `pairs` is
 * a promise about reading one on the other. Measured over `--muted`, same method as above:
 *
 *   light:  kingfisher 4.34  graphite 5.13  noix 5.09
 *   dark:   kingfisher 5.83  graphite 6.21  noix 6.56
 *
 * kingfisher's light default is below AA as well. It is the same open palette decision, held
 * together with the other four in `CLAUDE.md`'s invariant 3 rather than repaired here: the
 * tone is drawn on every list screen, so moving either side of it is a look change across
 * three themes.
 *
 * The `orange` pairing is deliberately NOT in `contract.json`'s `pairs`:
 * added there the gate goes red on exactly that 3.40, and a red gate is not something this
 * repository keeps. It also cannot be expressed there as the shape stands — a pair carries
 * no mode, so the light ink would be measured against the dark wash too, which is a pairing
 * nothing draws. Closing it means a decision across all three themes (a role pair for the
 * alternate ramp, or a darker `--brand-alt-dark`), so it is written down here rather than
 * quietly repaired or quietly left. Do not read it as licence for the next rung pairing.
 */
export const toneClasses = {
    // The default tone, and role on role: 4.34:1 in kingfisher's light mode, below AA and
    // ungated. The note above has the figures for all three themes.
    neutral: 'bg-muted text-muted-foreground',
    gray: 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-white/70',
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    teal: 'bg-primary/10 text-primary-on-wash dark:bg-primary/15 dark:text-primary-on-wash',
    // Rung ink on a rung's wash: the exception the note above measures and explains.
    // 3.40:1 in kingfisher's light mode, which is below AA, and not gated by `pairs`.
    orange: 'bg-brand-alt/10 text-brand-alt-dark dark:bg-brand-alt/15 dark:text-brand-alt-light',
    purple: 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300',
    green: 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
} as const;

/** The eight hue tones, the names of `toneClasses`: labels that are categories rather than states. */
export type Tone = keyof typeof toneClasses;

/**
 * The semantic tones: five states on the theme's roles, drawn the same way by `Badge`, a chip,
 * a callout and a stat tile. `neutral` is the opaque `--muted` under `--foreground`; the other four
 * are each a 10% wash of their role under the role's on-wash ink. All five draw the same in light
 * and dark, and every pairing is a `pairs` entry of `contract.json`, so `pnpm theme:check`
 * measures it over the page, a card and a popover in every theme and mode.
 *
 * - `info` is `--info` and `--info-on-wash`, two optional roles: a theme that binds no info role draws
 *   `--primary` and `--primary-on-wash` in their place, so inside an accent set it follows the
 *   section's hue.
 * - `neutral` is `--foreground` on `--muted`, not the hue tone's `--muted-foreground`. It reads
 *   "no state" and clears 12 to 18:1, where the hue tone reads 4.34 in one theme and mode.
 *
 * The map holds the colour half only, no size or shape, so a family that draws its own shape
 * takes these classes directly. It is deliberately a separate map from `toneClasses`: that one
 * is the hue set and its `neutral` is a different colour.
 */
export const stateToneClasses = {
    neutral: 'bg-muted text-foreground',
    info: 'bg-info/10 text-info-on-wash',
    success: 'bg-success/10 text-success-on-wash',
    warning: 'bg-warning/10 text-warning-on-wash',
    danger: 'bg-destructive/10 text-destructive-on-wash',
} as const;

/** The semantic tones, the names of `stateToneClasses`. */
export type StateTone = keyof typeof stateToneClasses;

/**
 * The fill of a semantic tone's dot: the role itself, at full strength. The label says the state;
 * a dot is held to 3:1 where an `indicators` entry names its site, as the `--info` entries do.
 */
export const stateToneDotClasses = {
    neutral: 'bg-muted-foreground',
    info: 'bg-info',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-destructive',
} as const;

/**
 * The edge of a semantic tone, for a part that draws one (a callout, a chip): 40% of the role, and
 * `--border` for `neutral`, as the approved mockups draw it. Border colour only, so the part says
 * its own width and side. The badge has no edge and does not draw it. The edge is decoration
 * beside an ink that carries the state, so no contract entry holds it to a figure.
 */
export const stateToneEdgeClasses = {
    neutral: 'border-border',
    info: 'border-info/40',
    success: 'border-success/40',
    warning: 'border-warning/40',
    danger: 'border-destructive/40',
} as const;

/**
 * A consumer's own tone: the names of two custom properties, each matching `--` and word
 * characters or hyphens (a pair that does not is ignored, and said once in development: the
 * badge draws as with no `tone`, with no dot and no error), one for the wash's colour and one
 * for the ink on it, for example `{ wash: '--maintenance', ink: '--maintenance-on-wash' }`. It is
 * drawn like a semantic tone, on a 10% wash. The package's gate cannot measure a consumer's roles: the consumer adds the
 * pair to their own run of the exported theme check.
 */
export type CustomTone = { wash: string; ink: string };

/**
 * The classes of a consumer tone. They read two custom properties that `customToneStyle` writes
 * inline, so no class is ever built from a prop (Tailwind compiles only what it can read).
 */
export const customToneClasses = {
    tone: 'bg-(color:--brix-tone-wash)/10 text-(color:--brix-tone-ink)',
    dot: 'bg-(color:--brix-tone-wash)',
} as const;

/** The inline custom properties that feed `customToneClasses` from a consumer's pair. */
export function customToneStyle(tone: CustomTone): Record<string, string> {
    return {
        '--brix-tone-wash': `var(${tone.wash})`,
        '--brix-tone-ink': `var(${tone.ink})`,
    };
}

/** Whether `tone` names two custom properties, which is all a custom pair may carry. */
function isCustomTone(tone: CustomTone): boolean {
    const name = /^--[\w-]+$/;
    return (
        typeof tone.wash === 'string' &&
        typeof tone.ink === 'string' &&
        name.test(tone.wash) &&
        name.test(tone.ink)
    );
}

/** What a part draws of a tone derived ahead: `@noix-dev/brix-tokens/tone`'s `DerivedTone` fits it. */
export interface DerivedToneShape {
    colour: string;
    wash: string;
    light: { ink: string; mark: string };
    dark: { ink: string; mark: string };
}

/**
 * A tone from a colour value (`#fde68a`, `rgb()`, `oklch()`, `oklab()`), or one derived ahead with
 * `toneFromColour` from `@noix-dev/brix-tokens/tone`.
 */
export type ColourTone = { colour: string } | DerivedToneShape;

/** The classes of a colour tone: they read five inline properties `colourToneStyle` writes. */
export const colourToneClasses = {
    tone: 'bg-(color:--brix-tone-wash)/10 text-(color:--brix-tone-ink) dark:text-(color:--brix-tone-ink-dark)',
    dot: 'bg-(color:--brix-tone-mark) dark:bg-(color:--brix-tone-mark-dark)',
} as const;

/**
 * What `Badge`'s `tone` takes: a semantic tone, a consumer's pair, a colour or a tone derived from
 * one, or a hue tone (see `hue`).
 */
export type BadgeTone = StateTone | CustomTone | ColourTone | Exclude<Tone, 'neutral'>;

/**
 * What `Badge` draws for a `tone`: its colour classes, its dot's, its attribute and its style, or
 * `null` for no tone. `null` and `undefined` are no tone. A string that names no tone, a pair that
 * is not two custom property names and a colour the maths refuses are no tone either, and each is
 * said once in development: each falls back to `hue`, with no dot and no error, because a throw
 * while rendering unmounts a React root. Only a map's own names count, so `toString` is not a tone.
 * An object is read in this order: a derived tone (with `light` and `dark`), a pair (with `ink`),
 * a colour (with `colour`).
 */
export function resolveBadgeTone(tone: BadgeTone | null | undefined): {
    name: string;
    classes: string;
    dot: string;
    style: Record<string, string> | undefined;
} | null {
    if (tone === null || tone === undefined) return null;

    if (typeof tone === 'object') {
        if (isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone))) {
            const derived = resolveColourTone(tone, 'Badge');
            if (derived === null) return null;
            return {
                name: 'colour',
                classes: colourToneClasses.tone,
                dot: colourToneClasses.dot,
                style: colourToneStyle(derived),
            };
        }
        if (!isPairShaped(tone)) {
            warnUnknownTone('Badge', tone);
            return null;
        }
        if (!isCustomTone(tone as CustomTone)) {
            warnRejectedPair('Badge', tone);
            return null;
        }
        return {
            name: 'custom',
            classes: customToneClasses.tone,
            dot: customToneClasses.dot,
            style: customToneStyle(tone as CustomTone),
        };
    }

    if (typeof tone !== 'string') {
        warnUnknownTone('Badge', tone);
        return null;
    }

    if (Object.hasOwn(stateToneClasses, tone)) {
        const name = tone as StateTone;

        return {
            name,
            classes: stateToneClasses[name],
            dot: stateToneDotClasses[name],
            style: undefined,
        };
    }

    // A hue name given to `tone`, as the prop took before `hue` existed: still drawn as it was.
    if (Object.hasOwn(toneClasses, tone)) {
        return { name: tone, classes: toneClasses[tone as Tone], dot: '', style: undefined };
    }

    warnUnknownTone('Badge', tone);
    return null;
}

/** The shape of every badge, whatever its colour. */
export const BADGE_SHAPE =
    'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap';

/**
 * The class recipe of `Badge`: call it with a `tone`, one of the keys of `toneClasses` and
 * `neutral` when left out, to give another element a badge's look.
 */
export const badgeVariants = cva(BADGE_SHAPE, {
    variants: { tone: toneClasses },
    defaultVariants: { tone: 'neutral' },
});

export type BadgeVariants = VariantProps<typeof badgeVariants>;
