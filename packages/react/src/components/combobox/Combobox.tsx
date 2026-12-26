import { COMBOBOX_LABELS, foldSearch, formatLabel } from '@noix-dev/brix-core';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
    ChangeEvent,
    ComponentPropsWithRef,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { ChevronDownIcon, XIcon } from '../icon';
import { OPTION_CREATE, OPTION_CREATE_ACTIVE } from '../search-select/optionRowClasses';

interface Option<T extends string | number> {
    id: T;
    label: string;
}

export type ComboboxProps<T extends string | number = number> = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'children' | 'size' | 'type' | 'role' | 'autoComplete'
> & {
    /**
     * The chosen option's id, or `null` for none. `null` is a controlled, empty field. `T` is the
     * id type, a number or a string, taken from the ids in `options`.
     */
    value?: T | null;
    /** The option the field starts on while it keeps its own. */
    defaultValue?: T | null;
    /** The chosen option's id, or `null` when the field is cleared. */
    onValueChange?: (id: T | null) => void;
    /**
     * The text typed, debounced by a quarter of a second. A pick, a create or a clear drops the
     * one still waiting, which is for text the field no longer shows. A search reported before
     * that stays the last one sent, so a caller that filters its options by the term resets
     * them on `onValueChange` and `onCreate`.
     */
    onSearch?: (term: string) => void;
    /** The term typed in the quick-create row's offer, trimmed, when that row is chosen. */
    onCreate?: (term: string) => void;
    /**
     * The options to show for the current search, each an `id` (a number or a string) and a
     * `label`; the caller supplies them.
     */
    options: readonly Option<T>[];
    // The component does not check for a `FormField`: it sets `aria-label` from this prop whenever
    // it is given, and `aria-label` out-ranks a `<label for>`.

    /**
     * A short caption inside the field. It is also the field's accessible name whenever it
     * is given, so inside a `FormField` it replaces the visible label as that name. Pass it
     * only where there is no other label, or pass an `aria-label` of your own, which wins.
     */
    label?: string;
    /** Text shown in the empty field. */
    placeholder?: string;
    /** Overrides the label contract's `noMatches` for this field's empty list. */
    emptyText?: string;
    /** Shows a loading line in the list while the caller fetches options. */
    loading?: boolean;
    /** Greys the field out and ignores input. */
    disabled?: boolean;
    /**
     * Offers a quick-create row for a typed term that matches no option's label exactly, compared
     * trimmed and folded as the search folds (case, accents and `ß`).
     */
    creatable?: boolean;
    /**
     * Draws the clear button while a value is chosen; `true` by default. `false` is for a field
     * that always holds a value: no clear button and no Tab stop for one, nothing reports `null`,
     * and a chevron at the field's end shows that it opens a list.
     */
    clearable?: boolean;
    /**
     * The glyph on the clear button. Anything that draws nothing (`undefined`, `null`, `false`,
     * `true`, an empty or whitespace-only string, an empty fragment) draws the package's own
     * cross, as a Vue slot that renders nothing falls back to its default; `0` is content.
     */
    clearIcon?: ReactNode;
    /**
     * The glyph on the chevron drawn with `clearable` off. Anything that draws nothing falls back
     * to the package's own chevron, as `clearIcon` does.
     */
    chevronIcon?: ReactNode;
};

/**
 * A text field that searches a list and picks one entry from it. The list is the caller's:
 * typing reports a debounced `onSearch`, and `options` is whatever the caller answers with.
 *
 * It builds its own listbox rather than leaning on a headless library, so the keyboard is
 * written out here: ArrowDown opens and moves down, ArrowUp moves up, Home and End jump,
 * Enter chooses the highlighted option, Escape closes, and leaving the field closes. The
 * field is always an `<input role="combobox">`, also while a value is chosen, so a keyboard
 * can reach it and change the value without clearing it first.
 *
 * The ids are numbers or strings, and the type follows what `options` holds: a caller who passes
 * numbers gets numbers back. Ids compare with `===`, so `1` and `'1'` are two values.
 *
 * With `creatable`, a typed term that names no option is offered as a last row, the search
 * select's quick-create row: choosing it reports `onCreate` with the trimmed term and closes the
 * list. The component only reports: it adds nothing to `options` and does not change the value.
 *
 * `clearable` (`true` by default) draws a clear button while a value is chosen. With `false` the
 * field has none and reports no `null`, and draws the search select's chevron at its end in its
 * place, hidden from assistive technology; a press on it opens the list.
 *
 * `id` and `aria-describedby` land on the input — which is what a `FormField` hands its
 * control — and `className` and `style` on the outer box. Every other DOM prop lands on the
 * input too, and a handler a consumer passes (`onFocus`, `onClick`, `onChange`, `onKeyDown`)
 * runs beside this component's own. `aria-invalid` is the one that goes to two places, see below.
 */
