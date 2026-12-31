import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Checkbox } from './Checkbox';
import type { CheckboxProps } from './Checkbox';
import {
    CHECKBOX_FIELD_DESCRIPTION,
    CHECKBOX_FIELD_ERROR,
    CHECKBOX_FIELD_FADED,
    CHECKBOX_FIELD_INVALID,
    CHECKBOX_FIELD_LABEL,
    CHECKBOX_FIELD_LABEL_DISABLED,
    CHECKBOX_FIELD_REASON,
    CHECKBOX_FIELD_ROW,
} from './checkboxClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type CheckboxFieldProps = Omit<
    CheckboxProps,
    'className' | 'style' | 'value' | 'defaultValue' | 'check' | 'indeterminate'
> & {
    /** Whether the box is ticked. Leave it out and the row keeps its own state. */
    value?: boolean;
    /** The state the row starts in while it keeps its own; unticked when not given. */
    defaultValue?: boolean;
    /** The visible name of the box. Leave it out only for a box named by `aria-label`. */
    label?: string;
    /** A line under the label, read as the box's description. */
    description?: string;
    /**
     * Disables the row and says why: the box stays focusable (`aria-disabled`), ignores presses,
     * and the reason is read as part of its description.
     */
    disabledReason?: string;
    /**
     * A validation message under the row, announced as an alert and read as part of the box's
     * description; the box draws the invalid edge and is `aria-invalid` while it shows.
     */
    error?: string;
    /** Requires the box to be ticked before its form submits: the browser's own check. */
    required?: boolean;
    /** On the row. */
    className?: string;
    /** On the row. */
    style?: CSSProperties;
};

/**
 * Whether a press on the row's own ground is on the room around the box and the label rather than
 * beside the label's words: within their two outer edges, in either reading direction, and, with
 * a line under the label, not below it.
 */
function aroundLabel(event: MouseEvent, control: HTMLElement, label: HTMLElement): boolean {
    const box = control.getBoundingClientRect();
    const words = label.getBoundingClientRect();
    return (
        event.clientX >= Math.min(box.left, words.left) &&
        event.clientX <= Math.max(box.right, words.right) &&
        (label.nextElementSibling === null || event.clientY <= words.bottom)
    );
}

/**
 * A checkbox in a row with its label beside it and an optional description under the label:
 * `SwitchField`'s leading row (`side="start"`) with the family's `Checkbox` in the first column,
 * for an option that takes effect when its form is saved rather than at once. The row draws no
 * horizontal padding and no hover fill. The label is a `<label htmlFor>` the box, so a press on
 * it toggles, and the box names it by `aria-labelledby` as well
 * (`getByRole('checkbox', { name: label })`), as the Vue family does. A consumer's `aria-label`
 * or non-empty `aria-labelledby` names the box; otherwise the label does, by reference. The
 * description is named by the box's `aria-describedby`, joined after one a consumer passes, and a
 * press on it toggles too. Disabled, nothing toggles and the label fades. The keyboard is the
 * box's (Space).
 *
 * Only the box, the label's words and the description toggle. The row forwards a press to the box
 * when it lands on the description, which is text, or on the row's own room around the box and the
 * label: the gap between the two, and at the touch size what the 48px row leaves over and under
 * them. The room beside a short label or a short description is not theirs, and a press there does
 * nothing, as a press on the reason or on the error does.
 *
 * `disabledReason` disables the row and says why, and wins over `disabled` given beside it: the
 * box is not natively `disabled` but `aria-disabled="true"`, so it stays focusable and its
 * description, which carries the reason, is still read; every press and key is ignored, the label
 * fades (`opacity-50`) and the box fades by its edge, its fill and its tick, never by the box's
 * own opacity, so its focus ring stays at full strength. The reason is drawn as a line after the
 * description at full strength and joined to `aria-describedby`. `disabled` alone is the native,
 * unfocusable state. In a form, `disabled` with a reason posts nothing, as `disabled` alone does;
 * a reason alone posts the box's value.
 *
 * `error` draws a line after the reason in `FormField`'s error look, `role="alert"`, joined last
 * to `aria-describedby`, and makes the box `aria-invalid` with the recipe's invalid edge at full
 * strength and its halo; the focus ring still wins over the halo while the box holds focus.
 *
 * `value`, `defaultValue` and `onValueChange` hold the state, as on `Checkbox`, but the field is
 * two-state and never half-ticked; left out, the row keeps its own, starting unticked.
 * `className` and `style` land on the row; every other prop (`id`, `name`, `aria-*`, `data-*`,
 * handlers) on the box, so it posts under `name` in a form (`on` while ticked, nothing while
 * not) and a `FormField` that hands out an `id` and an `aria-describedby` reaches it; `required`
 * holds the form back until the box is ticked, by the browser's own check. A development build
 * logs an error for a row with no name at all, and a warning for one with both `label` and
 * `aria-label`, which are exclusive.
 *
 * It is meant for a row with no field label of its own above it. Inside a `FormField` the field's
 * label names a group of rows (a `div role="group"` bound to its `attrs`), not each box: bound on
 * the box itself, the field's `aria-labelledby` takes over the box's name from the row's label.
 * The red edge comes from the row's own `error` alone, never from a `FormField`'s, so a row inside
 * a field that is in error is given `error` itself.
 */
