import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { CheckIcon } from '../icon';

export type CheckboxProps = Omit<
    ComponentPropsWithRef<'button'>,
    'defaultValue' | 'onChange' | 'children' | 'value' | 'type' | 'role' | 'aria-checked'
> & {
    // 'indeterminate' is display-only: the box reports `aria-checked="mixed"`, and a press
    // still reports a plain boolean for the caller to interpret.
    value?: boolean | 'indeterminate';
    /** The state the box starts in while it keeps its own; unticked when not given. */
    defaultValue?: boolean | 'indeterminate';
    /** A press: the new state, always a plain boolean (a press on a half-ticked box is `true`). */
    onValueChange?: (value: boolean) => void;
    /** The tick drawn when the box is checked. Defaults to the package's own glyph. */
    check?: ReactNode;
    /** The dash drawn when the box is indeterminate. Defaults to a plain dash. */
    indeterminate?: ReactNode;
};

/**
 * A box a person ticks to turn one option on or off, with an indeterminate state for a partly
 * chosen group.
 */
export function Checkbox({
    value,
    defaultValue,
    onValueChange,
    check,
    indeterminate,
    className,
    ...consumer
}: CheckboxProps) {
    // The library spreads a consumer's props over its own state attributes, so these five never
    // reach it. Deleted rather than filtered by value, so a name passed as `undefined` cannot
    // erase the library's value either.
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of ['role', 'type', 'aria-checked', 'data-state', 'data-disabled'])
        delete rest[name];
    // `aria-required` stays the consumer's, but one passed as `undefined` must not erase the
    // flag the library writes from `required`.
    if (rest['aria-required'] === undefined) delete rest['aria-required'];
    const [model, setModel] = useControllableState<boolean | 'indeterminate'>({
        value,
        defaultValue: defaultValue ?? false,
        onChange: onValueChange as ((next: boolean | 'indeterminate') => void) | undefined,
    });

    return (
        <CheckboxPrimitive.Root
            {...rest}
            data-slot="checkbox"
            checked={model}
            // Whatever the library reports, the caller gets a plain boolean: a press on a
            // half-ticked box is `true`.
            onCheckedChange={(next) => setModel(next === true)}
            className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition',
                'data-[state=checked]:border-primary data-[state=checked]:bg-primary',
                'data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className,
            )}
        >
            <CheckboxPrimitive.Indicator
                data-slot="checkbox-indicator"
                className="text-primary-foreground"
            >
                {model === 'indeterminate'
                    ? (indeterminate ?? (
                          <svg
                              className="h-3.5 w-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              aria-hidden="true"
                              focusable="false"
                          >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12h12" />
                          </svg>
                      ))
                    : (check ?? <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />)}
            </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
    );
}
