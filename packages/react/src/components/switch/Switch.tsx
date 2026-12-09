import type { ComponentPropsWithRef } from 'react';
import { Switch as SwitchPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';

export type SwitchProps = Omit<
    ComponentPropsWithRef<'button'>,
    'defaultValue' | 'onChange' | 'children' | 'value' | 'type' | 'role' | 'aria-checked'
> & {
    /**
     * Whether the switch is on. Give it and the caller owns it; leave it out and the switch keeps
     * its own.
     */
    value?: boolean;
    /** Whether the switch starts on while it keeps its own state. */
    defaultValue?: boolean;
    /** Called with the new state after a press. */
    onValueChange?: (value: boolean) => void;
    /** `sm` draws a smaller track and thumb. */
    size?: 'default' | 'sm';
};

/**
 * An on/off switch for a single boolean setting. Picking items from a list and accepting terms
 * stay checkboxes. Renders `<button role="switch">` with `aria-checked`, `data-state` and
 * `data-disabled`; `id` and any test id land on the button, so a `<label for>` or a wrapping
 * `<label>` names and toggles it, and so does an `aria-label`. A test finds it with
 * `getByRole('switch', { name })`.
 *
 * `SwitchField` is the switch in a row with its label and an optional description.
 *
 * The off track is the switch's only boundary, so it has to clear 3:1 non-text contrast
 * against the card in both modes. That is why it is `muted-foreground` and not `input`: the
 * resting edge of a field is about 1.3:1 in light, which leaves an off switch nearly invisible.
 */
export function Switch({
    value,
    defaultValue,
    onValueChange,
    size = 'default',
    className,
    ...consumer
}: SwitchProps) {
    // The library spreads a consumer's props over its own state attributes, so these never
    // reach it.
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of ['role', 'type', 'aria-checked', 'data-state', 'data-disabled']) {
        delete rest[name];
    }
    // `aria-required` stays the consumer's, but one passed as `undefined` must not erase the
    // flag the library writes from `required`.
    if (rest['aria-required'] === undefined) delete rest['aria-required'];
    const [model, setModel] = useControllableState<boolean>({
        value,
        defaultValue: defaultValue ?? false,
        onChange: onValueChange,
    });

    return (
        <SwitchPrimitive.Root
            {...rest}
            data-slot="switch"
            checked={model}
            onCheckedChange={setModel}
            className={cn(
                'relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-muted-foreground transition-colors',
                'data-[state=checked]:bg-primary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                // `opacity-50` is the recipe's shared disabled fade (CLAUDE.md), not this
                // control's own number.
                'disabled:cursor-not-allowed disabled:opacity-50',
                size === 'sm' ? 'h-4 w-7' : 'h-5 w-9',
                className,
            )}
        >
            <SwitchPrimitive.Thumb
                data-slot="switch-thumb"
                className={cn(
                    'pointer-events-none block rounded-full bg-background shadow transition-transform',
                    'translate-x-0.5 data-[state=checked]:bg-primary-foreground',
                    size === 'sm'
                        ? 'h-3 w-3 data-[state=checked]:translate-x-3.5'
                        : 'h-4 w-4 data-[state=checked]:translate-x-4.5',
                )}
            />
        </SwitchPrimitive.Root>
    );
}
