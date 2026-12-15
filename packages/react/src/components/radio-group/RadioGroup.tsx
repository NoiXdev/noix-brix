import { useEffect, useId, useRef } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import type { RadioOption } from './radioOption';
import { isOff, keyTarget, tabStopValue } from './radioKeys';
import {
    RADIO_DESCRIPTION,
    RADIO_DOT,
    RADIO_GROUP_HORIZONTAL,
    RADIO_GROUP_VERTICAL,
    RADIO_INDICATOR,
    RADIO_INDICATOR_FOCUS,
    RADIO_INVALID,
    RADIO_LABEL,
    RADIO_OPTION,
} from './radioClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type RadioGroupProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'role'
> & {
    /**
     * The value of the chosen option. Give it and the caller owns it; leave it out and the group
     * keeps its own. Once a value has been given the caller owns it, and a later `undefined` is
     * nothing chosen.
     */
    value?: string;
    /** The value the group starts on while it keeps its own. */
    defaultValue?: string;
    /** Called with the value of the option a person chose. */
    onValueChange?: (value: string) => void;
    /** The options: each a `value` and a `label`, optionally a description, a reason and `disabled`. */
    options: RadioOption[];
    /**
     * Names the group for a screen reader. May be left out when the group is given an
     * `aria-labelledby` (a `FormField`'s `attrs` carry one), which names it instead.
     */
    groupLabel?: string;
    /** `vertical` stacks the options, `horizontal` lays them in a row that wraps. */
    orientation?: 'vertical' | 'horizontal';
    /** Greys every option out; none can be chosen. */
    disabled?: boolean;
    /** Sets `aria-required` on the group; an explicit `aria-required` attribute wins over it. */
    required?: boolean;
    /**
     * When given, a hidden input of this name carries the value for a native form, while an option
     * that is still among the options is chosen and the group is enabled; otherwise nothing is
     * submitted, as with native radios. `required` blocks no submit.
     */
    name?: string;
};

/**
 * One of a few options as a list, each a filled circle with a label and, where it helps, a line of
 * description under it. Use it where seeing the alternatives is part of the choice and each one
 * needs a sentence; `SegmentedChoice` is the compact row for short labels, `ChoiceCards` the
 * larger target.
 *
 * A radiogroup named by `groupLabel`, the way `SegmentedChoice` is, or by the `aria-labelledby` it
 * is given: a `FormField`'s label points at no labelable element, so bind the field's `attrs`
 * (which name the group by the label) or pass the label text here as well. A group with no name
 * at all warns in development. Keyboard, as a native radio group: one tab stop (the chosen option,
 * or the first enabled one while nothing is chosen), the arrows move to the next or previous
 * enabled option and choose it, wrapping at the ends, Home and End jump to the first and last,
 * Space chooses and Enter does nothing. A disabled option stays in the tree, is skipped by the
 * keys, and its `reason` is read with it. Give `name` and a hidden input carries the value into a
 * native form.
 */
export function RadioGroup({
    value,
    defaultValue,
    onValueChange,
    options,
    groupLabel,
    orientation = 'vertical',
    disabled = false,
    required = false,
    name,
    className,
    'aria-required': ariaRequired,
    ...rest
}: RadioGroupProps) {
    // A group with no `groupLabel`, `aria-label` or `aria-labelledby` has no name. Said once per
    // mount in development, as `Tabs` and `Dialog` say a missing name.
    const named = !!(groupLabel || rest['aria-label'] || rest['aria-labelledby']);
    useEffect(() => {
        if (named || process.env.NODE_ENV === 'production') return;
        console.warn(
            'Warning: `RadioGroup` has no accessible name.\n\n' +
                'Give it a `groupLabel` prop, or an `aria-label` or `aria-labelledby` attribute.',
        );
        // Once per mount, as the Vue family's `onMounted`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const [current, setCurrent] = useControllableState<string | undefined>({
        value,
        defaultValue,
        onChange: onValueChange as ((next: string | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` is nothing chosen.
        latch: true,
    });
    // What the hidden input submits: a chosen option still among the options, in an enabled group.
    const submitted = !disabled && options.some((o) => o.value === current) ? current : undefined;
    const uid = useId();
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);
    const tabStop = tabStopValue(options, current, disabled);

    const choose = (option: RadioOption): void => {
        if (isOff(option, disabled) || option.value === current) {
            return;
        }
        setCurrent(option.value);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
        if (event.key === ' ') {
            event.preventDefault();
            const option = options[index];
            if (option !== undefined) choose(option);
            return;
        }
        if (event.key === 'Enter') {
            // A button would turn Enter into a click; a radio does not.
            event.preventDefault();
            return;
        }
        // An arrow held with a modifier is the browser's or the system's (history, a text command).
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const target = keyTarget(event.key, options, disabled, index);
        if (target === null) {
            return;
        }
        event.preventDefault();
        const option = options[target];
        if (option === undefined) {
            return;
        }
        choose(option);
        // The caller owns the value and may not take it, so focus follows the key, not the prop.
        buttons.current[target]?.focus();
    };

    return (
        <div
            {...rest}
            data-slot="radio-group"
            role="radiogroup"
            aria-label={groupLabel}
            aria-orientation={orientation}
            aria-required={ariaRequired ?? (required ? 'true' : undefined)}
            aria-disabled={disabled ? 'true' : undefined}
            className={cn(
                orientation === 'horizontal' ? RADIO_GROUP_HORIZONTAL : RADIO_GROUP_VERTICAL,
                className,
            )}
        >
            {options.map((option, index) => (
                <button
                    key={option.value}
                    ref={(node) => {
                        buttons.current[index] = node;
                    }}
                    type="button"
                    role="radio"
                    data-slot="radio-option"
                    aria-checked={current === option.value}
                    aria-disabled={isOff(option, disabled) ? 'true' : undefined}
                    aria-labelledby={`${uid}-${index}-label`}
                    aria-describedby={
                        [
                            option.description ? `${uid}-${index}-description` : undefined,
                            option.reason ? `${uid}-${index}-reason` : undefined,
                        ]
                            .filter(Boolean)
                            .join(' ') || undefined
                    }
                    tabIndex={option.value === tabStop ? 0 : -1}
                    className={RADIO_OPTION}
                    onClick={() => choose(option)}
                    onKeyDown={(event) => onKeyDown(event, index)}
                    onKeyUp={(event) => {
                        // Space already chose on keydown; the click a button makes on its keyup is
                        // not another choice.
                        if (event.key === ' ') event.preventDefault();
                    }}
                >
                    <span
                        data-slot="radio-indicator"
                        aria-hidden="true"
                        className={cn(RADIO_INDICATOR, RADIO_INDICATOR_FOCUS, RADIO_INVALID)}
                    >
                        <span data-slot="radio-dot" className={RADIO_DOT} />
                    </span>
                    <span
                        id={`${uid}-${index}-label`}
                        data-slot="radio-label"
                        className={RADIO_LABEL}
                    >
                        {option.label}
                    </span>
                    {option.description ? (
                        <span
                            id={`${uid}-${index}-description`}
                            data-slot="radio-description"
                            className={RADIO_DESCRIPTION}
                        >
                            {option.description}
                        </span>
                    ) : null}
                    {option.reason ? (
                        <span
                            id={`${uid}-${index}-reason`}
                            data-slot="radio-reason"
                            className={RADIO_DESCRIPTION}
                        >
                            {option.reason}
                        </span>
                    ) : null}
                </button>
            ))}
            {name && submitted !== undefined ? (
                <input type="hidden" data-slot="radio-input" name={name} value={submitted} />
            ) : null}
        </div>
    );
}
