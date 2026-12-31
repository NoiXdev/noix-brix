import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { aroundLabel } from '../../lib/aroundLabel';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Switch } from './Switch';
import type { SwitchProps } from './Switch';
import {
    SWITCH_FIELD_BARE,
    SWITCH_FIELD_CONTROL_END,
    SWITCH_FIELD_DESCRIPTION,
    SWITCH_FIELD_DESCRIPTION_END,
    SWITCH_FIELD_FADED,
    SWITCH_FIELD_LABEL,
    SWITCH_FIELD_LABEL_DISABLED,
    SWITCH_FIELD_LABEL_END,
    SWITCH_FIELD_REASON,
    SWITCH_FIELD_REASON_END,
    SWITCH_FIELD_ROW,
    SWITCH_FIELD_ROW_DISABLED,
    SWITCH_FIELD_ROW_END,
    SWITCH_FIELD_ROW_PRESS,
    SWITCH_FIELD_SMALL,
} from './switchClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type SwitchFieldProps = Omit<SwitchProps, 'className' | 'style'> & {
    /** The visible name of the switch. Leave it out only for a switch named by `aria-label`. */
    label?: string;
    /** A line under the label, read as the switch's description. */
    description?: string;
    /**
     * Disables the row and says why: the switch stays focusable (`aria-disabled`), ignores
     * presses, and the reason is read as part of its description.
     */
    disabledReason?: string;
    /** `end`, the settings row, puts the switch last; `start` puts it first. */
    side?: 'start' | 'end';
    /** On the row. */
    className?: string;
    /** On the row. */
    style?: CSSProperties;
};

/**
 * A switch in a row with its label and an optional description. `side` says where the switch
 * sits: `end`, the default, is the settings row (label and description first, the switch at the
 * row's end, where a stack of rows lines its switches up); `start` is the radio option row's
 * shape, with the switch in the leading column. The row draws no horizontal padding and no hover
 * fill; a stack of rows in a card is the caller's (`divide-y divide-border` and the card's
 * padding). The label is a `<label htmlFor>` the switch, so it names it (`getByRole('switch', {
 * name: label })`) and a press on it toggles; the description is named by the switch's
 * `aria-describedby`, joined after one a consumer passes, and a press on it toggles too.
 * Disabled, nothing toggles and the label fades. The keyboard is the switch's.
 *
 * The row forwards a press to the switch only when it lands on the row itself or on the
 * description, which is text: a press there toggles. With `side="end"` the whole row is the
 * target, as its pointer says; with `side="start"` only the switch, the words and the row's room
 * around the switch and the label are, and a press beside short words does nothing, as on
 * `CheckboxField`. A press on the reason does nothing, because
 * the reason is drawn only with `disabledReason`, and then every press is ignored.
 *
 * `disabledReason` disables the row and says why, and wins over `disabled` given beside it: the
 * switch is not natively `disabled` but `aria-disabled="true"`, so it stays focusable and its
 * description, which carries the reason, is still read; every press and key is ignored, the label
 * fades (`opacity-50`) and the switch fades by its track's colour and its thumb, never by the
 * button's own opacity, so its focus ring stays at full strength. The reason is drawn as a line
 * after the description at full strength and joined to `aria-describedby`. `disabled` alone is
 * the native, unfocusable state. In a form, `disabled` with a reason posts nothing, as `disabled`
 * alone does; a reason alone posts the switch's value.
 *
 * `label` is optional for a switch named another way: with `aria-label` or `aria-labelledby`
 * (both land on the switch) the row draws no label and has no row press, so only the switch
 * toggles; with no description and no reason either, it is the switch alone (`inline-flex`, no
 * grid, no padding), for a card header's trailing slot. A development build logs an error for a row with no name at all, and a warning for
 * one with both `label` and `aria-label`, which are exclusive. A consumer's `aria-label` or
 * non-empty `aria-labelledby` names the switch; otherwise the label does, by reference.
 *
 * `value`, `defaultValue` and `onValueChange` hold the state, as on `Switch`; left out, the row
 * keeps its own, starting off. `className` and `style` land on the row; every other prop (`id`,
 * `aria-*`, `data-*`, handlers) on the switch, so a `FormField` that hands out an `id` and an
 * `aria-describedby` reaches it. It is meant for a row with no field label of its own above it;
 * inside a `FormField` the field's label names a group of rows (a `div role="group"` given its
 * `attrs`), not each switch.
 */
