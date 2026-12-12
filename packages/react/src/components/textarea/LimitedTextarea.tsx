import { useId } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Textarea, type TextareaProps } from './Textarea';
import { TextLimitCounter } from './TextLimitCounter';
import { textLength, textLimitFieldClass, textLimitState } from './textLimit';

export type LimitedTextareaProps = TextareaProps & {
    /**
     * How many characters the text may have, counted after trimming; `null` for no limit and no
     * counter.
     */
    limit: number | null;
    /** Overrides the label contract's `textLimitReached`. */
    reachedText?: string;
    /** Overrides the label contract's `textLimitOver`; receives the excess. */
    overText?: (excess: number) => string;
    /**
     * The locale the count is grouped in. Left out, the provided language (`UiLanguageProvider`),
     * else the runtime's own locale.
     */
    locale?: string;
};

/**
 * A `Textarea` with a limit it shows but does not enforce: the value stays whole past the
 * limit, so a pasted text is never silently cut, and the field says how far over it is.
 * Props land on the textarea; the counter is wired to it as its description, so the limit is
 * read when the field is focused rather than only when it is crossed.
 */
export function LimitedTextarea({
    value,
    defaultValue,
    onValueChange,
    limit,
    reachedText,
    overText,
    locale,
    className,
    'aria-describedby': describedByProp,
    'aria-invalid': ariaInvalidProp,
    ...rest
}: LimitedTextareaProps) {
    const counterId = useId();
    // The field below is controlled by this one, so the count is of what is shown: a change
    // the parent refuses never reaches it.
    const [current, setCurrent] = useControllableState<string | number>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: (next) => onValueChange?.(String(next)),
    });

    // Trimmed, as the server trims before it measures.
    const count = textLength(String(current).trim());
    const state = textLimitState(count, limit);
    // The host's description first, the counter after it; there is no counter without a limit.
    const describedBy =
        [describedByProp, limit === null ? undefined : counterId].filter(Boolean).join(' ') ||
        undefined;
    // An explicit host value wins, `false` included. Over the limit the value cannot be saved,
    // and unlike an announcement the attribute is still there when someone tabs back.
    const ariaInvalid = ariaInvalidProp ?? (state === 'over' ? 'true' : undefined);
    // Tells the base field its resting fill does not apply: the state's wash replaces it.
    const limitState = state === 'reached' || state === 'over' ? state : undefined;

    return (
        // min-w-0: the textarea sizes to its content, so one long word would widen a grid parent.
        <div className="min-w-0">
            <Textarea
                {...rest}
                aria-describedby={describedBy}
                aria-invalid={ariaInvalid}
                data-limit-state={limitState}
                // Merged into `className` so the host's own classes still win.
                className={cn(textLimitFieldClass(state), className)}
                value={current}
                onValueChange={(next) => setCurrent(next)}
            />
            <TextLimitCounter
                id={counterId}
                count={count}
                limit={limit}
                reachedText={reachedText}
                overText={overText}
                locale={locale}
            />
        </div>
    );
}
