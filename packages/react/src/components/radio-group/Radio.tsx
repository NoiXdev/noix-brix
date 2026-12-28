import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ComponentPropsWithRef, Ref } from 'react';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { useRadioGroup } from './radioGroupContext';
import {
    RADIO_ALONE,
    RADIO_DOT,
    RADIO_INDICATOR,
    RADIO_INDICATOR_FOCUS,
    RADIO_INVALID,
    RADIO_LABEL,
    RADIO_OPTION,
} from './radioClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type RadioProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'type' | 'role' | 'tabIndex' | 'disabled' | 'children'
> & {
    /** The value the group is given when this radio is chosen. */
    value: string;
    /** Takes the radio out of use: it stays drawn and is skipped by the keys. */
    disabled?: boolean;
    /**
     * The radio's visible name, drawn beside the circle. Leave it out to draw the circle alone,
     * and name the radio with an `aria-label` or `aria-labelledby` instead.
     */
    label?: string;
};

/**
 * One option of a `RadioGroup` drawn from free content, placed wherever the option belongs: in a
 * row of a `SortableList` or a `DataTable`, say, beside the row's other controls. It is the group's
 * radio circle, with its label beside it or, with no `label`, the circle alone, named then by the
 * `aria-label` or `aria-labelledby` it is given (a radio with no name warns in development).
 *
 * The group holds the value, the name, `disabled` and `invalid`, and the keyboard: the radios are
 * one tab stop, and the arrows walk them in document order, whatever stands between them, choose
 * as they move and wrap at the ends; Home and End jump; Space chooses and Enter does nothing. A
 * disabled radio stays drawn and is skipped. While its group has a `name`, the chosen radio carries
 * the hidden input that submits the value. Outside a group it chooses nothing and warns in
 * development. Other props land on the radio's button, and a `className` is merged over its own.
 *
 * Give each radio of a group its own value. Where two share one, the first of them in the document
 * holds the tab stop and the hidden input, both are drawn chosen, and development warns. The group
 * walks only the radios drawn inside its own element, under no nearer `role="radiogroup"`: a radio
 * in a row a windowed table has not drawn is not walked (Tab then lands on the first drawn one),
 * and a radio portalled out of the group, into a popover say, is never reached by the arrows, and
 * neither is one under an element of the caller's that carries that role.
 */
export function Radio({
    value,
    disabled = false,
    label,
    className,
    ref,
    onClick,
    onKeyDown,
    onKeyUp,
    ...rest
}: RadioProps) {
    const group = useRadioGroup();
    const uid = useId();
    // Kept in state as well as in a ref, so that the render can ask whether this element is the stop.
    const button = useRef<HTMLButtonElement | null>(null);
    const [node, setNode] = useState<HTMLButtonElement | null>(null);
    const own = useCallback((element: HTMLElement | null) => {
        button.current = element as HTMLButtonElement | null;
        setNode(element as HTMLButtonElement | null);
    }, []);
    const buttonRef = useComposedRef(own, ref as Ref<HTMLElement> | undefined);
    const off = group === null || group.disabled || disabled;
    const checked = group !== null && group.current === value;
    const stop = group !== null && group.isStop(node, value, off);

    // Read live by the group, so that a register made once still sees the current state.
    const state = useRef({ value, off });
    useEffect(() => {
        state.current = { value, off };
    });

    const named = !!(label || rest['aria-label'] || rest['aria-labelledby']);
    const inGroup = group !== null;
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        if (!inGroup) {
            console.warn('Warning: `Radio` is outside a `RadioGroup` and chooses nothing.');
        } else if (!named) {
            console.warn(
                'Warning: `Radio` has no accessible name.\n\n' +
                    'Give it a `label` prop, or an `aria-label` or `aria-labelledby` attribute.',
            );
        }
        // Once per mount, as the Vue family's `onMounted`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const register = group?.register;
    useEffect(() => {
        if (register === undefined || button.current === null) return;
        return register(button.current, {
            value: () => state.current.value,
            off: () => state.current.off,
        });
    }, [register]);
    const refresh = group?.refresh;
    useEffect(() => {
        refresh?.();
    }, [refresh, value, off]);

    return (
        <>
            <button
                {...rest}
                ref={buttonRef}
                type="button"
                role="radio"
                data-slot="radio-option"
                aria-checked={checked}
                aria-disabled={off ? 'true' : undefined}
                aria-labelledby={label ? `${uid}-label` : rest['aria-labelledby']}
                tabIndex={stop ? 0 : -1}
                className={cn(label ? RADIO_OPTION : cn(RADIO_OPTION, RADIO_ALONE), className)}
                onClick={(event) => {
                    onClick?.(event);
                    if (group !== null && !off) group.choose(value);
                }}
                onKeyDown={(event) => {
                    onKeyDown?.(event);
                    if (group !== null && button.current !== null) {
                        group.keydown(event, button.current, value, off);
                    }
                }}
                onKeyUp={(event) => {
                    onKeyUp?.(event);
                    // Space already chose on keydown; the click a button makes on its keyup is not
                    // another choice.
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
                {label ? (
                    <span id={`${uid}-label`} data-slot="radio-label" className={RADIO_LABEL}>
                        {label}
                    </span>
                ) : null}
            </button>
            {group?.name && checked && stop ? (
                <input type="hidden" data-slot="radio-input" name={group.name} value={value} />
            ) : null}
        </>
    );
}