export function CheckboxField({
    label,
    description,
    disabledReason,
    error,
    required = false,
    value,
    defaultValue,
    onValueChange,
    disabled = false,
    id,
    className,
    style,
    'aria-describedby': consumerDescribedBy,
    'aria-labelledby': consumerLabelledBy,
    ...rest
}: CheckboxFieldProps) {
    const fallbackId = useId();
    const descriptionId = useId();
    const reasonId = useId();
    const errorId = useId();
    const labelId = useId();
    const boxId = id ?? fallbackId;
    const describedBy =
        [
            consumerDescribedBy,
            description ? descriptionId : undefined,
            disabledReason ? reasonId : undefined,
            error ? errorId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    // The label names the box by reference. A consumer's own name wins, as the browser ranks it:
    // `aria-labelledby` is left as given and no reference is written beside an `aria-label`.
    const filled = (text: unknown) => typeof text === 'string' && text.trim() !== '';
    const ariaLabel = rest['aria-label'];
    const labelledBy = filled(consumerLabelledBy)
        ? consumerLabelledBy
        : label && !filled(ariaLabel)
          ? labelId
          : undefined;
    // The row holds the value and hands it to the box controlled, so that a press on a row
    // disabled with a reason can be dropped: the box then shows the value it had.
    const [model, setModel] = useControllableState<boolean>({
        value,
        defaultValue: defaultValue ?? false,
        onChange: onValueChange,
    });

    const warned = useRef(false);
    const named = Boolean(ariaLabel || consumerLabelledBy);
    useEffect(() => {
        if (warned.current || process.env.NODE_ENV === 'production') return;
        if (!label && !named) {
            warned.current = true;
            console.error(
                'Error: a `CheckboxField` has no name.\n\n' +
                    'Give it `label`, or `aria-label` or `aria-labelledby` for a box with no visible label.',
            );
        } else if (label && ariaLabel) {
            warned.current = true;
            console.warn(
                'Warning: a `CheckboxField` has both `label` and `aria-label`.\n\n' +
                    'The two are exclusive; give it one of them.',
            );
        }
    }, [label, named, ariaLabel]);

    /**
     * A press on the description or on the row around the box and the label toggles through the
     * box, once. Nothing else is forwarded: the box acts by itself, the label hands its press to the box
     * natively, and inside a form the box library clicks a hidden input of its own, which
     * forwarded would be a new press and toggle without end. A press on the reason does nothing,
     * because the reason is drawn only with `disabledReason`, which returns first.
     */
    function onRowClick(event: MouseEvent<HTMLDivElement>): void {
        // A press that ends a text selection in the description is a selection, not a toggle.
        if (disabled || disabledReason || !label || window.getSelection()?.toString()) {
            return;
        }
        const row = event.currentTarget;
        const target = event.target as Node;
        const control = row.querySelector<HTMLButtonElement>('[role="checkbox"]');
        const descriptionNode = row.querySelector('[data-slot="checkbox-field-description"]');
        const words = row.querySelector('label');
        if (!control || !words) return;
        if (
            !(target === row
                ? aroundLabel(event, control, words)
                : descriptionNode?.contains(target))
        ) {
            return;
        }
        control.click();
    }

    // Disabled and given a reason, the box posts nothing, as a natively disabled one does.
    const posting = disabled && disabledReason ? { ...rest, name: undefined } : rest;

    return (
        // The row only forwards a press to the box, which is the control the keyboard reaches.
        <div
            data-slot="checkbox-field"
            className={cn(CHECKBOX_FIELD_ROW, className)}
            style={style}
            onClick={onRowClick}
        >
            <Checkbox
                {...posting}
                id={boxId}
                value={model}
                onValueChange={(next: boolean) => {
                    if (!disabledReason) setModel(next);
                }}
                // A reason wins over `disabled`: the box stays focusable to say it.
                disabled={disabled && !disabledReason}
                aria-labelledby={labelledBy}
                aria-describedby={describedBy}
                {...(disabledReason ? { 'aria-disabled': true } : {})}
                {...(error ? { 'aria-invalid': true } : {})}
                // `required` is no button attribute, so the box's props type leaves it out; the
                // box library reads it from the props it is handed.
                {...((required ? { required: true } : {}) as object)}
                className={
                    cn(error && CHECKBOX_FIELD_INVALID, disabledReason && CHECKBOX_FIELD_FADED) ||
                    undefined
                }
            />
            {label ? (
                <label
                    id={labelId}
                    htmlFor={boxId}
                    className={cn(
                        CHECKBOX_FIELD_LABEL,
                        (disabled || disabledReason) && CHECKBOX_FIELD_LABEL_DISABLED,
                    )}
                >
                    {label}
                </label>
            ) : null}
            {description ? (
                <p
                    id={descriptionId}
                    data-slot="checkbox-field-description"
                    className={CHECKBOX_FIELD_DESCRIPTION}
                >
                    {description}
                </p>
            ) : null}
            {disabledReason ? (
                <p
                    id={reasonId}
                    data-slot="checkbox-field-reason"
                    className={CHECKBOX_FIELD_REASON}
                >
                    {disabledReason}
                </p>
            ) : null}
            {error ? (
                <p
                    id={errorId}
                    data-slot="checkbox-field-error"
                    role="alert"
                    className={CHECKBOX_FIELD_ERROR}
                >
                    {error}
                </p>
            ) : null}
        </div>
    );
}
