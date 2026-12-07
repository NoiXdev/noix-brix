import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { StarIcon } from '../icon';

export type RatingProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'role' | 'tabIndex'
> & {
    /** One to `stars`, or `null` for none given yet. */
    value?: number | null;
    /** The rating the field starts on while it keeps its own. */
    defaultValue?: number | null;
    /** Called with the new rating, or `null` when it is cleared. */
    onValueChange?: (value: number | null) => void;
    /** How many stars the row has. */
    stars?: number;
    /** Shows the rating as a static image with no tab stop and no key handler. */
    readonly?: boolean;
    /**
     * A static name for the group. A consumer's own `aria-label` still wins over it; it is
     * the one attribute a consumer may overwrite.
     */
    label?: string;
    /**
     * Overrides the group name; a static `label` still wins. By default the editable slider
     * is named just "Rating" (its score is in `aria-valuetext`) and the read-only image
     * "Rating {current} of {stars}". A name that includes the score makes a screen reader
     * say it twice on the slider.
     */
    groupLabel?: (current: number, stars: number) => string;
    /**
     * Overrides the slider's `aria-valuetext`: "Not rated", or "{current} of {stars}".
     * Wins over `starLabel`, which the chosen star's wording otherwise comes from.
     */
    valueText?: (current: number | null, stars: number) => string;
    /**
     * Overrides the "{value} of {stars}" wording of a star.
     *
     * It reaches a listener through the root's `aria-valuetext`, which is built from it
     * for the chosen star. The `aria-label` it also puts on each star button is a DOM
     * hook and nothing more: ARIA 1.2 marks `slider` "Children Presentational: True", so
     * a conforming screen reader prunes those buttons and never reads their names. The
     * pruning is what this component wants — one tab stop, one announced value — and
     * `aria-hidden="true"` on the buttons says so out loud rather than relying on it.
     */
    starLabel?: (value: number, stars: number) => string;
    /** The star glyph. Replaces the internal star, for a filled and for an empty star alike. */
    icon?: (star: { value: number; filled: boolean }) => ReactNode;
};

/**
 * A row of stars: one to `stars` given, or none yet. Editable it is a single tab stop, a
 * `role="slider"`; the arrow keys step it, Home and End jump to the ends, and the stars
 * inside are for the pointer only (`tabindex="-1"`). `readonly` swaps it for a static
 * `role="img"` with no tab stop and no key handler.
 *
 * Everything a screen reader hears comes from the root. The star buttons inside carry
 * `aria-hidden="true"`, because ARIA 1.2 marks `slider` *Children Presentational: True* and a
 * conforming reader prunes them anyway; the chosen star's wording reaches a listener through
 * the root's `aria-valuetext`, which `starLabel` supplies.
 *
 * A given star is `brand-alt` and a star not yet given is `muted-foreground`, and the two also
 * differ in shape (filled against outline), so the state does not rest on colour alone.
 * "None" is a real state: the value is `null` and the slider reports it as 0 of a 0-to-`stars`
 * range, with `aria-valuetext` "Not rated". It is reachable both ways. Keyboard: ArrowLeft or
 * ArrowDown at one star, Home, Backspace and Delete all clear it (Home is the slider's minimum).
 * Pointer: clicking the star that is already chosen clears it, the usual toggle idiom. Clearing
 * reports `null`.
 *
 * The glyph is the `icon` render function, called once per star with `{ value, filled }`.
 */
