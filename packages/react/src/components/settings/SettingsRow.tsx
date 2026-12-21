import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import type { FormFieldSlotProps } from '../form-field';
import { Label } from '../label';

/** What a `SettingsRow` hands its control, as the argument of `children`. */
export interface SettingsRowSlotProps {
    /** The control's id, which the label points at unless the row is a `group` or `namesItself`. */
    id: string;
    /**
     * The label's own id, for a control no `<label for>` names (a switch, a group); not for a
     * control that names itself, which `aria-labelledby` would rename.
     */
    labelId: string;
    /** The ids of the hint and the error, in that order; `undefined` with neither. */
    describedBy: string | undefined;
    /** `true` while an error shows. */
    invalid: boolean;
    /**
     * The attributes a control spreads whole (`{...field.attrs}`), in the shape a `FormField`
     * hands its control: `id`, `aria-labelledby` naming the label (left out with `namesItself`,
     * so the control keeps its own name), and `aria-describedby` and `aria-invalid` only while
     * they apply.
     */
    attrs: FormFieldSlotProps['attrs'];
}

export type SettingsRowProps = Omit<ComponentProps<'div'>, 'children' | 'id'> & {
    /** The setting's name. */
    label: string;
    /**
     * A line under the label that says what the setting does: text, or a node with a
     * `SettingsFigure` in it.
     */
    hint?: ReactNode;
    /** A short note after the label, outside it: a `Badge`. */
    labelAside?: ReactNode;
    /** An error under the control. The row is invalid while it is set. */
    error?: string;
    /** `end` puts the control at the row's end. */
    align?: 'fill' | 'end';
    /** The control's id. A generated one by default. */
    id?: string;
    /**
     * The control is a group of controls rather than one labelable element: checkboxes under
     * `role="group"`, a `SegmentedChoice`, a `RadioGroup`. The label is drawn without `htmlFor`,
     * and `attrs` still names the group by `aria-labelledby`.
     */
    group?: boolean;
    /**
     * The control names itself, such as a button: the label is a heading for the row. The label
     * is drawn without `htmlFor`, and `attrs` carries no `aria-labelledby`; `aria-describedby`
     * stays. Wins over `group`.
     */
    namesItself?: boolean;
    /** The control, drawn from what the row hands it. */
    children?: (field: SettingsRowSlotProps) => ReactNode;
};

const ROW =
    'border-border grid grid-cols-1 items-start gap-x-8 gap-y-2 border-t px-[18px] py-3.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]';
const LABEL = 'text-[13.5px] font-medium';
const LABEL_LINE = 'flex flex-wrap items-center gap-x-2 gap-y-1';
const LABEL_BESIDE_ASIDE = 'min-w-0 text-[13.5px] font-medium';
const ASIDE = 'shrink-0';
const HINT = 'text-muted-foreground mt-0.5 text-xs';
const ERROR = 'text-destructive mt-1 text-xs';
const CONTROL = 'flex min-w-0 items-center gap-2';
const CONTROL_END = 'justify-end';
const CONTROL_COLUMN = 'min-w-0';

