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
    ComponentPropsWithRef,
    CSSProperties,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { ChevronDownIcon, SearchIcon, XIcon } from '../icon';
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
    OPTION_ROW_CHOSEN,
    OPTION_ROW_DISABLED,
    OPTION_ROW_HINTED,
    OPTION_ROW_PARTS,
} from './optionRowClasses';
import type { SearchSelectOption } from './types';

export type SearchSelectProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'defaultValue' | 'children' | 'className'
> & {
    /** The chosen option's value, or `null` for none. `null` is a controlled, empty select. */
    value?: string | number | null;
    /** The value the select starts on while it keeps its own. */
    defaultValue?: string | number | null;
    /** The chosen option's value, or `null` when the select is cleared. */
    onValueChange?: (value: string | number | null) => void;
    /** The term typed in the quick-create row's offer, trimmed, when that row is chosen. */
    onCreate?: (term: string) => void;
    /**
     * The text typed, debounced by a quarter of a second. Only reported when `serverFilter` is set;
     * with `searchOnOpen` too, opening the list reports `''` at once. A search still waiting when
     * the list closes is dropped.
     */
    onSearch?: (term: string) => void;
    /**
     * The options to choose from, each a `value` and a `label`, optionally disabled, described,
     * hinted, grouped and placed in a tree.
     */
    options: readonly SearchSelectOption[];
    /** The trigger's text while nothing is chosen; `Select…` when not given. */
    placeholder?: string;
    /**
     * The trigger's text while `value` is a value no option holds, so a stored value the list no
     * longer offers is shown rather than read as empty. An option that holds the value wins.
     * Without it such a value shows the placeholder.
     */
    selectedLabel?: string;
    /**
     * With `serverFilter`, opening the list calls `onSearch` with `''` at once, not debounced, so
     * a remote list loads its first page. Without `serverFilter` it does nothing.
     */
    searchOnOpen?: boolean;
    /** Overrides the label contract's `search` for this control's search field. */
    searchPlaceholder?: string;
    /** Overrides the label contract's `noMatches` for this control's empty list. */
    emptyText?: string;
    /** Draws a clear button beside the trigger while a value is chosen; on by default. */
    clearable?: boolean;
    /** Shows a loading line in place of the list while the caller fetches options. */
    loading?: boolean;
    /** Offers a quick-create row for a typed term that matches no option exactly. */
    creatable?: boolean;
    // When true the component stops filtering locally and defers to the parent,
    // which reacts to `onSearch` and feeds back a pre-filtered `options` list.
    serverFilter?: boolean;
    /** Lands on the outer box, which is what the panel is measured against. */
    className?: string;
    /**
     * The arrow at the trigger's end. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an empty or
     * whitespace-only string, an empty fragment) draws the package's own chevron, as a Vue slot that renders
     * nothing falls back to its default; `0` is content.
     */
    chevronIcon?: ReactNode;
    /**
     * The glyph beside the search field. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an empty or
     * whitespace-only string, an empty fragment) draws the package's own magnifier, as a Vue slot that renders
     * nothing falls back to its default; `0` is content.
     */
    searchIcon?: ReactNode;
    /**
     * The glyph on the clear button. Anything that draws nothing (`undefined`, `null`, `false`, `true`, an empty or
     * whitespace-only string, an empty fragment) draws the package's own cross, as a Vue slot that renders
     * nothing falls back to its default; `0` is content.
     */
    clearIcon?: ReactNode;
};

/** The gap between the trigger and the panel. */
const GAP = 4;

/**
 * The options in the order they are drawn: grouped, groups in the order of their first option,
 * the ungrouped ones as one run at the place of the first of them. Without a group the list is
 * returned as it is, the same array, so nothing downstream sees a change.
 */
function drawOrder(list: readonly SearchSelectOption[]): readonly SearchSelectOption[] {
    if (!list.some((o) => o.group !== undefined && o.group !== '')) {
        return list;
    }
    return optionSections(list).flatMap((section) => section.options);
}

