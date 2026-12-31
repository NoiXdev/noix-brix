import type { ChangeEvent, ComponentPropsWithRef } from 'react';
import { cn } from '../../lib/cn';
import { useFieldText } from '../../lib/useFieldText';

export type TextareaProps = Omit<ComponentPropsWithRef<'textarea'>, 'value' | 'defaultValue'> & {
    /**
     * The field's text. Give it and the caller owns it; leave it out and the field keeps its own,
     * in the DOM as a native field does.
     */
    value?: string | number;
    /** The text the field starts with while it keeps its own, and a form's reset puts back. */
    defaultValue?: string | number;
    /** Called with the field's text after every change, beside a consumer's own `onChange`. */
    onValueChange?: (value: string) => void;
};

/*
 * The resting dark fill is the one `Input` has, but it applies only while the field has no
 * limit state (`data-limit-state`, set by `LimitedTextarea`): a `dark:` background would
 * otherwise out-rank the state's plain `bg-warning/10` and erase the wash.
 *
 * `data-slot="textarea"` is forward-looking: it is the one field slot
 * `packages/tokens/src/density.css` does not name, because a textarea's height comes from its
 * content (`field-sizing-content`) rather than from a row height the density axes set. The
 * hook is here so a later rule — padding, or the font size the compact and dense axes give
 * the fields beside it — has something to address.
 */
/**
 * A multi-line text field that grows with its content.
 *
 * Without `value` it is a native uncontrolled field, as `Input` is: a form library that writes the
 * text through the `ref` works with it, and a `value` that arrives later takes the field over.
 * `LimitedTextarea` counts its text and so keeps it as state: give it `value` and `onValueChange`.
 */
export function Textarea({
    value,
    defaultValue,
    onValueChange,
    onChange,
    className,
    ...rest
}: TextareaProps) {
    const [text, setText] = useFieldText({ value, defaultValue, onValueChange });

    // With a `value`, a native controlled `<textarea value onChange>`: React restores the parent's value when
    // the parent refuses a change, and leaves the caret alone when it accepts one.
    const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        onChange?.(event);
        setText(event.target.value);
    };

    return (
        <textarea
            {...rest}
            {...text}
            onChange={handleChange}
            data-slot="textarea"
            className={cn(
                'border-muted-foreground dark:not-data-[limit-state]:bg-input/30 focus-visible:border-ring focus-visible:ring-ring aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 rounded-lg border bg-transparent px-2.5 py-2 text-base transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-3 md:text-sm flex field-sizing-content min-h-16 w-full outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
                className,
            )}
        />
    );
}
