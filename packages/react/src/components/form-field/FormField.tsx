import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Label } from '../label';

/**
 * `default` is the sentence-case label of a dense screen. `caps` is the small uppercase label of
 * an entry surface.
 */
export type FormFieldLabelVariant = 'default' | 'caps';

export type FormFieldProps = Omit<ComponentProps<'div'>, 'id' | 'children'> & {
    /** The label's text; it names the control. */
    label: string;
    /** The id handed to the control; generated when not given. It is not put on anything itself. */
    id?: string;
    /** A validation message under the control, announced with it as an alert. */
    error?: string;
    /**
     * `caps` is `uppercase` through CSS only, so the DOM text and the accessible name stay as
     * written.
     */
    labelVariant?: FormFieldLabelVariant;
    /**
     * A hint under the control, announced with it: a wrapper carries an id that joins
     * `describedBy`, so the node's own content needs no id of its own. `null`, `undefined`,
     * `false`, `true` and the empty string draw nothing, so they get no wrapper and are not
     * named by `describedBy`; `0` is content.
     */
    note?: ReactNode;
    /** The control. It must set `id` and `aria-describedby={describedBy}`. */
    children: (field: { id: string; describedBy: string | undefined }) => ReactNode;
};

const CAPS_LABEL = 'text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase';

/**
 * A label and its control. The root carries `data-slot="form-field"` and the label
 * `data-slot="label"`: the page-density rules in the token package address the pair by those
 * hooks, so they are part of the contract.
 *
 * The control is the render function in `children`, which receives `{ id, describedBy }`. THE
 * CONTROL MUST SET BOTH: `id={id}` is what the label points at, and without it the label points
 * at nothing; `aria-describedby={describedBy}` ties the control to its description, which
 * `role="alert"` only announces once. `describedBy` names the `note` while a note is rendered
 * and the error while an error shows — note first, which is reading order — and is `undefined`
 * when there is neither. A visible hint that is never announced is a hint only sighted users
 * get, which is why the note is in there and not just the error.
 *
 * The `id` prop only fixes the value the control receives (for an external `<label htmlFor>` or
 * a test hook); it does not put the id on anything. Without it one comes from `useId`. A hint
 * goes in `note`; a validation message goes in `error`.
 *
 * Every other DOM prop lands on the root, ahead of `data-slot`, which a consumer cannot replace.
 * `className` is merged with the root's own classes and wins a conflict.
 */
export function FormField({
    label,
    id,
    error,
    labelVariant,
    note,
    children,
    className,
    ...rest
}: FormFieldProps) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const errorId = `${fieldId}-error`;
    const noteId = `${fieldId}-note`;
    const hasNote = note !== null && note !== undefined && typeof note !== 'boolean' && note !== '';
    const describedBy =
        [hasNote ? noteId : undefined, error ? errorId : undefined].filter(Boolean).join(' ') ||
        undefined;

    return (
        <div {...rest} data-slot="form-field" className={cn('grid gap-1.5', className)}>
            <Label htmlFor={fieldId} className={cn(labelVariant === 'caps' && CAPS_LABEL)}>
                {label}
            </Label>
            {children({ id: fieldId, describedBy })}
            {/* The wrapper exists to carry the id `describedBy` names; the note stays whatever
                the caller wrote. */}
            {hasNote ? <div id={noteId}>{note}</div> : null}
            {error ? (
                <p id={errorId} role="alert" className="text-destructive text-sm">
                    {error}
                </p>
            ) : null}
        </div>
    );
}
