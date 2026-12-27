import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type ComponentProps,
    type ReactNode,
} from 'react';
import { FORM_FIELD_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Label } from '../label';
import { FormFieldContext } from './formFieldContext';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * `default` is the sentence-case label of a dense screen. `caps` is the small uppercase label of
 * an entry surface.
 */
export type FormFieldLabelVariant = 'default' | 'caps';

/**
 * What a `FormField` hands its control: the argument of the `children` function in React, the
 * default slot's props in Vue.
 */
export interface FormFieldSlotProps {
    /** The id the label points at. */
    id: string;
    /** The ids of the hint, the note and the error, in that order; `undefined` with none. */
    describedBy: string | undefined;
    /** The field's `required`. Bind it as the native `required` only to ask for the browser's own validation. */
    required: boolean;
    /** `true` while an error shows. */
    invalid: boolean;
    /** The field's `disabled`. */
    disabled: boolean;
    /**
     * The attributes a control binds whole (`v-bind="attrs"`, `{...field.attrs}`). Every key but
     * `id` is left out while it does not apply. `aria-labelledby` names the field's label and is
     * there while a label is drawn, so a group (`RadioGroup`, `ChoiceCards`), which no `<label
     * for>` can name, is named by it too. It outranks a control's own `aria-label` in the name,
     * where a `<label for>` does not: a control that names itself more precisely leaves
     * `aria-labelledby` out of what it binds.
     */
    attrs: {
        id: string;
        'aria-labelledby'?: string;
        'aria-describedby'?: string;
        'aria-invalid'?: 'true';
        'aria-required'?: 'true';
        disabled?: true;
    };
}

export type FormFieldProps = Omit<ComponentProps<'div'>, 'id' | 'children'> & {
    /** The label's text; it names the control. Without it no label is drawn. */
    label?: string;
    /** The id handed to the control; generated when not given. It is not put on anything itself. */
    id?: string;
    /** A validation message under the control, announced with it as an alert, below the hint. */
    error?: string;
    /** A line under the control, announced with it; it stays while an error shows. */
    hint?: string;
    /** Draws an asterisk after the label and hands `required` to the control. */
    required?: boolean;
    /**
     * Draws "(optional)" after the label, as part of the control's name. Exclusive with
     * `required`, which wins.
     */
    optional?: boolean;
    /** Keeps the label for assistive technology only. */
    labelHidden?: boolean;
    /** Hands `disabled` to the control and fades the label; the hint and the error stay. */
    disabled?: boolean;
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
    /**
     * A short value at the end of the label's line, beside the label and not part of it. A control
     * inside the field that fills the place itself (`Slider`) gives way to this one. `null`,
     * `undefined`, `false`, `true` and the empty string draw nothing; `0` is content.
     */
    labelEnd?: ReactNode;
    /**
     * The control. It spreads `{...field.attrs}`, or at least sets `id` and `aria-describedby`.
     * The `aria-labelledby` in `attrs` outranks the control's own `aria-label`; a control that
     * names itself more precisely leaves it out.
     */
    children: (field: FormFieldSlotProps) => ReactNode;
};

const CAPS_LABEL = 'text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase';

