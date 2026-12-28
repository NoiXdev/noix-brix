import type { RadioOption } from './radioOption';

/**
 * The keyboard arithmetic of a radio group, shared by `RadioGroup` and `ChoiceCards`. It restates
 * `SegmentedChoice`'s `enabledFrom` rather than reaching for a library: a radio group is one tab
 * stop, the arrows move to the next or previous enabled option and choose it, wrapping at the ends,
 * and Home and End jump to the first and last enabled one. The React package holds the same module.
 */

/** Whether an option cannot be chosen: its own `disabled`, or the whole group's. */
export function isOff(option: RadioOption, groupDisabled: boolean): boolean {
    return groupDisabled || option.disabled === true;
}

/**
 * The value of the one option the Tab key lands on: the chosen option while it is enabled, else the
 * first enabled one, and none at all when every option is off.
 */
export function tabStopValue(
    options: readonly RadioOption[],
    value: string | undefined,
    groupDisabled: boolean,
): string | undefined {
    const chosen = options.find((o) => o.value === value && !isOff(o, groupDisabled));
    return (chosen ?? options.find((o) => !isOff(o, groupDisabled)))?.value;
}

/** The index of the next enabled option from `start` in `step` direction, wrapping; -1 for none. */
export function enabledFrom(
    options: readonly RadioOption[],
    groupDisabled: boolean,
    start: number,
    step: 1 | -1,
): number {
    const count = options.length;
    for (let i = 1; i <= count; i += 1) {
        const index = (((start + step * i) % count) + count) % count;
        const option = options[index];
        if (option !== undefined && !isOff(option, groupDisabled)) {
            return index;
        }
    }
    return -1;
}

/**
 * Where a key sends the focus from the option at `from`: an index, -1 when no option is enabled,
 * or `null` when the key is not one this control handles.
 */
export function keyTarget(
    key: string,
    options: readonly RadioOption[],
    groupDisabled: boolean,
    from: number,
): number | null {
    switch (key) {
        case 'ArrowRight':
        case 'ArrowDown':
            return enabledFrom(options, groupDisabled, from, 1);
        case 'ArrowLeft':
        case 'ArrowUp':
            return enabledFrom(options, groupDisabled, from, -1);
        case 'Home':
            return enabledFrom(options, groupDisabled, -1, 1);
        case 'End':
            return enabledFrom(options, groupDisabled, options.length, -1);
        default:
            return null;
    }
}

/**
 * The radios a group drawn from free content holds, in document order, which is the order the
 * arrows walk however the rows that hold them are laid out or sorted. Only the group's own: the
 * radios of a group nested inside it are left out.
 */
export function groupRadios(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('[data-slot="radio-option"]')].filter(
        (radio) => radio.closest('[role="radiogroup"]') === root,
    );
}