export function Combobox<T extends string | number = number>({
    value,
    defaultValue,
    onValueChange,
    onSearch,
    onCreate,
    options,
    label,
    placeholder,
    emptyText,
    loading = false,
    disabled = false,
    creatable = false,
    clearable = true,
    clearIcon,
    chevronIcon,
    className,
    style,
    ref,
    onFocus,
    onClick,
    onChange,
    onKeyDown,
    ...rest
}: ComboboxProps<T>) {
    const labels = useFamilyLabels(COMBOBOX_LABELS);
    const [model, setModel] = useControllableState<T | null>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange,
    });

    /**
     * `aria-invalid` is the one attribute that goes to two places. It has to be on the `<input>`,
     * because that is the control assistive technology reads the state from — `rest` already
     * takes it there — and it has to be on the bordered wrapper, because that is the element the
     * invalid edge is drawn on. Routing it only to the input left a field inside a `FormField`
     * printing a red message with no red edge.
     */
    const ariaInvalid = rest['aria-invalid'];

    const listId = useId();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const setInput = useCallback(
        (el: HTMLInputElement | null) => {
            inputRef.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
        },
        [ref],
    );
    const [open, setOpen] = useState(false);
    const [term, setTerm] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const scrollToActive = useRef(false);

    // The quick-create row: offered for a non-empty trimmed term that names no option, compared as
    // `SearchSelect` compares it (trimmed, folded as the search folds: `foldSearch`), and never
    // while the list is loading, which draws no rows at all. It sits one past the last option, so
    // the keyboard can land on either.
    const typedTerm = term.trim();
    const showCreate =
        creatable &&
        !loading &&
        typedTerm !== '' &&
        !options.some((o) => foldSearch(o.label) === foldSearch(typedTerm));
    const rowCount = options.length + (showCreate ? 1 : 0);
    const createIndex = showCreate ? options.length : -1;
    const createText = formatLabel(labels.createOption, { term: typedTerm });

    // New results arrive while the user may already be arrowing through the old ones: keep the
    // highlight on the same entry if it is still there, and drop it if it is not. Adjusted while
    // rendering, from the list the highlight was last placed in, so no frame draws the highlight
    // on the wrong row.
    const [seenOptions, setSeenOptions] = useState(options);
    if (seenOptions !== options) {
        setSeenOptions(options);
        // A highlight on the create row stays on it, which has moved to one past the new last
        // option; left alone it would land on whichever option took its index, and Enter would
        // choose that instead of creating. `SearchSelect` does the same.
        const onCreateRow = activeIndex >= 0 && activeIndex === seenOptions.length;
        const keptId = seenOptions[activeIndex]?.id;
        if (onCreateRow) setActiveIndex(showCreate ? options.length : -1);
        else setActiveIndex(keptId === undefined ? -1 : options.findIndex((o) => o.id === keptId));
    }

    const selectedLabel = options.find((o) => o.id === model)?.label ?? '';
    // While the list is open the field is for typing; closed, it shows what was chosen.
    const shownValue = open && !disabled ? term : selectedLabel;
    const shownPlaceholder =
        open && selectedLabel !== '' ? selectedLabel : (placeholder ?? labels.search);
    const showsList = open && !disabled;

    // The row's DOM id is built from its place in the list, not from its id: a string id may
    // hold whitespace, which an IDREF such as `aria-activedescendant` cannot.
    const optionId = (index: number): string => `${listId}-option-${index}`;
    const activeOption = options[activeIndex];
    const onRow = activeOption !== undefined || (activeIndex >= 0 && activeIndex === createIndex);
    const activeDescendant = showsList && onRow ? optionId(activeIndex) : undefined;

    // A pick, a create and a clear set the field's text, so the search still waiting from the
    // typing before them is dropped: sent after them, it would narrow the caller's list to text
    // nobody sees. Each of the three moves this count on, and a search typed under an older count
    // is not sent, whatever its term (also one emptied to ''), as the Vue family's cancel does.
    // Escape and a focus move close the list but keep the term, and its search is still reported.
    const searchRun = useRef(0);
    const emitSearch = useDebouncedCallback((typed: string, run: number) => {
        if (run === searchRun.current) onSearch?.(typed);
    }, 250);

    // The highlighted row follows the keyboard into view. Only a key asks for it: a row the
    // pointer is over is already where the pointer is.
    useEffect(() => {
        if (!scrollToActive.current) return;
        scrollToActive.current = false;
        rootRef.current?.querySelector('[data-active]')?.scrollIntoView?.({ block: 'nearest' });
    }, [activeIndex, open]);

    function handleChange(event: ChangeEvent<HTMLInputElement>): void {
        onChange?.(event);
        const typed = event.target.value;
        // Closed over a chosen value, the field is showing that value's label, and typing extends
        // it. What the user means is a new search, so the label is taken back off. Doing it here,
        // rather than on the key, also covers paste, composition and virtual keyboards.
        const next =
            !open && selectedLabel !== '' && typed.startsWith(selectedLabel)
                ? typed.slice(selectedLabel.length)
                : typed;
        setTerm(next);
        setOpen(true);
        setActiveIndex(-1);
        emitSearch(next, searchRun.current);
    }
    function show(): void {
        if (disabled) return;
        setOpen(true);
    }
    function close(): void {
        setOpen(false);
        setActiveIndex(-1);
    }
    function pick(option: Option<T>): void {
        searchRun.current += 1;
        setModel(option.id);
        close();
        setTerm('');
    }
    function create(): void {
        searchRun.current += 1;
        onCreate?.(typedTerm);
        close();
        setTerm('');
    }
    function clear(): void {
        searchRun.current += 1;
        setModel(null);
        setTerm('');
        // The button disappears with the value; keep the keyboard where it was.
        inputRef.current?.focus();
    }

    // A press on the chevron opens the list and keeps the focus in the input, also where the input
    // already holds it with the list shut (after Escape), which a focus alone would not reopen. A
    // press while the list is open shuts it.
    function handleChevronMouseDown(event: MouseEvent<HTMLSpanElement>): void {
        event.preventDefault();
        if (disabled) return;
        // A second press shuts the list again, as the search select's trigger does.
        if (open) {
            close();
            return;
        }
        inputRef.current?.focus();
        show();
    }

    function move(to: number): void {
        const last = rowCount - 1;
        if (last < 0) return;
        const next = Math.min(Math.max(to, 0), last);
        if (next !== activeIndex || !open) scrollToActive.current = true;
        setActiveIndex(next);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        onKeyDown?.(event);
        if (disabled) return;
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                if (!open) {
                    show();
                    const chosen = options.findIndex((o) => o.id === model);
                    move(chosen >= 0 ? chosen : 0);
                } else {
                    move(activeIndex + 1);
                }
                break;
            case 'ArrowUp':
                event.preventDefault();
                if (!open) {
                    show();
                    move(rowCount - 1);
                } else {
                    move(activeIndex < 0 ? rowCount - 1 : activeIndex - 1);
                }
                break;
            case 'Home':
                if (open) {
                    event.preventDefault();
                    move(0);
                }
                break;
            case 'End':
                if (open) {
                    event.preventDefault();
                    move(rowCount - 1);
                }
                break;
            case 'Enter':
                if (open) {
                    // An open list owns Enter, so it never submits the form around it by accident.
                    //
                    // And Enter acts on the **active** option and on nothing else, so on a list
                    // narrowed to one entry it does nothing until ArrowDown highlights it. That is
                    // the ARIA combobox pattern rather than an oversight: a list with no highlight
                    // has no selection to confirm, and autoselecting the sole match would commit a
                    // value the user has not looked at. `SearchSelect` agrees, and a user moves
                    // between the two. The cost is one ArrowDown.
                    event.preventDefault();
                    if (activeIndex >= 0 && activeIndex === createIndex) {
                        create();
                        break;
                    }
                    const option = options[activeIndex];
                    if (option !== undefined) pick(option);
                }
                break;
            case 'Escape':
                if (open) {
                    event.preventDefault();
                    close();
                }
                break;
        }
    }

    // Tab (or any focus move) out of the control closes the list. A move to the clear button stays
    // inside. The list itself never takes focus: `onMouseDown` keeps a click from moving it, and
    // `tabIndex={-1}` keeps Tab out of it — a scrolling list is otherwise a tab stop in Chrome.
    function handleBlur(event: FocusEvent<HTMLDivElement>): void {
        const next = event.relatedTarget;
        if (next instanceof Node && rootRef.current?.contains(next)) return;
        close();
    }

    useClickOutside(rootRef, close, open);

    return (
        <div
            ref={rootRef}
            data-slot="combobox"
            style={style}
            className={cn('relative', className)}
            onBlur={handleBlur}
        >
            <div
                data-slot="combobox-field"
                aria-invalid={ariaInvalid}
                className={cn(
                    'border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3',
                    disabled && 'cursor-not-allowed opacity-50',
                )}
            >
                {label ? (
                    <span
                        aria-hidden="true"
                        className="text-[10px] font-bold text-muted-foreground uppercase"
                    >
                        {label}
                    </span>
                ) : null}
                {/* `aria-controls` is gated on the open state because the `<ul>` it names is only
                    rendered then: pointed at an absent id it is a dangling IDREF, which is
                    invalid ARIA. */}
                <input
                    {...rest}
                    ref={setInput}
                    data-testid="combobox-input"
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-expanded={showsList}
                    aria-controls={showsList ? listId : undefined}
                    aria-activedescendant={activeDescendant}
                    aria-label={rest['aria-label'] ?? label}
                    value={shownValue}
                    placeholder={shownPlaceholder}
                    disabled={disabled}
                    className={cn(
                        'min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
                        !open && selectedLabel !== '' && 'truncate',
                    )}
                    onFocus={(event) => {
                        onFocus?.(event);
                        show();
                    }}
                    onClick={(event) => {
                        onClick?.(event);
                        show();
                    }}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                />
                {clearable && model !== null && !disabled ? (
                    <button
                        data-slot="combobox-clear"
                        type="button"
                        aria-label={labels.clearSelection}
                        className="text-muted-foreground hover:text-foreground"
                        onClick={clear}
                    >
                        {nodeOr(clearIcon, <XIcon />)}
                    </button>
                ) : null}
                {/* The search select's chevron, drawn where the field can never be cleared. */}
                {!clearable ? (
                    <span
                        data-slot="combobox-chevron"
                        aria-hidden="true"
                        className="shrink-0 text-muted-foreground"
                        onMouseDown={handleChevronMouseDown}
                    >
                        {nodeOr(chevronIcon, <ChevronDownIcon />)}
                    </span>
                ) : null}
            </div>
            {showsList ? (
                <ul
                    id={listId}
                    role="listbox"
                    tabIndex={-1}
                    className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"
                    onMouseDown={(event) => event.preventDefault()}
                >
                    {loading ? (
                        <li className="px-2 py-1.5 text-xs text-muted-foreground">
                            {labels.loadingResults}
                        </li>
                    ) : options.length === 0 && !showCreate ? (
                        <li className="px-2 py-1.5 text-xs text-muted-foreground">
                            {emptyText ?? labels.noMatches}
                        </li>
                    ) : (
                        <>
                            {options.map((option, index) => (
                                <li
                                    // The type is part of the key: `1` and `'1'` are two options,
                                    // and a bare id would give React one key for both.
                                    key={`${typeof option.id}:${option.id}`}
                                    id={optionId(index)}
                                    data-slot="combobox-option"
                                    role="option"
                                    aria-selected={option.id === model}
                                    data-active={index === activeIndex ? '' : undefined}
                                    data-testid={`combobox-option-${option.id}`}
                                    className={cn(
                                        'cursor-pointer rounded px-2 py-1.5 text-sm',
                                        option.id === model && 'bg-muted font-semibold',
                                        // The wash alone is 1.1-1.3:1 against the list, too faint to be the only sign of
                                        // where the keyboard is, so the highlighted entry also takes the focus colour.
                                        index === activeIndex &&
                                            'bg-accent text-accent-foreground ring-2 ring-inset ring-ring',
                                    )}
                                    onMouseMove={() => setActiveIndex(index)}
                                    onClick={() => pick(option)}
                                >
                                    {option.label}
                                </li>
                            ))}
                            {showCreate ? (
                                <li
                                    id={optionId(createIndex)}
                                    data-slot="combobox-create"
                                    data-testid="combobox-create"
                                    role="option"
                                    aria-selected="false"
                                    data-active={createIndex === activeIndex ? '' : undefined}
                                    className={cn(
                                        // The search select's row: its figures and its recipe deviation
                                        // are in `search-select/optionRowClasses.ts`.
                                        OPTION_CREATE,
                                        createIndex === activeIndex && OPTION_CREATE_ACTIVE,
                                    )}
                                    onMouseMove={() => setActiveIndex(createIndex)}
                                    onClick={create}
                                >
                                    {/* Text, not an icon, so it has no slot; hidden so it is not read as part of the name. */}
                                    <span aria-hidden="true" className="font-bold">
                                        ＋
                                    </span>
                                    <span>{createText}</span>
                                </li>
                            ) : null}
                        </>
                    )}
                </ul>
            ) : null}
        </div>
    );
}
