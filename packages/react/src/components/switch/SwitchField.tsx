import { useId } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { cn } from '../../lib/cn';
import { Switch } from './Switch';
import type { SwitchProps } from './Switch';
import {
    SWITCH_FIELD_DESCRIPTION,
    SWITCH_FIELD_LABEL,
    SWITCH_FIELD_LABEL_DISABLED,
    SWITCH_FIELD_ROW,
    SWITCH_FIELD_SMALL,
} from './switchClasses';

export type SwitchFieldProps = Omit<SwitchProps, 'className' | 'style'> & {
    /** The visible name of the switch. */
    label: string;
    /** A line under the label, read as the switch's description. */
    description?: string;
    /** On the row. */
    className?: string;
    /** On the row. */
    style?: CSSProperties;
};

/**
 * A switch in a row with its label and an optional description: the radio option row's shape,
 * with the switch in the leading column. The label is a `<label htmlFor>` the switch, so it
 * names it (`getByRole('switch', { name: label })`) and a press on it toggles; the description
 * is named by the switch's `aria-describedby`, joined after one a consumer passes, and a press
 * on it toggles too. Disabled, nothing toggles and the label fades. The keyboard is the
 * switch's.
 *
 * `value`, `defaultValue` and `onValueChange` hold the state, as on `Switch`; left out, the row
 * keeps its own, starting off. `className` and `style` land on the row; every other prop (`id`,
 * `aria-*`, `data-*`, handlers) on the switch, so a `FormField` that hands out an `id` and an
 * `aria-describedby` reaches it. It is meant for a row with no field label of its own above it.
 */
export function SwitchField({
    label,
    description,
    disabled = false,
    size = 'default',
    id,
    className,
    style,
    'aria-describedby': consumerDescribedBy,
    ...rest
}: SwitchFieldProps) {
    const fallbackId = useId();
    const descriptionId = useId();
    const switchId = id ?? fallbackId;
    const describedBy =
        [consumerDescribedBy, description ? descriptionId : undefined].filter(Boolean).join(' ') ||
        undefined;

    /**
     * A press on the description (or on the row between the parts) toggles through the switch.
     * A press on the switch acts by itself and one on the label is handed to the switch natively,
     * so those two are left alone, which is what keeps a press from toggling twice.
     */
    function onRowClick(event: MouseEvent<HTMLDivElement>): void {
        // A press that ends a text selection in the description is a selection, not a toggle.
        if (disabled || window.getSelection()?.toString()) {
            return;
        }
        const target = event.target as Node;
        const control = event.currentTarget.querySelector<HTMLButtonElement>('[role="switch"]');
        const labelElement = event.currentTarget.querySelector('label');
        if (!control || control.contains(target) || labelElement?.contains(target)) {
            return;
        }
        control.click();
    }

    return (
        // The row only forwards a press to the switch, which is the control the keyboard reaches.
        <div
            data-slot="switch-field"
            className={cn(SWITCH_FIELD_ROW, className)}
            style={style}
            onClick={onRowClick}
        >
            <Switch
                {...rest}
                id={switchId}
                disabled={disabled}
                size={size}
                aria-describedby={describedBy}
                className={size === 'sm' ? SWITCH_FIELD_SMALL : undefined}
            />
            <label
                htmlFor={switchId}
                className={cn(SWITCH_FIELD_LABEL, disabled && SWITCH_FIELD_LABEL_DISABLED)}
            >
                {label}
            </label>
            {description ? (
                <p
                    id={descriptionId}
                    data-slot="switch-field-description"
                    className={SWITCH_FIELD_DESCRIPTION}
                >
                    {description}
                </p>
            ) : null}
        </div>
    );
}
