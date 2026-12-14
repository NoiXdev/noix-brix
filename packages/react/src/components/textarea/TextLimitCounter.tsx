import { TEXTAREA_LABELS, createNumberFormat, formatLabel } from '@noix-dev/brix-core';
import { useEffect, useState, type ComponentProps } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { textLimitState } from './textLimit';

export type TextLimitCounterProps = Omit<ComponentProps<'div'>, 'id' | 'children'> & {
    /** How many characters the field holds now. */
    count: number;
    /** How many characters the field may hold; `null` draws nothing. */
    limit: number | null;
    /** Overrides the label contract's `textLimitReached`. */
    reachedText?: string;
    /** Overrides the label contract's `textLimitOver`; receives the excess. */
    overText?: (excess: number) => string;
    // Not `'en-US'` on purpose: this is the family that exists to prove the label contract
    // works, and a consumer who supplies the German catalogue should not get German words
    // beside American digit grouping.

    /**
     * The locale the numbers are grouped in. Left out, the provided language
     * (`UiLanguageProvider`), else `Intl.NumberFormat` takes the runtime's own locale, so the
     * digits follow the reader's language. A tag `Intl` refuses (`en_US`) falls back to the
     * runtime's own too. A caller who wants a fixed grouping names it here.
     */
    locale?: string;
    /** Lands on the root, so a field can name the counter as its description. */
    id?: string;
};

/** How long a spoken message stays in the live region before it is emptied. */
const ANNOUNCEMENT_MS = 4000;

/**
 * The count under a limited field, and what it says at the limit and over it.
 *
 * What a screen reader hears is deliberately not what the page shows. The visible message
 * follows the count: over the limit it names the excess and changes with every keystroke.
 * That is right to look at and wrong to announce, so the message itself is not a live
 * region. A second, visually hidden one speaks only when the state CROSSES a threshold —
 * reaching the limit, going over it — says what the visible message says at that moment,
 * and is emptied again after a few seconds so that nobody browsing the page later finds a
 * stale excess there. A field that mounts already at its limit announces nothing.
 *
 * Every other DOM prop lands on the root, ahead of `id`, `data-testid` and `data-state`, which
 * a consumer cannot replace; `className` is merged and wins a conflict.
 */
export function TextLimitCounter({
    count,
    limit,
    reachedText,
    overText,
    locale,
    id,
    className,
    ...rest
}: TextLimitCounterProps) {
    const labels = useFamilyLabels(TEXTAREA_LABELS);
    const state = textLimitState(count, limit);
    const provided = useUiLanguage();
    const format = (n: number) => createNumberFormat(locale ?? provided).format(n);

    let message = '';
    if (state === 'reached') {
        message = reachedText ?? labels.textLimitReached;
    } else if (state === 'over' && limit !== null) {
        const excess = count - limit;
        message = overText
            ? overText(excess)
            : formatLabel(labels.textLimitOver, { excess: format(excess) });
    }

    // The spoken text is set on the render where the state changes (never on mount), and a
    // timer empties it. Held in state rather than derived, because it outlives the render
    // that crossed the threshold.
    const [previous, setPrevious] = useState(state);
    const [announcement, setAnnouncement] = useState('');
    if (previous !== state) {
        setPrevious(state);
        setAnnouncement(state === 'reached' || state === 'over' ? message : '');
    }

    useEffect(() => {
        if (!announcement) return;
        const timer = setTimeout(() => setAnnouncement(''), ANNOUNCEMENT_MS);
        return () => clearTimeout(timer);
    }, [announcement]);

    if (limit === null) return null;

    return (
        <div
            {...rest}
            id={id}
            data-testid="text-limit-counter"
            data-state={state}
            className={cn(
                'mt-1 flex justify-between gap-2 text-xs text-muted-foreground',
                className,
            )}
        >
            <span
                data-testid="text-limit-message"
                className={cn(
                    state === 'reached' && 'text-warning-on-wash',
                    state === 'over' && 'text-destructive-on-wash',
                )}
            >
                {message}
            </span>
            <span className="sr-only" aria-live="polite" aria-atomic="true">
                {announcement}
            </span>
            <span
                className={cn(
                    'ml-auto shrink-0 whitespace-nowrap tabular-nums',
                    state === 'reached' && 'font-semibold text-warning-on-wash',
                    state === 'over' && 'font-semibold text-destructive-on-wash',
                )}
            >
                {format(count)} / {format(limit)}
            </span>
        </div>
    );
}
