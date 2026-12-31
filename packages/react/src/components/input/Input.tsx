import type { ChangeEvent, ComponentPropsWithRef } from 'react';
import { cn } from '../../lib/cn';
import { useFieldText } from '../../lib/useFieldText';

/**
 * The props of `Input`. `T` mirrors the Vue package's `InputProps<T>`, so `InputProps<number>`
 * compiles in both; React's `value` and `defaultValue` stay `string | number` whatever it is, and
 * `onValueChange` is called with the field's text.
 */
// The underscore keeps a consumer's `noUnusedParameters` quiet: the parameter is the Vue package's
// shape and unused here (#254).
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the Vue package's shape, unused here
export type InputProps<_T extends string | number = string | number> = Omit<
    ComponentPropsWithRef<'input'>,
    'size' | 'value' | 'defaultValue'
> & {
    /**
     * The field's text. Give it and the caller owns it; leave it out and the field keeps its own,
     * in the DOM as a native field does.
     */
    value?: string | number;
    /** The text the field starts with while it keeps its own, and a form's reset puts back. */
    defaultValue?: string | number;
    /** Called with the field's text after every change, beside a consumer's own `onChange`. */
    onValueChange?: (value: string) => void;
    /**
     * `default` is the compact field of a dense screen. `sm` is 28px tall, the height of
     * `Button size="sm"`, for a filter bar of fields, pickers and buttons in one row; its text
     * stays 16px below `md`, so a phone does not zoom the page on focus. `lg` is the roomier,
     * phone-friendly field for a full-width entry surface. Each only changes geometry, the
     * focus/invalid/disabled tokens stay. A size other than `default` is drawn as
     * `data-size`.
     */
    size?: 'sm' | 'default' | 'lg';
};

/**
 * A single-line text field.
 *
 * Without `value` it is a native uncontrolled field: the text lives in the DOM. So a form library
 * that registers a field by its `ref` and writes `ref.value` works with it as with a plain
 * `<input>`: spread what it gives on the field (`<Input {...register('customer')} />`) and leave
 * `value` out. `onValueChange` still says what a person typed, never what a script wrote. Give a
 * `value` from the start or never: one that arrives later takes the field over, with React's own
 * development warning.
 */
export function Input({
    value,
    defaultValue,
    onValueChange,
    onChange,
    size,
    className,
    ...rest
}: InputProps) {
    const [text, setText] = useFieldText({ value, defaultValue, onValueChange });

    // With a `value`, a native controlled `<input value onChange>`: React restores the parent's value when the
    // parent refuses a change, and leaves the caret alone when it accepts one.
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        setText(event.target.value);
    };

    return (
        <input
            {...rest}
            {...text}
            onChange={handleChange}
            data-slot="input"
            data-size={size === 'default' ? undefined : size}
            className={cn(
                // Focus, invalid and disabled are CLAUDE.md's control-state recipe: a
                // full-strength ring on a `--background` gap, and no halved edges. The
                // halo this field used to focus with, `ring-ring/50` with no gap, measured
                // 1.79-3.92 against the page.
                'dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
                // `sm` is `SelectTrigger`'s own `sm`: 28px, the corner capped at 10px. The
                // text is unchanged, so a phone keeps the 16px that stops it zooming on focus.
                size === 'sm' && 'h-7 rounded-[min(var(--radius-md),10px)] py-0.5',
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
