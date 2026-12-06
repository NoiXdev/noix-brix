import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icon';

export type SelectTriggerProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.Trigger>,
    | 'asChild'
    | 'role'
    | 'type'
    | 'aria-expanded'
    | 'aria-controls'
    | 'aria-autocomplete'
    | 'aria-required'
    | 'dir'
> & {
    /** The height: `default` is the compact field of a dense screen, `sm` is for a toolbar. */
    size?: 'sm' | 'default';
    /** The arrow at the trigger's end. Defaults to the package's own chevron. */
    icon?: ReactNode;
};

/** What the library writes on the trigger, which a consumer's prop must not replace. */
const TRIGGER_STATE = [
    'role',
    'type',
    'aria-expanded',
    'aria-controls',
    'aria-autocomplete',
    'aria-required',
    'data-state',
    'data-disabled',
    'data-placeholder',
    'dir',
];

/**
 * The field that opens the list: a button with the `combobox` role, holding a `SelectValue`
 * (`children`) and an arrow. `aria-invalid`, `aria-label`, `aria-describedby` and `id` are the
 * consumer's and land on the button; `role`, `type`, `aria-expanded`, `aria-controls` and the
 * `data-state`, `data-disabled` and `data-placeholder` marks and the root's `dir` are the
 * library's and a value for one of them is dropped. There is no `asChild`: the arrow has no home beside a single child.
 */
export function SelectTrigger({
    className,
    size = 'default',
    icon,
    children,
    ...consumer
}: SelectTriggerProps) {
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of TRIGGER_STATE) delete rest[name];

    return (
        <SelectPrimitive.Trigger
            {...rest}
            data-slot="select-trigger"
            data-size={size}
            className={cn(
                // The resting edge is `--muted-foreground`, not `--input`: `--input` is 1.26-1.82:1
                // against the page, which leaves the control with no visible boundary. The ring
                // sits 2px off the edge on a gap of `--background`, because `--ring` is the same
                // colour as `--primary` in most themes and a ring without a gap vanishes.
                'border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&_svg:not([class*=size-])]:size-4 flex w-fit items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
                className,
            )}
        >
            {children}
            <SelectPrimitive.Icon asChild>
                <span className="text-muted-foreground pointer-events-none inline-flex">
                    {icon ?? <ChevronDownIcon />}
                </span>
            </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
    );
}
