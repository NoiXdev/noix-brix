import type { ComponentProps } from 'react';
import { cn } from '@noix-dev/brix-react';
// The glyph is private to the package (no barrel exports an icon), so the stand-in reaches it by
// path: the ported `CheckIcon` is what the Vue family's indicator draws.
import { CheckIcon } from '../../../../packages/react/src/components/icon';

/**
 * `Checkbox`, which is not ported yet, as plain markup carrying the Vue family's exact class
 * strings (`packages/vue/src/components/checkbox/Checkbox.vue`), so the pages that need one draw
 * what the Vue pages draw. It is the same markup the Vue family's headless root and indicator
 * render: a button with `role="checkbox"`, `aria-checked` and a `data-state` the classes read,
 * and, while the box is checked or indeterminate, an indicator span carrying
 * `text-primary-foreground` around the glyph — the package's `CheckIcon` at `h-3.5 w-3.5` and
 * weight 3, or the plain dash.
 *
 * `'indeterminate'` is display-only, as in the Vue family: the box reports
 * `aria-checked="mixed"`, and a press still asks for a plain boolean (`true` from anything but
 * checked).
 *
 * It swaps for the family when `Checkbox` lands; the table and the textarea pages use it.
 */
export function CheckboxStandIn({
    checked,
    onCheckedChange,
    className,
    ...rest
}: Omit<ComponentProps<'button'>, 'onChange'> & {
    checked: boolean | 'indeterminate';
    onCheckedChange: (value: boolean) => void;
}) {
    const state = checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked';

    return (
        <button
            {...rest}
            type="button"
            role="checkbox"
            aria-checked={checked === 'indeterminate' ? 'mixed' : checked}
            data-state={state}
            onClick={() => onCheckedChange(checked !== true)}
            className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition',
                'data-[state=checked]:border-primary data-[state=checked]:bg-primary',
                'data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className,
            )}
        >
            {checked === false ? null : (
                <span data-state={state} className="text-primary-foreground">
                    {checked === 'indeterminate' ? (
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
                    ) : (
                        <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />
                    )}
                </span>
            )}
        </button>
    );
}
