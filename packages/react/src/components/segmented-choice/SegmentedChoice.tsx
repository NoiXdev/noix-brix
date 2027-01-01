import { useRef } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import type { SegmentedOption } from './segmentedOption';

export type SegmentedChoiceProps<V extends string = string> = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'role'
> & {
    /**
     * The value of the chosen option. Give it and the caller owns it; leave it out and the group
     * keeps its own. `V` is the type of the values, taken from this, `defaultValue`,
     * `onValueChange` and the options: `string`, or a union of literals the options are typed with.
     */
    value?: V;
    /** The value the group starts on while it keeps its own. */
    defaultValue?: V;
    /** Called with the value of the option a person chose. */
    onValueChange?: (value: V) => void;
    /** The options, all drawn side by side: each a `value` and a `label`, optionally disabled. */
    options: SegmentedOption<V>[];
    /** Names the group for a screen reader — it has no visible label of its own. */
    groupLabel: string;
    /** Greys every option out; none can be chosen. */
    disabled?: boolean;
    /** Starts each option's test id (`<prefix>-<value>`) — for two choices on one page that share a value. */
    testidPrefix?: string;
};

/**
 * One of a few options, all of them visible.
 *
 * For choices where seeing the alternatives is part of making the choice —
 * who will be able to read what you are writing, most of all. A closed select
 * hides the answer behind a click at the moment it matters most, and hides the
 * other options entirely.
 *
 * A radiogroup, not a tab set: it picks a value rather than swapping panels.
 * Use it for three or four options; past that the row stops being readable and
 * a select is the better tool.
 *
 * Keyboard, as a native radio group: the group is one tab stop (the chosen option, or the
 * first enabled one while nothing is chosen), and the arrow keys move to the next or previous
 * enabled option and choose it, wrapping at the ends. Home and End jump to the first and last.
 *
 * A LABEL WITH ELEMENTS. An option's `label` takes an element, for a name that needs break points
 * (`<wbr>`) or a glyph beside its words. Its words name the option; one without any takes
 * `ariaLabel`.
 */
export function SegmentedChoice<V extends string = string>({
    value,
    defaultValue,
    onValueChange,
    options,
    groupLabel,
    disabled,
    testidPrefix,
    className,
    ...rest
}: SegmentedChoiceProps<V>) {
    const [current, setCurrent] = useControllableState<V>({
        value,
        // Nothing chosen: the empty value matches no option, as it did before `V`.
        defaultValue: defaultValue ?? ('' as V),
        onChange: onValueChange,
    });
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);

    const isOff = (option: SegmentedOption<V>): boolean =>
        disabled === true || option.disabled === true;

    const choose = (option: SegmentedOption<V>): void => {
        if (isOff(option)) {
            return;
        }
        setCurrent(option.value);
    };

    // The one option the Tab key lands on.
    const chosen = options.find((o) => o.value === current && !isOff(o));
    const tabStop = (chosen ?? options.find((o) => !isOff(o)))?.value;

    const enabledFrom = (start: number, step: 1 | -1): number => {
        const count = options.length;
        for (let i = 1; i <= count; i += 1) {
            const index = (((start + step * i) % count) + count) % count;
            const option = options[index];
            if (option !== undefined && !isOff(option)) {
                return index;
            }
        }
        return -1;
    };

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
        let target = -1;
        switch (event.key) {
            case 'ArrowRight':
            case 'ArrowDown':
                target = enabledFrom(index, 1);
                break;
            case 'ArrowLeft':
            case 'ArrowUp':
                target = enabledFrom(index, -1);
                break;
            case 'Home':
                target = enabledFrom(-1, 1);
                break;
            case 'End':
                target = enabledFrom(options.length, -1);
                break;
            default:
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
            data-slot="segmented-choice"
            role="radiogroup"
            aria-label={groupLabel}
            className={cn(
                'inline-flex flex-wrap gap-0.5 rounded-lg border border-muted-foreground p-0.5',
                // The group is the bordered element, so the invalid edge belongs here and not
                // on the options: a `FormField` hands this control one `aria-invalid`, which
                // lands on the root, and a group of radios is invalid as a group.
                'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                className,
            )}
        >
            {options.map((option, index) => (
                <button
                    key={option.value}
                    ref={(node) => {
                        buttons.current[index] = node;
                    }}
                    data-slot="segmented-choice-option"
                    type="button"
                    role="radio"
                    aria-checked={current === option.value}
                    aria-label={option.ariaLabel}
                    tabIndex={option.value === tabStop ? 0 : -1}
                    disabled={isOff(option)}
                    data-testid={`${testidPrefix ?? 'segmented'}-${option.value}`}
                    className={cn(
                        'rounded-md border border-transparent px-2.5 py-1 text-[11.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
                        current === option.value
                            ? 'border-primary bg-accent-tint text-primary-on-wash'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => choose(option)}
                    onKeyDown={(event) => onKeyDown(event, index)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}
