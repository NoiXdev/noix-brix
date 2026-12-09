import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { badgeVariants, BADGE_SHAPE, resolveBadgeTone, type BadgeTone, type Tone } from './index';

// `color` is the span's legacy presentation attribute; leaving it out of the props keeps it from
// being mistaken for a colour of the badge.
export type BadgeProps = Omit<ComponentProps<'span'>, 'color'> & {
    /**
     * The state the badge names: `neutral` (`--foreground` on `--muted`), or `info`, `success`,
     * `warning` and `danger`, each a 10% wash of a theme role under that role's on-wash ink, in
     * both modes, or a consumer's own pair, `{ wash: '--maintenance', ink: '--maintenance-on-wash' }`,
     * the names of two custom properties starting with `--`, drawn as a 10% wash. A pair that is not
     * two such names (a name without `--`, a value with a comma, a non-string) is ignored: the
     * badge then draws as with no `tone`, from `hue`, with no dot and no error. An explicit
     * `tone="neutral"` is this semantic neutral; the earlier neutral look is `hue="neutral"`.
     * The package's gate cannot measure a consumer's pair: add it to your own run of the exported
     * theme check. When both `tone` and `hue` are given, `tone` wins. The hue names a badge took
     * here before `hue` existed still work in `tone`. `null`, and a name that is no tone, draw as
     * with no `tone`.
     */
    tone?: BadgeTone | null;
    /** The hue of a badge that is a category, not a state; `neutral` when neither is given. */
    hue?: Tone;
    /** A 6px dot in the tone's role before the label. It is decoration and only drawn with a `tone`. */
    dot?: boolean;
};

/**
 * A small rounded label for a status or a count. A `tone` says which state it names, on the
 * theme's roles; a `hue` colours a label that is a category rather than a state.
 */
export function Badge({
    tone,
    hue = 'neutral',
    dot = false,
    className,
    style,
    children,
    ...rest
}: BadgeProps) {
    const resolved = resolveBadgeTone(tone);

    return (
        <span
            {...rest}
            data-slot="badge"
            data-tone={resolved ? resolved.name : hue}
            style={resolved?.style ? { ...resolved.style, ...style } : style}
            className={cn(
                resolved ? [BADGE_SHAPE, resolved.classes] : badgeVariants({ tone: hue }),
                className,
            )}
        >
            {dot && resolved && resolved.dot ? (
                <span
                    data-slot="badge-dot"
                    aria-hidden="true"
                    className={cn('size-1.5 shrink-0 rounded-full', resolved.dot)}
                />
            ) : null}
            {children}
        </span>
    );
}