/**
 * A label and its control. The root carries `data-slot="form-field"` and the label
 * `data-slot="label"`: the page-density rules in the token package address the pair by those
 * hooks, so they are part of the contract.
 *
 * The control is the render function in `children`, which receives `{ id, describedBy,
 * required, invalid, disabled, attrs }`. The shortest wiring is `{...field.attrs}`: it carries
 * the `id`, the `aria-describedby`, `aria-invalid` while an error shows, `aria-required` while
 * the field is required, `disabled` while it is disabled and `aria-labelledby` while a label is
 * drawn, and leaves every key but `id` out while it does not apply. `attrs` never carries the
 * native `required`, which starts the browser's own validation: a form that wants it sets the
 * `required` argument itself.
 *
 * A control that is wired by hand MUST SET BOTH `id={id}`, which is what the label points at,
 * and `aria-describedby={describedBy}`, which ties the control to its description, which
 * `role="alert"` only announces once. `describedBy` names the hint, the note and the error, in
 * that order, which is reading order, while each is drawn, and is `undefined` when there is none.
 * The hint and the note are drawn and named whether or not an error shows: a hint often says
 * how to fix the error, so it stays above it. (Until this release the error replaced the hint;
 * a field with both now draws both, hint first.)
 *
 * A group (`RadioGroup`, `ChoiceCards`) is no labelable element, so the label's `htmlFor`
 * reaches nothing there: `attrs` names the label by `aria-labelledby`, which is how its text
 * names the group (the group's own `groupLabel` stays the fallback). On any control it outranks
 * the control's own `aria-label` in the name, where `htmlFor` does not, so a control that names
 * itself more precisely (`Combobox`'s `label`, say) leaves `aria-labelledby` out of what it binds.
 * The label carries `id="<id>-label"` for it; with the hint, note and error that reserves the
 * suffixes `-label`, `-hint`, `-note` and `-error` on the field's id. A group's `aria-required`
 * comes from the spread: an explicit `aria-required` wins over the group's own `required` prop,
 * so `{...field.attrs}` alone marks a required group, as in the Vue family.
 *
 * `required` draws an asterisk after the label in the label's own ink (`font-semibold`, not the
 * destructive colour: a red mark before anything is typed makes an untouched form read broken),
 * hidden from assistive technology. `optional` draws "(optional)" after the label instead, from
 * the label contract's `formFieldOptional`, in `--muted-foreground`; it is part of the label's
 * text and so of the control's name. The two are exclusive: with both, `required` wins and a
 * development build warns. `disabled` reaches the control, which fades itself, and fades the
 * label with it (`opacity-50`); the hint, the note and the error stay at full strength, because
 * they are often the reason. Without `label` no label is drawn and the control must be named
 * another way, by its own `aria-label`; with `labelHidden` the label stays in the document for
 * assistive technology (`sr-only`), still pointing at the control.
 *
 * The field also provides what `children` receives to the components inside it, through a
 * private context. `TimePicker`, `ColourPicker`, `IconPicker` and `PinField` draw their own label,
 * hint and error when they stand alone; inside a `FormField` each takes the field's wiring instead
 * and draws none of its own, and hides the field from everything inside it. Every other control in
 * the catalogue expects one. These four wire themselves, so they need no `{...field.attrs}`, and
 * spreading it on them as well is harmless: what the field supplies is taken once.
 *
 * `labelEnd` is a place at the end of the label's line, for a short value that belongs beside the
 * label (a slider's current value, say): it is drawn in the label's size at weight 600 with
 * tabular figures, in `--foreground`, and fades with the label while the field is disabled. It is
 * not part of the label, so it is not part of the control's name. A control inside the field can
 * fill the same place through the field's private context, which is how `Slider` puts its value
 * there; `labelEnd` wins when both are given. Without either, the field draws exactly the markup
 * it drew before the place existed.
 *
 * A control inside the field can ask the field to show an error of its own the same way, which
 * is how `Slider`'s number field names a text that is not a number. It is drawn and named as
 * `error` is, and `error` wins over it, but it leaves `invalid` and `aria-invalid` the caller's:
 * the control marks the part it refused itself.
 *
 * The `id` prop only fixes the value the control receives (for an external `<label htmlFor>` or
 * a test hook); it does not put the id on anything. Without it one comes from `useId`.
 *
 * The field is one column that never grows past the space it is given (`minmax(0,1fr)`), so a
 * wide control (a date field at the touch size, a select with a long chosen label) shrinks inside
 * it rather than pushing the field, and every field stacked with it, past its container.
 * Its minimum content width is therefore 0: in a flex row, which would squeeze it below its
 * control, the caller gives the field a width, a basis or a `min-w-*` of its own.
 *
 * Every other DOM prop lands on the root, ahead of `data-slot`, which a consumer cannot replace.
 * `className` is merged with the root's own classes and wins a conflict.
 */
