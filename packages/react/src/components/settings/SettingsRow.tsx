import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import type { FormFieldSlotProps } from '../form-field';
import { Label } from '../label';

/** What a `SettingsRow` hands its control, as the argument of `children`. */
export interface SettingsRowSlotProps {
    /** The id the label points at. */
    id: string;
    /** The label's own id, for a control no `<label for>` names (a switch, a group). */
    labelId: string;
    /** The ids of the hint and the error, in that order; `undefined` with neither. */
    describedBy: string | undefined;
    /** `true` while an error shows. */
    invalid: boolean;
    /**
     * The attributes a control spreads whole (`{...field.attrs}`), in the shape a `FormField`
     * hands its control: `id`, `aria-labelledby` naming the label, and `aria-describedby` and
     * `aria-invalid` only while they apply.
     */
    attrs: FormFieldSlotProps['attrs'];
}

export type SettingsRowProps = Omit<ComponentProps<'div'>, 'children' | 'id'> & {
    /** The setting's name. */
    label: string;
    /** A line under the label that says what the setting does. */
    hint?: string;
    /** An error under the control. The row is invalid while it is set. */
    error?: string;
    /** `end` puts the control at the row's end. */
    align?: 'fill' | 'end';
    /** The control's id. A generated one by default. */
    id?: string;
    /** The control, drawn from what the row hands it. */
    children?: (field: SettingsRowSlotProps) => ReactNode;
};

const ROW =
    'border-border grid grid-cols-1 items-start gap-x-8 gap-y-2 border-t px-[18px] py-3.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]';
const LABEL = 'text-[13.5px] font-medium';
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
 * `align="end"` puts the control at the row's end, the place for a switch. The other props and
 * `className` land on the row.
 */
export function SettingsRow({
    label,
    hint,
    error,
    align = 'fill',
    id,
    className,
    children,
    ...rest
}: SettingsRowProps) {
    const generatedId = useId();
    const controlId = id ?? generatedId;
    const labelId = `${controlId}-label`;
    const hintId = `${controlId}-hint`;
    const errorId = `${controlId}-error`;
    const invalid = Boolean(error);
    const describedBy =
        [hint ? hintId : undefined, invalid ? errorId : undefined].filter(Boolean).join(' ') ||
        undefined;
    const attrs: SettingsRowSlotProps['attrs'] = { id: controlId, 'aria-labelledby': labelId };
    if (describedBy) attrs['aria-describedby'] = describedBy;
    if (invalid) attrs['aria-invalid'] = 'true';

    return (
        <div {...rest} data-slot="settings-row" className={cn(ROW, className)}>
            <div>
                <Label id={labelId} htmlFor={controlId} className={LABEL}>
                    {label}
                </Label>
                {hint ? (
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
