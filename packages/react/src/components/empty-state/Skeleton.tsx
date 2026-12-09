import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SkeletonProps = Omit<ComponentProps<'span'>, 'children'> & {
    /** `line` is a bar of text, `block` a panel, `circle` an avatar. */
    shape?: 'line' | 'block' | 'circle';
    /** How many lines a `line` draws. Ignored by the other shapes. */
    lines?: number;
    /** A CSS length for the root's width. Unset, the root is as wide as its host. */
    width?: string;
};

/** The most lines one skeleton draws: a finite, sane count whatever the caller passes. */
const MAX_LINES = 20;
function clampLines(lines: number): number {
    return Number.isFinite(lines) ? Math.min(MAX_LINES, Math.max(1, Math.floor(lines))) : 1;
}

const PULSE = 'bg-muted motion-safe:animate-pulse';
const SHAPES = {
    block: 'h-16 rounded-lg',
    circle: 'size-8 rounded-full',
} as const;

/**
 * A placeholder in the shape of what is on its way: `line` (the default) is a bar of text,
 * `block` a panel, `circle` an avatar. It is `--muted` on its host and pulses while motion is
 * allowed (`motion-safe:`, so nothing moves under reduced motion). The tint is deliberately
 * faint, 1.09 to 1.18 against a card: the shape and the pulse say a value is coming, and the
 * pairing is a recorded, unenforced entry in the contract.
 *
 * A `line` is one line box tall (`h-[1lh]`) around a 10px bar, so a skeleton in a table cell takes
 * exactly the height its text will and the row does not shift when the text arrives. `lines`
 * draws several (at most 20; a count that is not a finite number is 1), each after the first at
 * full width and the last at 60%. `width` is a CSS length on the root. Any other size is the
 * caller's `className`, which replaces what it collides with.
 *
 * It is `aria-hidden` always and says nothing. One announcement for a set of them is
 * `SkeletonGroup`'s.
 */
export function Skeleton({
    shape = 'line',
    lines = 1,
    width,
    className,
    style,
    ...rest
}: SkeletonProps) {
    const count = clampLines(lines);
    return (
        <span
            {...rest}
            data-slot="skeleton"
            data-shape={shape}
            aria-hidden="true"
            className={cn('block', shape !== 'line' && [PULSE, SHAPES[shape]], className)}
            style={width ? { ...style, width } : style}
        >
            {shape === 'line' &&
                Array.from({ length: count }, (_, i) => (
                    <span
                        key={i}
                        data-slot="skeleton-line"
                        className="flex h-[1lh] items-center"
                        style={count > 1 && i === count - 1 ? { width: '60%' } : undefined}
                    >
                        <span className={cn('block h-2.5 w-full rounded-[5px]', PULSE)} />
                    </span>
                ))}
        </span>
    );
}