export function Rating({
    value,
    defaultValue,
    onValueChange,
    stars = 10,
    readonly = false,
    label,
    groupLabel,
    valueText: valueTextFn,
    starLabel,
    icon,
    className,
    onKeyDown,
    ...rest
}: RatingProps) {
    const [model, setModel] = useControllableState<number | null>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange,
    });

    const current = model ?? 0;
    const range = Array.from({ length: stars }, (_, index) => index + 1);

    const defaultGroupLabel = (n: number, total: number): string =>
        readonly ? `Rating ${n} of ${total}` : 'Rating';
    const defaultValueText = (n: number | null, total: number): string =>
        n === null || n === 0 ? 'Not rated' : `${n} of ${total}`;
    const defaultStarLabel = (n: number, total: number): string => `${n} of ${total}`;

    const starAriaLabel = (n: number): string => (starLabel ?? defaultStarLabel)(n, stars);

    /**
     * What a screen reader actually says, and the only place a star's wording reaches one: the
     * star buttons are pruned (see `starLabel`), so the chosen star's text is routed here. The
     * `valueText` prop still wins, and "none" keeps its own wording rather than asking
     * `starLabel` for a nought.
     */
    const valueText = valueTextFn
        ? valueTextFn(model, stars)
        : current === 0
          ? defaultValueText(null, stars)
          : starAriaLabel(current);

    const ariaLabel = label ?? (groupLabel ?? defaultGroupLabel)(current, stars);

    /** Choosing the star that is already chosen takes the rating back to none. */
    const choose = (n: number): void => {
        if (readonly) {
            return;
        }
        const clamped = Math.min(Math.max(n, 1), stars);
        setModel(clamped === current ? null : clamped);
    };

    /**
     * Steps run from 0 (none) to `stars`. A key that would leave the value where it is says
     * nothing, so walking left on an unrated control stays unrated.
     */
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
        // The consumer's handler runs first; the component's own always runs after it and
        // cannot be vetoed, as in every other ported family.
        onKeyDown?.(event);
        handleOwnKey(event);
    };

    const handleOwnKey = (event: KeyboardEvent<HTMLDivElement>): void => {
        if (event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        let next: number | null = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
            next = current + 1;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
            next = current - 1;
        } else if (event.key === 'Home' || event.key === 'Backspace' || event.key === 'Delete') {
            next = 0;
        } else if (event.key === 'End') {
            next = stars;
        }
        if (next === null) {
            return;
        }
        event.preventDefault();
        const target = Math.min(Math.max(next, 0), stars);
        if (target !== current) {
            setModel(target === 0 ? null : target);
        }
    };

    if (readonly) {
        // Readonly: static stars, no interaction.
        return (
            <div
                onKeyDown={onKeyDown}
                {...rest}
                role="img"
                aria-label={rest['aria-label'] ?? ariaLabel}
                className={cn('inline-flex items-center gap-0.5', className)}
            >
                {range.map((i) => (
                    <span
                        key={i}
                        data-star={i}
                        data-filled={i <= current ? 'true' : 'false'}
                        className={cn(
                            'inline-flex',
                            i <= current ? 'text-brand-alt' : 'text-muted-foreground',
                        )}
                    >
                        {icon ? (
                            icon({ value: i, filled: i <= current })
                        ) : (
                            <StarIcon
                                className="size-3.5"
                                fill={i <= current ? 'currentColor' : 'none'}
                            />
                        )}
                    </span>
                ))}
            </div>
        );
    }

    // Editable: focusable slider + clickable star buttons.
    return (
        <div
            {...rest}
            role="slider"
            tabIndex={0}
            aria-valuenow={current}
            aria-valuetext={valueText}
            aria-valuemin={0}
            aria-valuemax={stars}
            aria-label={rest['aria-label'] ?? ariaLabel}
            className={cn(
                'inline-flex items-center rounded-md',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none',
                className,
            )}
            onKeyDown={handleKeyDown}
        >
            {/* Hidden on purpose, and not as a shortcut. ARIA 1.2 marks `slider` Children
                Presentational: True, so a conforming screen reader prunes these buttons and
                ignores their names whatever this component does; `aria-hidden` makes the pruning
                explicit instead of leaning on it, and the chosen star's wording reaches a
                listener through the root's `aria-valuetext`. `tabindex="-1"` keeps them out of
                the tab order, so nothing focusable is hidden. The `aria-label` stays as a DOM
                hook. */}
            {range.map((i) => (
                <button
                    key={i}
                    type="button"
                    data-star={i}
                    data-filled={i <= current ? 'true' : 'false'}
                    aria-label={starAriaLabel(i)}
                    aria-hidden="true"
                    tabIndex={-1}
                    className={cn(
                        'hover:text-brand-alt inline-flex cursor-pointer p-0.5 transition-colors',
                        i <= current ? 'text-brand-alt' : 'text-muted-foreground',
                    )}
                    onClick={() => choose(i)}
                >
                    {icon ? (
                        icon({ value: i, filled: i <= current })
                    ) : (
                        <StarIcon fill={i <= current ? 'currentColor' : 'none'} />
                    )}
                </button>
            ))}
        </div>
    );
}
