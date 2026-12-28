import { useEffect, useId, useRef } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import type { RadioOption } from './radioOption';
import { isOff, keyTarget, tabStopValue } from './radioKeys';
import {
    CARD,
    CARD_DESCRIPTION,
    CARD_GROUP,
    CARD_ICON,
    CARD_INVALID,
    CARD_REASON,
    CARD_TEXT_PLAIN,
    CARD_TITLE,
    CARD_TITLE_PLAIN,
    RADIO_DOT,
    RADIO_INDICATOR,
} from './radioClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type ChoiceCardsProps = Omit<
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
    /** The options: each a `value` and a `label`, optionally a description, badge, reason and `disabled`. */
    options: RadioOption[];
    /**
     * Names the group for a screen reader. May be left out when the group is given an
     * `aria-labelledby` (a `FormField`'s `attrs` carry one), which names it instead.
     */
    groupLabel?: string;
    /** Greys every card out; none can be chosen. */
    disabled?: boolean;
    /** Sets `aria-required` on the group; an explicit `aria-required` attribute wins over it. */
    required?: boolean;
    /**
     * When given, a hidden input of this name carries the value for a native form while the
     * chosen option is still among the options and neither it nor the group is disabled;
     * otherwise nothing is submitted, as a disabled native radio submits nothing. `required`
     * blocks no submit.
     */
    name?: string;
    /** A glyph in the card's tile, given the option. No tile is drawn without it. */
    icon?: (option: RadioOption) => ReactNode;
};

/**
 * One of a few options as cards, for a choice that needs a title, a sentence and perhaps a glyph
 * each. The whole card is the hit area. A chosen card has a 2px `--primary` edge and the filled
 * radio, and no wash: the edge and the radio carry the state, and the ground stays the card.
 *
 * It takes the same `options` as `RadioGroup` and behaves the same way: a radiogroup named by
 * `groupLabel` or by the `aria-labelledby` it is given, one tab stop, arrows that move and choose
 * and wrap, Home and End, Space to choose, Enter does nothing, disabled cards skipped with their
 * `reason` read with them, and a hidden input when `name` is given. `badge` draws an info badge
 * after the title, read with the card after its description and before its reason.
 */
export function ChoiceCards({
    value,
    defaultValue,
    onValueChange,
    options,
    groupLabel,
    disabled = false,
    required = false,
    name,
    icon,
    className,
    'aria-required': ariaRequired,
    ...rest
}: ChoiceCardsProps) {
    // A group with no `groupLabel`, `aria-label` or `aria-labelledby` has no name. Said once per
    // mount in development, as `Tabs` and `Dialog` say a missing name.
    const named = !!(groupLabel || rest['aria-label'] || rest['aria-labelledby']);
    useEffect(() => {
        if (named || process.env.NODE_ENV === 'production') return;
        console.warn(
            'Warning: `ChoiceCards` has no accessible name.\n\n' +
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
    // What the hidden input submits: a chosen option still among the options, enabled itself and in
    // an enabled group, as a disabled native radio submits nothing.
    const submitted = options.some((o) => o.value === current && !isOff(o, disabled))
        ? current
        : undefined;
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
            data-slot="choice-cards"
            role="radiogroup"
            aria-label={groupLabel}
            aria-required={ariaRequired ?? (required ? 'true' : undefined)}
            aria-disabled={disabled ? 'true' : undefined}
            className={cn(CARD_GROUP, className)}
        >
            {options.map((option, index) => (
                <button
                    key={option.value}
                    ref={(node) => {
                        buttons.current[index] = node;
                    }}
                    type="button"
                    role="radio"
                    data-slot="choice-card"
                    aria-checked={current === option.value}
                    aria-disabled={isOff(option, disabled) ? 'true' : undefined}
                    aria-labelledby={`${uid}-${index}-label`}
                    aria-describedby={
                        [
                            option.description ? `${uid}-${index}-description` : undefined,
                            option.badge ? `${uid}-${index}-badge` : undefined,
                            option.reason ? `${uid}-${index}-reason` : undefined,
                        ]
                            .filter(Boolean)
                            .join(' ') || undefined
                    }
                    tabIndex={option.value === tabStop ? 0 : -1}
                    className={cn(CARD, CARD_INVALID)}
                    onClick={() => choose(option)}
                    onKeyDown={(event) => onKeyDown(event, index)}
                    onKeyUp={(event) => {
                        // Space already chose on keydown; the click a button makes on its keyup is
                        // not another choice.
                        if (event.key === ' ') event.preventDefault();
                    }}
                >
                    {icon ? (
                        <span data-slot="choice-card-icon" className={CARD_ICON}>
                            {icon(option)}
                        </span>
                    ) : null}
                    <span
                        data-slot="choice-card-title"
                        className={cn(CARD_TITLE, icon ? undefined : CARD_TITLE_PLAIN)}
                    >
                        <span id={`${uid}-${index}-label`} data-slot="radio-label">
                            {option.label}
                        </span>
                        {option.badge ? (
                            <Badge id={`${uid}-${index}-badge`} tone="info">
                                {option.badge}
                            </Badge>
                        ) : null}
                    </span>
                    <span
                        data-slot="radio-indicator"
                        aria-hidden="true"
                        className={RADIO_INDICATOR}
                    >
                        <span data-slot="radio-dot" className={RADIO_DOT} />
                    </span>
                    {option.description ? (
                        <span
                            id={`${uid}-${index}-description`}
                            data-slot="radio-description"
                            className={cn(CARD_DESCRIPTION, icon ? undefined : CARD_TEXT_PLAIN)}
                        >
                            {option.description}
                        </span>
                    ) : null}
                    {option.reason ? (
                        <span
                            id={`${uid}-${index}-reason`}
                            data-slot="radio-reason"
                            className={cn(CARD_REASON, icon ? undefined : CARD_TEXT_PLAIN)}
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
