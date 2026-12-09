import { formatLabel, matchesOption, optionSections } from '@noix-dev/brix-core';
import {
    Fragment,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type {
    ChangeEvent,
    ComponentPropsWithRef,
    CSSProperties,
    KeyboardEvent,
    MouseEvent,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { Chip } from '../chip';
import { CheckIcon, ChevronDownIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import {
    OPTION_CREATE,
    OPTION_CREATE_ACTIVE,
    OPTION_DESCRIPTION,
    OPTION_EMPTY,
    OPTION_GROUP,
    OPTION_HINT,
    OPTION_LABEL,
    OPTION_LIST,
    OPTION_LOADING,
    OPTION_PANEL,
    OPTION_ROW,
    OPTION_ROW_ACTIVE,
    OPTION_ROW_PARTS,
} from '../search-select/optionRowClasses';
import {
    MULTI_AVATAR,
    MULTI_BOX,
    MULTI_BOX_DISABLED,
    MULTI_BOX_READONLY,
    MULTI_CHEVRON,
    MULTI_CHIPS,
    MULTI_CHIP_ITEM,
    MULTI_CHIP_MISSING,
    MULTI_INPUT,
    MULTI_LIST_NAME,
    MULTI_LIVE,
    MULTI_REASON,
    MULTI_ROOT,
    MULTI_ROW,
    MULTI_ROW_DISABLED,
    MULTI_ROW_FADED,
    MULTI_TICK,
    MULTI_TICK_BOX,
    MULTI_TICK_BOX_ON,
} from './multiSelectClasses';
import type { MultiSelectOption } from './types';

export type MultiSelectProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'children' | 'className' | 'type' | 'placeholder'
> & {
    /** The chosen ids, in the order they were chosen. */
    value?: string[];
    /** The ids the field starts with while it keeps its own value. */
    defaultValue?: string[];
    /** The chosen ids, in the order they were chosen. */
    onValueChange?: (value: string[]) => void;
    /** The text typed, debounced by a quarter of a second. Only reported with `serverFilter`. */
    onSearch?: (term: string) => void;
    /** The term typed in the quick-create row's offer, trimmed, when that row is chosen. */
    onCreate?: (term: string) => void;
    /** The options to choose from, each a `value` and a `label`. */
    options: readonly MultiSelectOption[];
    /** What the chips are called in the chip list's name; the label contract's "Chosen". */
    listLabel?: string;
    /** The most values that can be chosen. At the limit the picker shuts by itself. */
    max?: number;
    /** Shuts the picker, not the chips: the list does not open and the chips stay removable. */
    pickerDisabled?: boolean;
    /** Why the picker is shut, drawn under the box. At `max` the label contract says it. */
    pickerDisabledReason?: string;
    /** Fades the field and takes every part of it out of use. */
    disabled?: boolean;
    /** Draws the chips without remove buttons and never opens the list. */
    readonly?: boolean;
    /** The label of a chip whose value no option holds. Without it the chip shows the id. */
    missingLabel?: (id: string) => string;
    /** How many chips are drawn before a "+N more" chip folds the rest away. */
    maxVisible?: number;
    /** The query input's placeholder; the label contract's `search` when not given. */
    placeholder?: string;
    /** Overrides the label contract's `noMatches` for the empty list. */
    emptyText?: string;
    /** Shows a loading line in place of the list while the caller fetches options. */
    loading?: boolean;
    /** Stops filtering locally: typing calls a debounced `onSearch` and `options` is the answer. */
    serverFilter?: boolean;
    /** With `serverFilter`, opening the list calls `onSearch` with `''` at once. */
    searchOnOpen?: boolean;
    /** Offers a quick-create row for a typed term that matches no option exactly. */
    creatable?: boolean;
    /** Lands on the root, around the box and the reason line. */
    className?: string;
};

const GAP = 4;

interface Placed {
    left: number;
    top: number;
    width: number;
}

/** The options in the order they are drawn: grouped, as `SearchSelect` draws them. */
function drawOrder(list: readonly MultiSelectOption[]): readonly MultiSelectOption[] {
    if (!list.some((o) => o.group !== undefined && o.group !== '')) {
        return list;
    }
    return optionSections(list).flatMap((section) => section.options);
}

function hasParts(option: MultiSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/**
 * `SearchSelect` for several values: the value is an array of string ids in the order they were
 * chosen, and the chips in the box show that order. A chosen option stays in the list, ticked, so
 * it can be unticked there; the option rows, the panel, the groups, the descriptions and hints,
 * loading, the empty line and the create row are `SearchSelect`'s.
 *
 * The query input after the chips is the `combobox`, and it is what a `FormField` wires: every
 * DOM prop (`id`, `aria-describedby`, `aria-labelledby`, `aria-required`, `aria-invalid`) lands
 * on it, `aria-invalid` on the box too, and `className` on the root. A consumer's `onKeyDown` and
 * `onChange` run before the field's own. The chips are a list named "{listLabel}: {count}". Tab
 * reaches each chip's remove button in chip order, then the input.
 *
 * In the input: ArrowDown and ArrowUp open the list and move, stopping at the ends (ArrowUp with
 * nothing highlighted enters at the last row); Home and End jump; Enter ticks or unticks the
 * highlighted row and keeps the list open; Escape closes (and is left alone while it is closed);
 * Backspace in an empty query removes the last chip; ArrowLeft at the start of an empty query goes
 * to the last chip's remove button. On a remove button Enter, Space, Delete and Backspace remove
 * the chip, and focus goes to the next chip's button, else to the input; ArrowLeft and ArrowRight
 * move between the buttons, and ArrowRight from the last one goes to the input. Typing opens the
 * list, and so does a press on the box. Closing clears the query. An addition and a removal are
 * announced in a polite live region inside the root, with the count.
 *
 * `disabled` shuts everything: no chip can be removed and the input is disabled. `pickerDisabled`
 * shuts only the picker, and `max` does it by itself once reached: the input is read only, the
 * list does not open, its placeholder says the limit is reached, the reason is drawn under the box
 * and joined to the input's description, and the chips stay removable. `readonly` draws the chips
 * without remove buttons on a dashed edge; the input still takes focus, so the values can be read.
 *
 * A value the options do not hold stays as a chip, in italic, labelled by `missingLabel(id)`, or
 * by the id without it.
 */
export function MultiSelect({
    value,
    defaultValue,
    onValueChange,
    onSearch,
    onCreate,
    options,
    listLabel,
    max,
    pickerDisabled = false,
    pickerDisabledReason,
    disabled = false,
    readonly = false,
    missingLabel,
    maxVisible,
    placeholder,
    emptyText,
    loading = false,
    serverFilter = false,
    searchOnOpen = false,
    creatable = false,
    className,
    ref,
    onKeyDown,
    onChange,
    ...rest
}: MultiSelectProps) {
    const labels = useUiLabels();
    const [model, setModel] = useControllableState<string[]>({
        value,
        defaultValue: defaultValue ?? [],
        onChange: onValueChange,
    });

    const baseId = useId();
    const listId = `${baseId}-list`;
    const nameId = `${baseId}-name`;
    const reasonId = `${baseId}-reason`;

    const rootRef = useRef<HTMLDivElement | null>(null);
    const boxRef = useRef<HTMLDivElement | null>(null);
    const chipsRef = useRef<HTMLUListElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const setInput = useCallback(
        (el: HTMLInputElement | null) => {
            inputRef.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
        },
        [ref],
    );
    const panelRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [term, setTerm] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const [expanded, setExpanded] = useState(false);
    const [announcement, setAnnouncement] = useState('');
    const pendingFocus = useRef<number | null>(null);
    const scrollToActive = useRef(false);

    const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
    const chips = model.map((id) => {
        const option = byValue.get(id);
        return { id, option, label: option?.label ?? missingLabel?.(id) ?? id };
    });
    const folds = maxVisible !== undefined && chips.length > maxVisible;
    const shownChips = folds && !expanded ? chips.slice(0, maxVisible) : chips;
    const hiddenCount = chips.length - shownChips.length;

    const atMax = max !== undefined && model.length >= max;
    // The picker alone is shut: by the prop or by the limit.
    const limited = !disabled && !readonly && (pickerDisabled || atMax);
    const pickerShut = disabled || readonly || limited;
    const removable = !disabled && !readonly;
    const reason = !limited
        ? undefined
        : pickerDisabledReason
          ? pickerDisabledReason
          : atMax
            ? formatLabel(labels.multiSelectMaxReason, { max: max! })
            : '';

    const listName = formatLabel(labels.multiSelectListName, {
        label: listLabel ?? labels.multiSelectListLabel,
        count: model.length,
    });
    const inputPlaceholder = limited
        ? labels.multiSelectLimitReached
        : (placeholder ?? labels.search);
    const emptyMessage = emptyText ?? labels.noMatches;
    const createText = formatLabel(labels.createOption, { term: term.trim() });

    const filtered = useMemo(() => {
        if (serverFilter || term.trim() === '') return options;
        return options.filter((o) => matchesOption(o, term));
    }, [options, serverFilter, term]);
    const drawn = useMemo(() => drawOrder(filtered), [filtered]);

    let rowIndex = 0;
    let groups = 0;
    const sections = optionSections(drawn).map((section) => ({
        key: section.key,
        heading: section.heading,
        headingId: section.heading === undefined ? '' : `${baseId}-group-${groups++}`,
        rows: section.options.map((option) => ({ option, index: rowIndex++ })),
    }));

    const typed = term.trim();
    const showCreate =
        creatable &&
        typed !== '' &&
        !options.some((o) => o.label.toLowerCase() === typed.toLowerCase());
    const rowCount = loading ? 0 : drawn.length + (showCreate ? 1 : 0);
    const createIndex = showCreate ? drawn.length : -1;

    const rowId = (index: number): string => `${baseId}-row-${index}`;
    const activeDescendant =
        open && activeIndex >= 0 && activeIndex < rowCount ? rowId(activeIndex) : undefined;

    // Keep the highlight on the same entry when new results arrive, and drop it if it is gone.
    const [seenDrawn, setSeenDrawn] = useState(drawn);
    if (seenDrawn !== drawn) {
        setSeenDrawn(drawn);
        if (activeIndex === seenDrawn.length) {
            setActiveIndex(showCreate ? drawn.length : -1);
        } else if (activeIndex >= 0 && activeIndex < seenDrawn.length) {
            const kept = seenDrawn[activeIndex]?.value;
            setActiveIndex(drawn.findIndex((o) => o.value === kept));
        }
    }

    // A picker shut while the list is open (the limit, or the prop) closes the list.
    if (open && pickerShut) {
        setOpen(false);
        setTerm('');
        setActiveIndex(-1);
    }

    const emitSearch = useDebouncedCallback((sent: string) => {
        if (open && sent === term) onSearch?.(sent);
    }, 250);

    // The panel is fixed and placed against the box, as `SearchSelect` places its panel.
    const placedRef = useRef<Placed>({ left: 0, top: 0, width: 0 });
    const [placed, setPlaced] = useState<Placed>(placedRef.current);
    const panelStyle: CSSProperties = {
        left: `${placed.left}px`,
        top: `${placed.top}px`,
        width: `${placed.width}px`,
    };

    const position = useCallback((): void => {
        const box = boxRef.current;
        if (box === null) return;
        const rect = box.getBoundingClientRect();
        const panel = panelRef.current;
        const height = panel?.offsetHeight ?? 0;
        const below = window.innerHeight - rect.bottom;
        const flipUp = height > 0 && below < height + GAP && rect.top > below;
        const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;
        // Guarded on a real measurement, as in `SearchSelect`: jsdom reports every box as zero.
        let shiftX = 0;
        let shiftY = 0;
        const landed = panel?.getBoundingClientRect();
        if (landed !== undefined && landed.width > 0) {
            shiftX = placedRef.current.left - landed.left;
            shiftY = placedRef.current.top - landed.top;
        }
        placedRef.current = { left: rect.left + shiftX, top: wantTop + shiftY, width: rect.width };
        setPlaced(placedRef.current);
    }, []);

    useLayoutEffect(() => {
        if (!open) return;
        position();
        const track = { capture: true, passive: true } as const;
        window.addEventListener('scroll', position, track);
        window.addEventListener('resize', position);
        return () => {
            window.removeEventListener('scroll', position, track);
            window.removeEventListener('resize', position);
        };
    }, [open, position]);

    useEffect(() => {
        if (!scrollToActive.current) return;
        scrollToActive.current = false;
        if (activeIndex < 0) return;
        document.getElementById(`${baseId}-row-${activeIndex}`)?.scrollIntoView?.({
            block: 'nearest',
        });
    }, [activeIndex, baseId]);

    // A chip went by its remove button: once the list is drawn without it, focus the button now
    // at its place, else the input.
    useLayoutEffect(() => {
        const index = pendingFocus.current;
        if (index === null) return;
        pendingFocus.current = null;
        const next = chipsRef.current?.querySelectorAll<HTMLButtonElement>('li button')[index];
        if (next !== undefined) next.focus();
        else inputRef.current?.focus();
    });

    /** Says something in the live region; cleared first, so the same words are said again. */
    const announceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function announce(text: string): void {
        setAnnouncement('');
        clearTimeout(announceTimer.current);
        announceTimer.current = setTimeout(() => setAnnouncement(text), 0);
    }
    useEffect(() => () => clearTimeout(announceTimer.current), []);

    function isSkipped(index: number): boolean {
        return index !== createIndex && drawn[index]?.disabled === true;
    }
    function nextIndex(from: number, delta: 1 | -1, count = rowCount): number {
        let next = from;
        for (;;) {
            next += delta;
            if (next < 0 || next > count - 1) return -1;
            if (!isSkipped(next)) return next;
        }
    }
    function highlight(index: number): void {
        if (index < 0) return;
        if (index !== activeIndex) scrollToActive.current = true;
        setActiveIndex(index);
    }
    /** Moves the highlight, passing over disabled rows and stopping at either end. */
    function move(delta: 1 | -1): void {
        highlight(nextIndex(activeIndex, delta));
    }

    function openMenu(start: 'none' | 'first' | 'last' = 'none'): void {
        if (pickerShut) return;
        if (!open) {
            setOpen(true);
            setActiveIndex(-1);
            if (serverFilter && searchOnOpen) onSearch?.('');
            position();
        }
        if (start === 'first') highlight(nextIndex(-1, 1));
        if (start === 'last') highlight(nextIndex(rowCount, -1));
    }

    function closeMenu(): void {
        setOpen(false);
        setTerm('');
        setActiveIndex(-1);
    }

    function add(option: MultiSelectOption): void {
        const next = [...model, option.value];
        setModel(next);
        const said = formatLabel(labels.multiSelectAdded, {
            label: option.label,
            count: next.length,
        });
        if (max !== undefined && next.length >= max) {
            // The picker shuts with this choice: say why once, with it, and close the list.
            const why = pickerDisabledReason ?? formatLabel(labels.multiSelectMaxReason, { max });
            announce(`${said} ${why}`);
            closeMenu();
        } else {
            announce(said);
        }
    }

    function removeAt(index: number): void {
        const chip = chips[index];
        if (chip === undefined) return;
        const next = model.filter((_, i) => i !== index);
        setModel(next);
        announce(formatLabel(labels.multiSelectRemoved, { label: chip.label, count: next.length }));
    }

    function toggle(option: MultiSelectOption): void {
        if (option.disabled || pickerShut) return;
        const at = model.indexOf(option.value);
        if (at >= 0) removeAt(at);
        else add(option);
    }

    function create(): void {
        onCreate?.(term.trim());
        setTerm('');
        setActiveIndex(-1);
    }

    function confirmActive(): void {
        if (activeIndex < 0 || activeIndex >= rowCount) return;
        if (activeIndex === createIndex) {
            create();
            return;
        }
        const option = drawn[activeIndex];
        if (option) toggle(option);
    }

    function removeFromChip(index: number): void {
        if (!removable) return;
        pendingFocus.current = index;
        removeAt(index);
    }

    /** The remove buttons and the fold toggle, in order: the box's controls before the input. */
    function boxButtons(): HTMLButtonElement[] {
        return Array.from(boxRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        onKeyDown?.(event);
        const input = event.currentTarget;
        switch (event.key) {
            case 'ArrowDown':
                if (pickerShut) return;
                event.preventDefault();
                if (!open) openMenu('first');
                else move(1);
                break;
            case 'ArrowUp':
                if (pickerShut) return;
                event.preventDefault();
                if (!open || activeIndex < 0) openMenu('last');
                else move(-1);
                break;
            case 'Home':
            case 'End':
                if (!open) return;
                event.preventDefault();
                highlight(event.key === 'Home' ? nextIndex(-1, 1) : nextIndex(rowCount, -1));
                break;
            case 'Enter':
                // An open list owns Enter, so it never submits the form around it by accident.
                if (!open) return;
                event.preventDefault();
                confirmActive();
                break;
            case 'Escape':
                // Consumed only while the list is open, so a dialog around a closed field hears it.
                if (!open) return;
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
                break;
            case 'Tab':
                if (open) closeMenu();
                break;
            case 'Backspace':
                if (input.value !== '' || !removable || chips.length === 0) return;
                event.preventDefault();
                removeAt(chips.length - 1);
                break;
            case 'ArrowLeft': {
                if (input.value !== '' || input.selectionStart !== 0) return;
                const last = boxButtons().at(-1);
                if (last === undefined) return;
                event.preventDefault();
                last.focus();
                break;
            }
        }
    }

    function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
        onChange?.(event);
        const next = event.target.value;
        setTerm(next);
        setActiveIndex(-1);
        if (!open && next !== '') openMenu();
        if (serverFilter && (open || next !== '')) emitSearch(next);
    }

    /** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
    function onBoxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const target = event.target as HTMLElement;
        if (target.tagName !== 'BUTTON') return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const buttons = boxButtons();
        const at = buttons.indexOf(target as HTMLButtonElement);
        if (at < 0) return;
        event.preventDefault();
        if (event.key === 'ArrowLeft') buttons[Math.max(0, at - 1)]?.focus();
        else if (at === buttons.length - 1) inputRef.current?.focus();
        else buttons[at + 1]?.focus();
    }

    /** A press on the box outside its buttons puts the caret in the input and opens the list. */
    function onBoxClick(event: MouseEvent<HTMLDivElement>): void {
        const target = event.target as HTMLElement;
        if (target.closest('button') !== null) return;
        if (disabled) return;
        inputRef.current?.focus();
        if (open && target.closest('[data-chevron]') !== null) {
            closeMenu();
            return;
        }
        openMenu();
    }

    useClickOutside(rootRef, () => closeMenu(), open);

    const consumerInvalid = rest['aria-invalid'];
    const invalid =
        consumerInvalid !== undefined && consumerInvalid !== false && consumerInvalid !== 'false'
            ? 'true'
            : undefined;
    const described =
        [rest['aria-describedby'], reason ? reasonId : undefined]
            .filter((part) => typeof part === 'string' && part !== '')
            .join(' ') || undefined;

    function renderRow(option: MultiSelectOption, index: number) {
        const ticked = model.includes(option.value);
        const describedBy =
            [
                option.description ? `${rowId(index)}-description` : undefined,
                option.hint ? `${rowId(index)}-hint` : undefined,
            ]
                .filter((id) => id !== undefined)
                .join(' ') || undefined;
        return (
            <li
                key={option.value}
                id={rowId(index)}
                data-slot="multi-select-option"
                data-active={index === activeIndex ? '' : undefined}
                role="option"
                aria-selected={ticked}
                aria-disabled={option.disabled ? true : undefined}
                aria-label={hasParts(option) ? option.label : undefined}
                aria-describedby={describedBy}
                className={cn(
                    OPTION_ROW,
                    MULTI_ROW,
                    hasParts(option) && OPTION_ROW_PARTS,
                    option.disabled && MULTI_ROW_DISABLED,
                    index === activeIndex && OPTION_ROW_ACTIVE,
                )}
                onClick={() => toggle(option)}
                onMouseMove={() => {
                    if (!option.disabled) setActiveIndex(index);
                }}
            >
                <span
                    data-slot="multi-select-box-tick"
                    aria-hidden="true"
                    className={cn(
                        MULTI_TICK_BOX,
                        ticked && MULTI_TICK_BOX_ON,
                        option.disabled && MULTI_ROW_FADED,
                    )}
                >
                    {ticked ? <CheckIcon className={MULTI_TICK} strokeWidth="3" /> : null}
                </span>
                <span className={OPTION_LABEL}>
                    <span className={option.disabled ? MULTI_ROW_FADED : undefined}>
                        {option.label}
                    </span>
                    {option.description ? (
                        <span id={`${rowId(index)}-description`} className={OPTION_DESCRIPTION}>
                            {option.description}
                        </span>
                    ) : null}
                </span>
                {option.hint ? (
                    <span id={`${rowId(index)}-hint`} className={OPTION_HINT}>
                        {option.hint}
                    </span>
                ) : null}
            </li>
        );
    }

    return (
        <div ref={rootRef} data-slot="multi-select" className={cn(MULTI_ROOT, className)}>
            {/* The box is not a control of its own: the input in it is the combobox and the
                buttons in it are the chips' own, so a press on it only hands the caret on. */}
            <div
                ref={boxRef}
                data-slot="multi-select-box"
                aria-invalid={invalid}
                className={cn(
                    MULTI_BOX,
                    readonly && MULTI_BOX_READONLY,
                    disabled && MULTI_BOX_DISABLED,
                )}
                onClick={onBoxClick}
                onKeyDown={onBoxKeyDown}
            >
                {chips.length > 0 ? (
                    <>
                        <span id={nameId} className={MULTI_LIST_NAME}>
                            {listName}
                        </span>
                        <ul
                            ref={chipsRef}
                            data-slot="multi-select-chips"
                            aria-labelledby={nameId}
                            className={MULTI_CHIPS}
                        >
                            {shownChips.map((chip, index) => (
                                <li key={chip.id} className={MULTI_CHIP_ITEM}>
                                    <Chip
                                        label={chip.label}
                                        kind={removable ? 'removable' : 'static'}
                                        tone="neutral"
                                        className={
                                            chip.option === undefined
                                                ? MULTI_CHIP_MISSING
                                                : undefined
                                        }
                                        icon={
                                            chip.option?.avatar ? (
                                                <RecordAvatar
                                                    initials={chip.option.avatar.initials}
                                                    src={chip.option.avatar.src}
                                                    className={MULTI_AVATAR}
                                                    aria-hidden="true"
                                                />
                                            ) : undefined
                                        }
                                        onRemove={() => removeFromChip(index)}
                                    />
                                </li>
                            ))}
                        </ul>
                        {folds ? (
                            <Chip
                                kind="toggle"
                                label={
                                    expanded
                                        ? labels.multiSelectShowFewer
                                        : formatLabel(labels.multiSelectMore, {
                                              count: hiddenCount,
                                          })
                                }
                                aria-label={
                                    expanded
                                        ? labels.multiSelectShowFewer
                                        : formatLabel(labels.multiSelectShowMore, {
                                              count: hiddenCount,
                                          })
                                }
                                pressed={expanded}
                                disabled={disabled}
                                onPressedChange={setExpanded}
                            />
                        ) : null}
                    </>
                ) : null}
                <input
                    {...rest}
                    ref={setInput}
                    data-slot="multi-select-input"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-expanded={open}
                    aria-controls={open ? listId : undefined}
                    aria-activedescendant={activeDescendant}
                    aria-invalid={invalid}
                    aria-describedby={described}
                    disabled={disabled}
                    readOnly={readonly || limited}
                    placeholder={inputPlaceholder}
                    value={term}
                    className={MULTI_INPUT}
                    onKeyDown={onInputKeyDown}
                    onChange={onInputChange}
                />
                <span data-chevron="" aria-hidden="true" className={MULTI_CHEVRON}>
                    <ChevronDownIcon />
                </span>
            </div>
            {reason ? (
                <span id={reasonId} data-slot="multi-select-reason" className={MULTI_REASON}>
                    {reason}
                </span>
            ) : null}
            <span role="status" aria-live="polite" className={MULTI_LIVE}>
                {announcement}
            </span>

            {open ? (
                <div
                    ref={panelRef}
                    data-slot="multi-select-panel"
                    style={panelStyle}
                    className={OPTION_PANEL}
                >
                    {/* The list never takes focus: mousedown is held so a click cannot move it
                        out of the input, and tabindex -1 keeps a scrolling list from being a tab
                        stop. */}
                    <ul
                        id={listId}
                        role="listbox"
                        aria-multiselectable="true"
                        tabIndex={-1}
                        aria-labelledby={rest['aria-labelledby']}
                        className={OPTION_LIST}
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        {loading ? (
                            <li className={OPTION_LOADING}>{labels.loadingResults}</li>
                        ) : (
                            <>
                                {sections.map((section) =>
                                    section.heading !== undefined ? (
                                        <li
                                            key={section.key}
                                            role="group"
                                            aria-labelledby={section.headingId}
                                        >
                                            <div id={section.headingId} className={OPTION_GROUP}>
                                                {section.heading}
                                            </div>
                                            <ul role="none">
                                                {section.rows.map((row) =>
                                                    renderRow(row.option, row.index),
                                                )}
                                            </ul>
                                        </li>
                                    ) : (
                                        <Fragment key={section.key}>
                                            {section.rows.map((row) =>
                                                renderRow(row.option, row.index),
                                            )}
                                        </Fragment>
                                    ),
                                )}
                                {filtered.length === 0 && !showCreate ? (
                                    <li className={OPTION_EMPTY}>{emptyMessage}</li>
                                ) : null}
                                {showCreate ? (
                                    <li
                                        id={rowId(createIndex)}
                                        data-active={createIndex === activeIndex ? '' : undefined}
                                        role="option"
                                        aria-selected="false"
                                        className={cn(
                                            OPTION_CREATE,
                                            createIndex === activeIndex && OPTION_CREATE_ACTIVE,
                                        )}
                                        onClick={create}
                                        onMouseMove={() => setActiveIndex(createIndex)}
                                    >
                                        <span aria-hidden="true" className="font-bold">
                                            ＋
                                        </span>
                                        <span>{createText}</span>
                                    </li>
                                ) : null}
                            </>
                        )}
                    </ul>
                </div>
            ) : null}
        </div>
    );
}
