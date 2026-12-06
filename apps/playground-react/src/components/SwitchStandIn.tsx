import type { ComponentProps } from 'react';
import { cn } from '@noix-dev/brix-react';

/**
 * `Switch`, which is not ported yet, as plain markup carrying the Vue family's exact class
 * strings (`packages/vue/src/components/switch/Switch.vue`), so the pages that need one draw what
 * the Vue pages draw. It is the same element the Vue family's headless root renders, a button
 * with `role="switch"`, `aria-checked` and a `data-state` the classes read.
 *
 * It swaps for the family when `Switch` lands, and nothing else uses it.
 */
export function SwitchStandIn({
    checked,
    onCheckedChange,
    size = 'default',
    className,
    ...rest
}: Omit<ComponentProps<'button'>, 'onChange'> & {
    checked: boolean;
    onCheckedChange: (value: boolean) => void;
    size?: 'default' | 'sm';
}) {
    const state = checked ? 'checked' : 'unchecked';

    return (
        <button
            {...rest}
            type="button"
            role="switch"
            aria-checked={checked}
            data-state={state}
            onClick={() => onCheckedChange(!checked)}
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
            <span
                data-state={state}
                className={cn(
                    'pointer-events-none block rounded-full bg-background shadow transition-transform',
                    'translate-x-0.5 data-[state=checked]:bg-primary-foreground',
                    size === 'sm'
                        ? 'h-3 w-3 data-[state=checked]:translate-x-3.5'
                        : 'h-4 w-4 data-[state=checked]:translate-x-4.5',
                )}
            />
        </button>
    );
}
