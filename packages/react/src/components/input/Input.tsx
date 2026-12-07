import type { ChangeEvent, ComponentPropsWithRef } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';

export type InputProps = Omit<ComponentPropsWithRef<'input'>, 'size' | 'value' | 'defaultValue'> & {
    /**
     * The field's text. Give it and the caller owns it; leave it out and the field keeps its own.
     */
    value?: string | number;
    /** The text the field starts with while it keeps its own. */
    defaultValue?: string | number;
    /** Called with the field's text after every change, beside a consumer's own `onChange`. */
    onValueChange?: (value: string) => void;
    /**
     * `default` is the compact field of a dense screen. `lg` is the roomier,
     * phone-friendly field for a full-width entry surface; it only changes geometry, the
     * focus/invalid/disabled tokens stay.
     */
    size?: 'default' | 'lg';
};

/** A single-line text field. */
export function Input({
    value,
    defaultValue,
    onValueChange,
    onChange,
    size,
    className,
    ...rest
}: InputProps) {
    const [current, setCurrent] = useControllableState<string | number>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: (next) => onValueChange?.(String(next)),
    });

    // A native controlled `<input value onChange>`: React restores the parent's value when the
    // parent refuses a change, and leaves the caret alone when it accepts one.
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        setCurrent(event.target.value);
    };

    return (
        <input
            {...rest}
            value={current}
            onChange={handleChange}
            data-slot="input"
            className={cn(
                // Focus, invalid and disabled are CLAUDE.md's control-state recipe: a
                // full-strength ring on a `--background` gap, and no halved edges. The
                // halo this field used to focus with, `ring-ring/50` with no gap, measured
                // 1.79-3.92 against the page.
                'dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
                // `md:text-[15px]` matters: the compact base drops to `md:text-sm` and would win.
                // The shadow is a 4% tint of the theme's own `--brand`, not a literal
                // colour, so the field's elevation follows the mounted theme.
                size === 'lg' &&
                    'h-12 rounded-xl bg-background px-4 text-[15px] shadow-[0_1px_2px_color-mix(in_srgb,var(--brand)_4%,transparent)] md:text-[15px]',
                className,
            )}
        />
    );
}