export function FormField({
    label,
    id,
    error,
    hint,
    required = false,
    optional = false,
    labelHidden = false,
    disabled = false,
    labelVariant,
    note,
    labelEnd,
    children,
    className,
    ...rest
}: FormFieldProps) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const labelId = `${fieldId}-label`;
    const hintId = `${fieldId}-hint`;
    const errorId = `${fieldId}-error`;
    const noteId = `${fieldId}-note`;
    const invalid = Boolean(error);
    // The error a control inside the field asked to have shown; the caller's own `error` wins.
    const [controlError, setControlErrorState] = useState<string | undefined>(undefined);
    const setControlError = useCallback(
        (text: string | undefined) => setControlErrorState(text || undefined),
        [],
    );
    const shownError = error || controlError;
    const showsHint = Boolean(hint);
    const hasNote = note !== null && note !== undefined && typeof note !== 'boolean' && note !== '';
    // The text a control inside the field asked to have drawn at the end of the label's line.
    const [registeredEnd, setLabelEnd] = useState<string | undefined>(undefined);
    const givenEnd =
        labelEnd !== null &&
        labelEnd !== undefined &&
        typeof labelEnd !== 'boolean' &&
        labelEnd !== '';
    const end = givenEnd ? labelEnd : registeredEnd || undefined;
    const describedBy =
        [
            showsHint ? hintId : undefined,
            hasNote ? noteId : undefined,
            shownError ? errorId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    const attrs: FormFieldSlotProps['attrs'] = { id: fieldId };
    if (label) attrs['aria-labelledby'] = labelId;
    if (describedBy) attrs['aria-describedby'] = describedBy;
    if (invalid) attrs['aria-invalid'] = 'true';
    if (required) attrs['aria-required'] = 'true';
    if (disabled) attrs.disabled = true;
    const field: FormFieldSlotProps = {
        id: fieldId,
        describedBy,
        required,
        invalid,
        disabled,
        attrs,
    };
    const labels = useFamilyLabels(FORM_FIELD_LABELS);

    const warned = useRef(false);
    useEffect(() => {
        if (warned.current || !required || !optional || process.env.NODE_ENV === 'production')
            return;
        warned.current = true;
        console.warn(
            'Warning: a `FormField` is both `required` and `optional`.\n\n' +
                'The two are exclusive; the field draws the required marker. Give it one of them.',
        );
    }, [required, optional]);

    const fieldLabel = label ? (
        <Label
            id={labelId}
            htmlFor={fieldId}
            className={cn(
                labelVariant === 'caps' && CAPS_LABEL,
                labelHidden && 'sr-only',
                disabled && 'opacity-50',
            )}
        >
            {/* The space is a text node of its own, so the name reads "Frame number
                (optional)" in every name computation. */}
            {optional && !required ? `${label} ` : label}
            {required ? (
                <span data-slot="form-field-required" aria-hidden="true" className="font-semibold">
                    *
                </span>
            ) : optional ? (
                <span data-slot="form-field-optional" className="font-normal text-muted-foreground">
                    {labels.formFieldOptional}
                </span>
            ) : null}
        </Label>
    ) : null;

    return (
        <div
            {...rest}
            data-slot="form-field"
            className={cn('grid grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}
        >
            {end !== undefined ? (
                <div
                    data-slot="form-field-label-line"
                    className="flex min-w-0 items-baseline justify-between gap-3"
                >
                    {fieldLabel}
                    <span
                        data-slot="form-field-label-end"
                        className={cn(
                            'ms-auto flex-none text-sm leading-none font-semibold text-foreground tabular-nums',
                            disabled && 'opacity-50',
                        )}
                    >
                        {end}
                    </span>
                </div>
            ) : (
                fieldLabel
            )}
            <FormFieldContext value={{ ...field, label, setLabelEnd, setControlError }}>
                {children(field)}
            </FormFieldContext>
            {showsHint ? (
                <p
                    id={hintId}
                    data-slot="form-field-hint"
                    className="text-muted-foreground text-xs"
                >
                    {hint}
                </p>
            ) : null}
            {/* The wrapper exists to carry the id `describedBy` names; the note stays whatever
                the caller wrote. */}
            {hasNote ? <div id={noteId}>{note}</div> : null}
            {shownError ? (
                <p id={errorId} role="alert" className="text-destructive text-sm">
                    {shownError}
                </p>
            ) : null}
        </div>
    );
}