export function SwitchField({
    label,
    description,
    disabledReason,
    side = 'end',
    value,
    defaultValue,
    onValueChange,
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
    const reasonId = useId();
    const switchId = id ?? fallbackId;
    const end = side !== 'start';
    // A switch named another way, with nothing beside it: drawn as the switch alone.
    const bare = !label && !description && !disabledReason;
    const off = disabled || Boolean(disabledReason);
    const rowClass = bare
        ? cn(SWITCH_FIELD_BARE, className)
        : !end
          ? cn(SWITCH_FIELD_ROW, className)
          : cn(
                SWITCH_FIELD_ROW_END,
                label && !off && SWITCH_FIELD_ROW_PRESS,
                off && SWITCH_FIELD_ROW_DISABLED,
                className,
            );
    const describedBy =
        [
            consumerDescribedBy,
            description ? descriptionId : undefined,
            disabledReason ? reasonId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    // The row holds the value and hands it to the switch controlled, so that a press on a row
    // disabled with a reason can be dropped: the switch then shows the value it had.
    const [model, setModel] = useControllableState<boolean>({
        value,
        defaultValue: defaultValue ?? false,
        onChange: onValueChange,
    });

    const warned = useRef(false);
    const ariaLabel = rest['aria-label'];
    const named = Boolean(ariaLabel || rest['aria-labelledby']);
    useEffect(() => {
        if (warned.current || process.env.NODE_ENV === 'production') return;
        if (!label && !named) {
            warned.current = true;
            console.error(
                'Error: a `SwitchField` has no name.\n\n' +
                    'Give it `label`, or `aria-label` or `aria-labelledby` for a switch with no visible label.',
            );
        } else if (label && ariaLabel) {
            warned.current = true;
            console.warn(
                'Warning: a `SwitchField` has both `label` and `aria-label`.\n\n' +
                    'The two are exclusive; give it one of them.',
            );
        }
    }, [label, named, ariaLabel]);

    /**
     * A press on the description or on the row between the parts toggles through the switch,
     * once. A press on the reason does nothing: the reason is drawn only with `disabledReason`,
     * which returns before anything is forwarded. Nothing else is forwarded: the switch acts by
     * itself, the label hands its press to the switch natively, and inside a form the switch
     * library clicks a hidden input of its own, which forwarded would be a new press and toggle
     * without end.
     */
    function onRowClick(event: MouseEvent<HTMLDivElement>): void {
        // A press that ends a text selection in the description is a selection, not a toggle.
        if (disabled || disabledReason || !label || window.getSelection()?.toString()) {
            return;
        }
        const row = event.currentTarget;
        const target = event.target as Node;
        const control = row.querySelector<HTMLButtonElement>('[role="switch"]');
        const description = row.querySelector('[data-slot="switch-field-description"]');
        const words = row.querySelector('label');
        if (!control || !words) return;
        if (
            !(target === row
                ? end || aroundLabel(event, control, words)
                : description?.contains(target))
        ) {
            return;
        }
        control.click();
    }

    // The switch is drawn first or last; both places take the same props.
    // Disabled and given a reason, the switch posts nothing, as a natively disabled one does.
    const posting = disabled && disabledReason ? { ...rest, name: undefined } : rest;
    const switchProps = {
        ...posting,
        id: switchId,
        value: model,
        onValueChange: (next: boolean) => {
            if (!disabledReason) setModel(next);
        },
        // A reason wins over `disabled`: the switch stays focusable to say it.
        disabled: disabled && !disabledReason,
        size,
        'aria-describedby': describedBy,
        ...(disabledReason ? { 'aria-disabled': true } : {}),
    };

    return (
        // The row only forwards a press to the switch, which is the control the keyboard reaches.
        <div
            data-slot="switch-field"
            data-side={end ? 'end' : 'start'}
            className={rowClass}
            style={style}
            onClick={onRowClick}
        >
            {end ? null : (
                <Switch
                    {...switchProps}
                    className={
                        cn(
                            size === 'sm' && SWITCH_FIELD_SMALL,
                            disabledReason && SWITCH_FIELD_FADED,
                        ) || undefined
                    }
                />
            )}
            {label ? (
                <label
                    htmlFor={switchId}
                    className={cn(
                        end ? SWITCH_FIELD_LABEL_END : SWITCH_FIELD_LABEL,
                        (disabled || disabledReason) && SWITCH_FIELD_LABEL_DISABLED,
                    )}
                >
                    {label}
                </label>
            ) : null}
            {description ? (
                <p
                    id={descriptionId}
                    data-slot="switch-field-description"
                    className={end ? SWITCH_FIELD_DESCRIPTION_END : SWITCH_FIELD_DESCRIPTION}
                >
                    {description}
                </p>
            ) : null}
            {disabledReason ? (
                <p
                    id={reasonId}
                    data-slot="switch-field-reason"
                    className={end ? SWITCH_FIELD_REASON_END : SWITCH_FIELD_REASON}
                >
                    {disabledReason}
                </p>
            ) : null}
            {end ? (
                <Switch
                    {...switchProps}
                    className={cn(
                        !bare && SWITCH_FIELD_CONTROL_END,
                        size === 'sm' && SWITCH_FIELD_SMALL,
                        disabledReason && SWITCH_FIELD_FADED,
                    )}
                />
            ) : null}
        </div>
    );
}