/**
 * One setting: its label and a hint on the left, the control on the right, and an error
 * under the control. Below `sm` the two columns stack, the label first. Rows are drawn inside a
 * `SettingsCard`, each under a `--border` rule but the first.
 *
 * `children` is a function of `{ id, labelId, describedBy, invalid, attrs }`. `{...field.attrs}`
 * is the whole wiring for an input: the label's `htmlFor` is `id`, and `attrs` names the label by
 * `aria-labelledby` as well, which is what names a `Switch` or a group no `<label for>` reaches;
 * it outranks a control's own `aria-label`, so the row's label is the control's name.
 * `describedBy` names the hint, then the error; both stay drawn while the error shows. The hint is
 * named, suffixed (`-hint`) and sized (12px) as `FormField`'s hint is, so the two read as one rule.
 *
 * `labelAside` puts a short note after the label, outside it (a `Badge`, "Required"), so the
 * control's name stays the label alone; a label that wraps takes its line and the aside goes under
 * it. `hint` takes a node as well as text, which is how a `SettingsFigure` goes in it; it keeps the
 * hint's id and stays the first `aria-describedby` target. An aside or a hint that is nothing
 * (`null`, `false`, an empty fragment) draws the row as it is without one.
 *
 * Which of three a row is follows from its control:
 *
 * - **By default** the control is one labelable field (an `Input`, a `Switch`) and the label is
 *   its name: `htmlFor` points at `id`, and `attrs` carries `aria-labelledby` as well.
 * - **`group`** is for a control that is a group of controls rather than one labelable element
 *   (checkboxes under `role="group"`, a `SegmentedChoice`, a `RadioGroup`): the label then has no
 *   `htmlFor`, which would point at nothing, and the group is named by `aria-labelledby` from
 *   `attrs` alone.
 * - **`namesItself`** is for a control that has a name of its own, such as a button ("Make new
 *   codes", "Add passkey"): the label is a heading for the row, not the control's name. It is
 *   drawn without `htmlFor`, so a press on it presses nothing, and `attrs` carries no
 *   `aria-labelledby`, so the control keeps its own name. `aria-describedby` stays, so the hint
 *   still describes the control. `attrs` keeps `id`, which nothing points at then: it is harmless,
 *   keeps the control's id stable for a caller that reads it, and keeps `attrs` the one shape in
 *   every mode. With `group` beside it, `namesItself` wins.
 *
 * `align="end"` puts the control at the row's end, the place for a switch. The other props and
 * `className` land on the row.
 */
export function SettingsRow({
    label,
    hint,
    labelAside,
    error,
    align = 'fill',
    id,
    group = false,
    namesItself = false,
    className,
    children,
    ...rest
}: SettingsRowProps) {
    const generatedId = useId();
    const controlId = id ?? generatedId;
    const labelId = `${controlId}-label`;
    const hintId = `${controlId}-hint`;
    const errorId = `${controlId}-error`;
    // A group holds no labelable element with the control's id, so a `for` would point at nothing;
    // a control that names itself must not be pressed, or renamed, by the label.
    const labelFor = group || namesItself ? undefined : controlId;
    const invalid = Boolean(error);
    // A string hint is drawn while it is truthy, as it always was; a node while it holds content.
    const hasHint = typeof hint === 'string' ? Boolean(hint) : hasContent(hint);
    const describedBy =
        [hasHint ? hintId : undefined, invalid ? errorId : undefined].filter(Boolean).join(' ') ||
        undefined;
    const attrs: SettingsRowSlotProps['attrs'] = { id: controlId };
    // A control that names itself keeps its name: `aria-labelledby` would replace it.
    if (!namesItself) attrs['aria-labelledby'] = labelId;
    if (describedBy) attrs['aria-describedby'] = describedBy;
    if (invalid) attrs['aria-invalid'] = 'true';

    return (
        <div {...rest} data-slot="settings-row" className={cn(ROW, className)}>
            <div>
                {hasContent(labelAside) ? (
                    <div data-slot="settings-row-label-line" className={LABEL_LINE}>
                        <Label id={labelId} htmlFor={labelFor} className={LABEL_BESIDE_ASIDE}>
                            {label}
                        </Label>
                        <span data-slot="settings-row-aside" className={ASIDE}>
                            {labelAside}
                        </span>
                    </div>
                ) : (
                    <Label id={labelId} htmlFor={labelFor} className={LABEL}>
                        {label}
                    </Label>
                )}
                {hasHint ? (
                    <p id={hintId} className={HINT}>
                        {hint}
                    </p>
                ) : null}
            </div>
            <div className={CONTROL_COLUMN}>
                <div className={cn(CONTROL, align === 'end' && CONTROL_END)}>
                    {children?.({ id: controlId, labelId, describedBy, invalid, attrs })}
                </div>
                {error ? (
                    <p id={errorId} role="alert" className={ERROR}>
                        {error}
                    </p>
                ) : null}
            </div>
        </div>
    );
}