interface Section {
    key: string;
    /** The group's heading, or `undefined` for the unheaded run. */
    heading: string | undefined;
    headingId: string;
    rows: { option: SearchSelectOption; index: number }[];
}

/** A row with a second line or a hint draws its label in a block of its own. */
function hasParts(option: SearchSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/** The path names the row; a row with parts is named by its text, so they only describe it. */
function rowName(option: SearchSelectOption): string | undefined {
    if (option.path !== undefined) {
        return option.path;
    }
    return hasParts(option) ? option.label : undefined;
}

interface Placed {
    left: number;
    top: number;
    width: number;
}

/**
 * A button that opens a searchable list and picks one entry from it. Matching is local unless
 * `serverFilter` is set, in which case typing reports a debounced `onSearch` and `options` is
 * whatever the caller answers with.
 *
 * The control is two focusable things side by side, never one inside the other: the trigger
 * (`role="combobox"`, which carries `id` and `aria-describedby`, so a `FormField` names it) and,
 * while a value is chosen, a real clear button. Opening moves focus into the search field.
 * From there: ArrowDown and ArrowUp move and stop at the ends (ArrowUp with nothing
 * highlighted enters at the last row), Home and End jump, Enter chooses the
 * highlighted entry, Escape closes, and Tab closes and carries on from the trigger. Inside the
 * package's `Dialog` one Escape closes the list and leaves the dialog open: while the list is
 * open an Escape aimed anywhere inside the root (the clear button too) closes it from a
 * capture-phase listener on `window` and is cancelled, so a consumer's `onKeyDown` sees it
 * already cancelled (`lib/useEscapeGuard.ts`). Whatever
 * closes it from the keyboard or from a click inside it puts focus back on the trigger, so the
 * keyboard is never left on a field that has just been removed.
 *
 * **A migrating test types, presses ArrowDown, then Enter.** Enter chooses the highlighted row
 * and nothing else, so a list narrowed to one entry by typing still needs one ArrowDown before
 * Enter picks it (the ARIA combobox pattern; `Combobox` agrees). No row is highlighted for you.
 *
 * **An option may carry more than a label.** `description` is a second line under it and `hint`
 * a short text at the row's end; the row's `aria-describedby` names them, description first, and
 * the label alone names the row. `group` heads the option's group: groups are `role="group"`
 * items named by their heading, in the order of their first option, and options without one are
 * an unheaded run at the place of the first of them. A tree is a flat list too, in the order it
 * is drawn: `depth` indents a row one step per level and `path` names it with its place, and
 * while a term is typed every match is shown flat, by its path where it has one. Give `path` with
 * `depth`: the indent is only seen, and the path is what tells a match's place, to a screen
 * reader and while searching alike. The search matches the label,
 * the description, the hint and the path. Without any of these the list is drawn as before.
 *
 * **A value no option holds is kept.** The trigger shows `selectedLabel` for it (or the
 * placeholder without one), the clear button shows, and nothing is reported until the user picks.
 *
 * `className` lands on the outer box, which is what the panel is measured against. Every other
 * DOM prop lands on the trigger, and a handler a consumer passes (`onClick`, `onKeyDown`) runs
 * beside this component's own. The trigger's own `type`, `role`, `aria-haspopup`,
 * `aria-expanded` and `aria-controls` come after the consumer's props and cannot be overwritten.
 */
export function SearchSelect({
    value,
    defaultValue,
    onValueChange,
    onCreate,
    onSearch,
    options,
    id,
    placeholder = 'Select…',
    selectedLabel,
    searchOnOpen = false,
    searchPlaceholder,
    emptyText,
    disabled = false,
    clearable = true,
    loading = false,
    creatable = false,
    serverFilter = false,
    className,
    chevronIcon,
    searchIcon,
    clearIcon,
    ref,
    onClick,
    onKeyDown,
    ...rest
}: SearchSelectProps) {
    const labels = useUiLabels();
    const [model, setModel] = useControllableState<string | number | null>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange,
    });

    const listId = useId();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const setTrigger = useCallback(
        (el: HTMLButtonElement | null) => {
            triggerRef.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
        },
        [ref],
    );
    const searchRef = useRef<HTMLInputElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [term, setTerm] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const scrollToActive = useRef(false);

    /**
     * The strings around the list come from the shared label contract, which is this package's
     * only i18n mechanism; `searchPlaceholder` and `emptyText` beat it for one call site. The
     * create row's wording is a template rather than a prefix the component glues the query
     * onto: the quotation marks and the word order differ by language, and only the catalogue
     * knows them — the German wording puts the query first.
     */
    const searchText = searchPlaceholder ?? labels.search;
    const emptyMessage = emptyText ?? labels.noMatches;
    const createText = formatLabel(labels.createOption, { term: term.trim() });

    // What the trigger shows: the chosen option's label, else `selectedLabel` for a value no
    // option holds, else nothing (and the placeholder is drawn).
    const chosen = options.find((o) => o.value === model);
    const shownLabel =
        chosen !== undefined ? chosen.label : model !== null ? (selectedLabel ?? '') : '';

    // A non-empty trimmed term: matches are shown flat, by their path.
    const searching = term.trim() !== '';

    const filtered = useMemo(() => {
        if (serverFilter || term.trim() === '') {
            return options;
        }
        return options.filter((o) => matchesOption(o, term));
    }, [options, serverFilter, term]);

    // The single source for the rows: rendering, the highlight, the row ids and the keyboard all
    // read this list, so the keyboard walks exactly what is drawn.
    const drawn = useMemo(() => drawOrder(filtered), [filtered]);

    const showCreate = (() => {
        const typed = term.trim();
        if (!creatable || typed === '') {
            return false;
        }
        const needle = typed.toLowerCase();
        return !options.some((o) => o.label.toLowerCase() === needle);
    })();

    // Row count spans the options plus the optional quick-create row, so keyboard
    // navigation can land on either.
    // While loading, no row is rendered at all, so none can be counted or pointed at.
    const rowCount = loading ? 0 : drawn.length + (showCreate ? 1 : 0);
    const createIndex = showCreate ? drawn.length : -1;

    const rowId = (index: number): string => `${listId}-row-${index}`;

    // The drawn rows cut into their groups; each row keeps its drawn index.
    let rowIndex = 0;
    let groups = 0;
    const sections: Section[] = optionSections(drawn).map((section) => ({
        key: section.key,
        heading: section.heading,
        headingId: section.heading === undefined ? '' : `${listId}-group-${groups++}`,
        rows: section.options.map((option) => ({ option, index: rowIndex++ })),
    }));

    // The row's text: its path while a term is typed, else its label.
    const rowText = (option: SearchSelectOption): string =>
        searching && option.path !== undefined ? option.path : option.label;

    function describedBy(option: SearchSelectOption, index: number): string | undefined {
        const ids = [
            option.description ? `${rowId(index)}-description` : undefined,
            option.hint ? `${rowId(index)}-hint` : undefined,
        ].filter((id) => id !== undefined);
        return ids.length > 0 ? ids.join(' ') : undefined;
    }

    // A tree row's indent: the row's own `0.5rem` plus `1rem` per level, as an inline
    // `padding-inline-start` so a right-to-left page indents from the right. None while a term
    // is typed: the matches are then shown flat, so a row is never left indented under ancestors
    // the search took away, whether or not it has a path.
    function indentStyle(option: SearchSelectOption): CSSProperties | undefined {
        if (option.depth === undefined || searching) {
            return undefined;
        }
        const level = Number.isFinite(option.depth) ? Math.max(0, Math.floor(option.depth)) : 0;
        return { paddingInlineStart: `${0.5 + level}rem` };
    }
    const activeDescendant =
        open && activeIndex >= 0 && activeIndex < rowCount ? rowId(activeIndex) : undefined;

    // Keep the highlight on the same entry when new results arrive, and drop it if it is gone.
    // Adjusted while rendering, from the list the highlight was last placed in, so no frame
    // draws the highlight on the wrong row.
    const [seenFiltered, setSeenFiltered] = useState(drawn);
    if (seenFiltered !== drawn) {
        setSeenFiltered(drawn);
        // The create row sits one past the last option, so its index moves with the list. Left
        // alone, a highlight on it became a highlight on whichever option took that index — under
        // `serverFilter` with `creatable`, a late result list could leave the keyboard on a real
        // option the user never highlighted, and Enter would choose it instead of creating.
        if (activeIndex === seenFiltered.length) {
            setActiveIndex(showCreate ? drawn.length : -1);
        } else if (activeIndex >= 0 && activeIndex < seenFiltered.length) {
            const kept = seenFiltered[activeIndex]?.value;
            setActiveIndex(drawn.findIndex((o) => o.value === kept));
        }
    }

    // The debounced call reads the latest render, so a search still waiting for a term that is
    // gone (the list closed, or closed and opened again) is dropped: reported after a quick
    // reopen it would overtake `searchOnOpen`'s `''` and fill the list with the old term's answer.
    const emitSearch = useDebouncedCallback((typed: string) => {
        if (open && typed === term) onSearch?.(typed);
    }, 250);

    /**
     * The panel is `fixed` and positioned against the viewport rather than sitting beside the
     * trigger, so no scrolling ancestor can clip it: inside a dialog, an absolutely positioned
     * panel is cut off at the dialog body's edge. It stays in the root's subtree, though, so a
     * `transform` above it (a dialog centred with a translate) makes that ancestor the containing
     * block instead of the viewport; `position` measures where the panel landed and corrects for it.
     */
    const placedRef = useRef<Placed>({ left: 0, top: 0, width: 0 });
    const [placed, setPlaced] = useState<Placed>(placedRef.current);

    const panelStyle: CSSProperties = {
        left: `${placed.left}px`,
        top: `${placed.top}px`,
        width: `${placed.width}px`,
    };

    const position = useCallback((): void => {
        const box = rootRef.current;
        if (box === null) {
            return;
        }

        const rect = box.getBoundingClientRect();
        const panel = panelRef.current;
        const height = panel?.offsetHeight ?? 0;

        const below = window.innerHeight - rect.bottom;
        const flipUp = height > 0 && below < height + GAP && rect.top > below;

        const wantLeft = rect.left;
        const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;

        // Measure where the panel actually landed and shift by the difference. Guarded on a real
        // measurement: jsdom reports every box as zero, and an unguarded correction would read that
        // as a huge offset and walk the panel further away on each call.
        let shiftX = 0;
        let shiftY = 0;
        const landed = panel?.getBoundingClientRect();
        if (landed !== undefined && landed.width > 0) {
            shiftX = placedRef.current.left - landed.left;
            shiftY = placedRef.current.top - landed.top;
        }

        placedRef.current = {
            left: wantLeft + shiftX,
            top: wantTop + shiftY,
            width: rect.width,
        };
        setPlaced(placedRef.current);
    }, []);

    // While open: once the panel exists, place it again (opening can shift the trigger itself,
    // for instance when a dialog stops scrolling) and move focus into the search field. The
    // capture flag on scroll is so a scroll inside a dialog body moves the panel too, not just a
    // scroll of the page.
    useLayoutEffect(() => {
        if (!open) return;
        position();
        searchRef.current?.focus();
        const track = { capture: true, passive: true } as const;
        window.addEventListener('scroll', position, track);
        window.addEventListener('resize', position);
        return () => {
            window.removeEventListener('scroll', position, track);
            window.removeEventListener('resize', position);
        };
    }, [open, position]);

    // The highlighted row follows the keyboard into view. Only a key, or an open over a value,
    // asks for it: a row the pointer is over is already where the pointer is.
    useEffect(() => {
        if (!scrollToActive.current) return;
        scrollToActive.current = false;
        if (activeIndex < 0) return;
        document.getElementById(rowId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `rowId` is derived from `listId`
    }, [activeIndex, open, listId]);

    function openMenu(): void {
        if (disabled) {
            return;
        }
        setOpen(true);
        setTerm('');
        // Open over a value and the highlight starts on it, so the keyboard and the screen reader
        // begin where the choice is. A kept value no option holds highlights nothing.
        setActiveIndex(drawOrder(options).findIndex((o) => o.value === model));
        scrollToActive.current = true;
        position();
        if (serverFilter && searchOnOpen) {
            onSearch?.('');
        }
    }

    /** Closes the list. `restoreFocus` is for closes the keyboard or a click inside the list made. */
    function closeMenu(restoreFocus = false): void {
        setOpen(false);
        setTerm('');
        setActiveIndex(-1);
        if (restoreFocus) {
            triggerRef.current?.focus();
        }
    }

    // Escape while the list is open closes the list and nothing else. It is taken on the window in
    // the capture phase, because a dialog of the overlay engine listens on the document in the
    // capture phase too, and would otherwise close itself on the same press before the field ever
    // saw the key (one Escape, two layers gone). Only a key from inside this control is taken; a
    // repeat or a key mid-composition is swallowed without closing, so a held key or an input
    // method's own Escape does not reach the dialog behind either. Closed, the listener is gone and
    // Escape belongs to whatever is outside.
    useEffect(() => {
        if (!open) return;
        const onEscape = (event: globalThis.KeyboardEvent): void => {
            if (event.key !== 'Escape') return;
            const target = event.target;
            const inside =
                target instanceof Node &&
                (rootRef.current?.contains(target) === true ||
                    panelRef.current?.contains(target) === true);
            if (!inside) return;
            event.stopPropagation();
            if (event.repeat || event.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            closeMenu(true);
        };
        window.addEventListener('keydown', onEscape, true);
        return () => window.removeEventListener('keydown', onEscape, true);
        // `closeMenu` reads refs and setters only, so the listener of the open render stays right.
    }, [open]);

    function toggle(): void {
        if (open) {
            closeMenu(true);
        } else {
            openMenu();
        }
    }

    function pick(option: SearchSelectOption): void {
        if (option.disabled) {
            return;
        }
        setModel(option.value);
        closeMenu(true);
    }

    function createFromTerm(): void {
        onCreate?.(term.trim());
        closeMenu(true);
    }

    function clear(): void {
        setModel(null);
        // The button disappears with the value; keep the keyboard where it was.
        triggerRef.current?.focus();
    }

    function isSkipped(index: number): boolean {
        return index !== createIndex && drawn[index]?.disabled === true;
    }

    /**
     * The first row at or past `from` in the direction of `delta` that is not disabled, or -1
     * when the list ends first. `delta` is always one step, so the bounds check terminates it.
     */
    function nextIndex(from: number, delta: 1 | -1): number {
        let next = from;
        for (;;) {
            next += delta;
            if (next < 0 || next > rowCount - 1) {
                return -1;
            }
            if (!isSkipped(next)) {
                return next;
            }
        }
    }

    function highlight(index: number): void {
        if (index < 0) {
            return;
        }
        if (index !== activeIndex) scrollToActive.current = true;
        setActiveIndex(index);
    }

    /**
     * Moves the highlight by `delta`, passing over disabled options and **stopping** at either
     * end rather than wrapping. The clamp is deliberate: CLAUDE.md's control-state recipe says a
     * listbox-shaped control clamps, `Combobox` clamps, and a user moves between the two
     * interchangeably.
     */
    function move(delta: 1 | -1): void {
        highlight(nextIndex(activeIndex, delta));
    }

    function jump(to: 'first' | 'last'): void {
        // Start one step outside the end, so the first stop is the end itself.
        highlight(to === 'first' ? nextIndex(-1, 1) : nextIndex(rowCount, -1));
    }

    /**
     * Enter acts on the **active** row and on nothing else, so on a list narrowed to one entry it
     * does nothing until ArrowDown highlights it. That is the ARIA combobox pattern rather than an
     * oversight: a list with no highlight has no selection to confirm, and autoselecting the sole
     * match would commit a value the user has not looked at. `Combobox` agrees, and a user moves
     * between the two. The cost is one ArrowDown.
     */
    function confirmActive(): void {
        if (activeIndex < 0 || activeIndex >= rowCount) {
            return;
        }
        if (activeIndex === createIndex) {
            createFromTerm();
            return;
        }
        const option = drawn[activeIndex];
        if (option) {
            pick(option);
        }
    }

    function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                move(1);
                break;
            case 'ArrowUp':
                event.preventDefault();
                // Entering the list from no highlight at all is not an end, so this one case
                // reaches across: ArrowUp opens at the last row, the way `Combobox` does.
                if (activeIndex < 0) {
                    jump('last');
                } else {
                    move(-1);
                }
                break;
            case 'Home':
                event.preventDefault();
                jump('first');
                break;
            case 'End':
                event.preventDefault();
                jump('last');
                break;
            case 'Enter':
                // An open list owns Enter, so it never submits the form around it by accident.
                event.preventDefault();
                confirmActive();
                break;
            // Escape is taken earlier, on the window, while the list is open (see above).
            case 'Tab':
                // Focus goes back to the trigger first and the browser's own Tab then moves on from
                // there (Shift+Tab backwards), instead of from a field that is about to be removed.
                closeMenu(true);
                break;
        }
    }

    function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
        onKeyDown?.(event);
        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !open) {
            event.preventDefault();
            openMenu();
        }
    }

    function onTriggerClick(event: MouseEvent<HTMLButtonElement>): void {
        onClick?.(event);
        toggle();
    }

    useClickOutside(rootRef, () => closeMenu(), open);
    // The package's `Dialog` hears Escape before this field's handler does; while the list is
    // open the guard cancels the key first and closes the list, from any target in the root.
    useEscapeGuard(rootRef, open, () => closeMenu(true));

    // One row, drawn from two places: inside a group and in the unheaded run.
    function renderRow(option: SearchSelectOption, index: number) {
        return (
            <li
                key={option.value}
                id={rowId(index)}
                data-testid={`search-select-option-${option.value}`}
                data-active={index === activeIndex ? '' : undefined}
                role="option"
                aria-selected={option.value === model}
                aria-disabled={option.disabled ? true : undefined}
                aria-label={rowName(option)}
                aria-describedby={describedBy(option, index)}
                style={indentStyle(option)}
                className={cn(
                    OPTION_ROW,
                    hasParts(option) && OPTION_ROW_PARTS,
                    option.hint && OPTION_ROW_HINTED,
                    option.value === model && OPTION_ROW_CHOSEN,
                    option.disabled && OPTION_ROW_DISABLED,
                    index === activeIndex && OPTION_ROW_ACTIVE,
                )}
                onClick={() => pick(option)}
                onMouseMove={() => {
                    if (!option.disabled) setActiveIndex(index);
                }}
            >
                {hasParts(option) ? (
                    <>
                        <span className={OPTION_LABEL}>
                            {rowText(option)}
                            {/* The inks and their figures are in `optionRowClasses.ts`. */}
                            {option.description ? (
                                <span
                                    id={`${rowId(index)}-description`}
                                    data-slot="search-select-description"
                                    className={OPTION_DESCRIPTION}
                                >
                                    {option.description}
                                </span>
                            ) : null}
                        </span>
                        {option.hint ? (
                            <span
                                id={`${rowId(index)}-hint`}
                                data-slot="search-select-hint"
                                className={OPTION_HINT}
                            >
                                {option.hint}
                            </span>
                        ) : null}
                    </>
                ) : (
                    rowText(option)
                )}
            </li>
        );
    }

    return (
        <div ref={rootRef} data-slot="search-select" className={cn('relative w-full', className)}>
            {/* The trigger is a DIRECT child of the slot element, and has to stay one: the
                compact and dense height rules in `packages/tokens/src/density.css` select
                `[data-slot='search-select'] > button`, which is the shape five other slots
                already satisfy. A wrapper around it breaks all four rules with no error and no
                failing test. The root carries `relative`, so the absolutely positioned clear
                button has its containing block here.

                `aria-controls` is gated on the open state because the `<ul>` it names is only
                rendered then: pointed at an absent id it is a dangling IDREF, which is invalid
                ARIA. The search field's own `aria-controls` needs no gate — that field only
                exists while the list does. */}
            <button
                id={id}
                ref={setTrigger}
                data-testid="search-select-trigger"
                disabled={disabled}
                {...rest}
                type="button"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                className="flex h-8 w-full items-center gap-1.5 rounded-lg border border-muted-foreground bg-transparent px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:aria-invalid:ring-destructive/40"
                onClick={onTriggerClick}
                onKeyDown={onTriggerKeyDown}
            >
                <span
                    className={cn(
                        'min-w-0 flex-1 truncate text-left',
                        !shownLabel && 'text-muted-foreground',
                        clearable && model !== null && 'pr-6',
                    )}
                >
                    {shownLabel || placeholder}
                </span>
                <span className="shrink-0 text-muted-foreground">
                    {nodeOr(chevronIcon, <ChevronDownIcon />)}
                </span>
            </button>
            {clearable && model !== null && !disabled ? (
                <button
                    type="button"
                    aria-label={labels.clearSelection}
                    className="absolute top-1/2 right-8 -translate-y-1/2 rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    onClick={clear}
                >
                    {nodeOr(clearIcon, <XIcon />)}
                </button>
            ) : null}

            {open ? (
                <div
                    ref={panelRef}
                    data-testid="search-select-panel"
                    style={panelStyle}
                    className={OPTION_PANEL}
                >
                    <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
                        <span className="shrink-0 text-muted-foreground">
                            {nodeOr(searchIcon, <SearchIcon />)}
                        </span>
                        <input
                            ref={searchRef}
                            data-testid="search-select-search"
                            type="text"
                            autoComplete="off"
                            aria-autocomplete="list"
                            aria-label={searchText}
                            aria-controls={listId}
                            aria-activedescendant={activeDescendant}
                            value={term}
                            placeholder={searchText}
                            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                            onChange={(event) => {
                                const typed = event.target.value;
                                setTerm(typed);
                                setActiveIndex(-1);
                                if (serverFilter) {
                                    emitSearch(typed);
                                }
                            }}
                            onKeyDown={onSearchKeyDown}
                        />
                    </div>
                    {/* The list never takes focus: mousedown is held so a click cannot move it, and
                        tabindex -1 keeps a scrolling list from being a tab stop in Chrome. */}
                    <ul
                        id={listId}
                        role="listbox"
                        tabIndex={-1}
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
                                            data-slot="search-select-group"
                                            aria-labelledby={section.headingId}
                                        >
                                            <div
                                                id={section.headingId}
                                                data-slot="search-select-group-heading"
                                                className={OPTION_GROUP}
                                            >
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
                                        data-testid="search-select-create"
                                        data-active={createIndex === activeIndex ? '' : undefined}
                                        role="option"
                                        aria-selected="false"
                                        className={cn(
                                            // The figures and the recipe deviation are in
                                            // `optionRowClasses.ts`.
                                            OPTION_CREATE,
                                            createIndex === activeIndex && OPTION_CREATE_ACTIVE,
                                        )}
                                        onClick={createFromTerm}
                                        onMouseMove={() => setActiveIndex(createIndex)}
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
                </div>
            ) : null}
        </div>
    );
}
