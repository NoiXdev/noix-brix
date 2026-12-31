import {
    MULTI_SELECT_LABELS,
    dragCopyOf,
    foldSearch,
    formatLabel,
    matchesOption,
    moveItem,
    optionSections,
} from '@noix-dev/brix-core';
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
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    PointerEvent,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { Chip } from '../chip';
import { CheckIcon, ChevronDownIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import {
    OPTION_CREATE,
    OPTION_CREATE_ACTIVE,
    OPTION_EMPTY,
    OPTION_GROUP,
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
    MULTI_CHIP_DRAGGABLE,
    MULTI_CHIP_GHOST,
    MULTI_CHIP_ITEM,
    MULTI_CHIP_MISSING,
    MULTI_COPY,
    MULTI_DRAGGING,
    MULTI_DROP,
    MULTI_INPUT,
    MULTI_LIST_NAME,
    MULTI_LIVE,
    MULTI_OPTION_DESCRIPTION,
    MULTI_OPTION_HINT,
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
    | 'value'
    | 'defaultValue'
    | 'children'
    | 'className'
    | 'type'
    | 'placeholder'
    | 'readOnly'
    | 'role'
    | 'autoComplete'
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
    /**
     * Chosen options the caller knows but `options` does not hold right now, as while
     * `serverFilter` holds only the current results. Used for the chips only and never listed;
     * `options` wins where both hold a value.
     */
    selectedOptions?: readonly MultiSelectOption[];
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
    /**
     * The label of a chip whose value neither `options` nor `selectedOptions` holds. Without it
     * the chip shows the id.
     */
    missingLabel?: (id: string) => string;
    /** How many chips are drawn before a "+N more" chip folds the rest away. */
    maxVisible?: number;
    /**
     * Lets a person change the order of the chips: a chip is dragged by itself, or moved with
     * Alt+ArrowUp and Alt+ArrowDown on its remove button. The value is reported in the new
     * order, once per step or drop.
     */
    reorder?: boolean;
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
    /**
     * Offers a quick-create row for a typed term that matches no option's label exactly, compared
     * trimmed and folded as the search folds (case, accents and `ß`).
     */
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
 * `onChange` run before the field's own; while the list is open an Escape reaches that
 * `onKeyDown` already cancelled, which is what keeps a `Dialog` around the field open
 * (`lib/useEscapeGuard.ts`). The list is named by the input's `aria-labelledby`, else by its
 * `aria-label`. The chips are a list named "{listLabel}: {count}". Tab reaches each chip's
 * remove button in chip order, then the input.
 *
 * In the input: ArrowDown and ArrowUp open the list and move, stopping at the ends (ArrowUp with
 * nothing highlighted enters at the last row); Home and End jump; Enter ticks or unticks the
 * highlighted row and keeps the list open, once per press however long Enter is held; Escape
 * closes the list and nothing else, inside the package's `Dialog` too (and is left alone while
 * the list is closed); Backspace in an empty query removes the last chip, once per press, and
 * while chips are folded behind "+N more" it first unfolds them and says so, so it never removes
 * a value that cannot be seen; ArrowLeft at the start of an empty query closes the list and goes
 * to the last chip's remove button. On a remove button Enter, Space, Delete and Backspace remove
 * the chip, and focus goes to the next chip's button, else to the input; ArrowLeft and ArrowRight
 * move between the buttons, ArrowRight from the last one goes to the input, and Escape closes a
 * list left open. Typing opens the list, and so does a press on the box. Closing clears the query.
 * An addition and a removal are announced in a polite live region inside the root, with the count.
 *
 * `disabled` shuts everything: no chip can be removed, the input is disabled and the chevron is
 * not drawn; the "+N more" toggle still unfolds, because it only shows what is chosen, and it
 * fades once, with the field. `pickerDisabled` shuts only the picker, and `max` does it by itself
 * once reached: the input is read only, the list does not open, the reason is drawn under the box
 * and joined to the input's description, and the chips stay removable; the placeholder says the
 * limit is reached only at `max`. `readonly` draws the chips without remove buttons on a dashed
 * edge, with no chevron and no placeholder; the input still takes focus, so the values can be
 * read.
 *
 * The value is not posted with a form: `name` and `required` land on the query input like every
 * other attribute, so `name` posts the typed query and native `required` checks the query, never
 * the chosen values. Mark a required field with `aria-required` (a `FormField` hands that one),
 * and send the value from the model.
 *
 * A chosen value that neither `options` nor `selectedOptions` holds stays as a chip, in italic,
 * labelled by `missingLabel(id)`, or by the id without it. With `serverFilter`, `options` holds
 * only the current results, so give the chosen options in `selectedOptions` as well: they are
 * drawn as ordinary chips and never listed.
 *
 * With `reorder` the chips can be put in another order. A chip has no handle: a mouse drags it after
 * 4px, a finger after holding it still for 250 ms, and a press that does not drag does what it did.
 * The other chips stand still: the old place is a dashed outline, a copy follows the pointer and a
 * bar shows where it lands; Escape puts it back. On a chip's remove button Alt+ArrowUp and
 * Alt+ArrowDown move it one place earlier or later, once per press however long it is held; the
 * focus stays on the button, and the ends stop it. A move past the last drawn chip, and a drag as
 * it begins, open the fold behind "+N more". Each step says "Position 2 of 4." and a drop where the
 * chip landed. Nothing moves while the field is disabled or read only, or with one chip.
 *
 * While the suggestion list is open, a press anywhere in the control but the input keeps the focus
 * where it is, and focus that leaves the control by any other means (a script, a focus trap,
 * another field) closes the list and stays where it went.
 */
export function MultiSelect({
    value,
    defaultValue,
    onValueChange,
    onSearch,
    onCreate,
    options,
    selectedOptions,
    listLabel,
    max,
    pickerDisabled = false,
    pickerDisabledReason,
    disabled = false,
    readonly = false,
    missingLabel,
    maxVisible,
    reorder = false,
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
    const labels = useFamilyLabels(MULTI_SELECT_LABELS);
    const [model, setModel] = useControllableState<string[]>({
        value,
        defaultValue: defaultValue ?? [],
        onChange: onValueChange,
    });

    const baseId = useId();
    const listId = `${baseId}-list`;
    const nameId = `${baseId}-name`;
    const reasonId = `${baseId}-reason`;
    const moveHintId = `${baseId}-move`;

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
    // The list's state as the last close or commit left it, for the check a focus-out's
    // microtask makes once the event is over.
    const listOpen = useRef(false);
    useLayoutEffect(() => {
        listOpen.current = open;
    }, [open]);
    const [term, setTerm] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const [expanded, setExpanded] = useState(false);
    const [announcement, setAnnouncement] = useState('');
    const pendingFocus = useRef<number | null>(null);
    const scrollToActive = useRef(false);

    // What a chip is drawn from: the options, then the chosen ones the caller knows besides.
    const byValue = useMemo(
        () => new Map([...(selectedOptions ?? []), ...options].map((o) => [o.value, o])),
        [options, selectedOptions],
    );
    const chosen = useMemo(() => new Set(model), [model]);
    // A value may hold one id twice; each chip is keyed by its id and which of those it is.
    const seen = new Map<string, number>();
    const chips = model.map((id) => {
        const option = byValue.get(id);
        const nth = seen.get(id) ?? 0;
        seen.set(id, nth + 1);
        return {
            id,
            key: `${id}#${nth}`,
            option,
            label: option?.label ?? missingLabel?.(id) ?? id,
        };
    });
    const folds = maxVisible !== undefined && chips.length > maxVisible;
    const shownChips = folds && !expanded ? chips.slice(0, maxVisible) : chips;
    const hiddenCount = chips.length - shownChips.length;

    const atMax = max !== undefined && model.length >= max;
    // The picker alone is shut: by the prop or by the limit.
    const limited = !disabled && !readonly && (pickerDisabled || atMax);
    const pickerShut = disabled || readonly || limited;
    const removable = !disabled && !readonly;
    const reorderable = reorder && removable && chips.length > 1;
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
    // Read only, the input searches nothing, so it offers nothing; "Limit reached" is said only at
    // the limit, and a picker the caller shut keeps the caller's placeholder.
    const inputPlaceholder = readonly
        ? undefined
        : limited
          ? atMax
              ? labels.multiSelectLimitReached
              : placeholder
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
        !options.some((o) => foldSearch(o.label) === foldSearch(typed));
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

    // A chip moved with the keyboard: moving its item in the document took the focus from it. A
    // parent that kept the old order left the chip where it was.
    const pendingStep = useRef<{ id: string; from: number; to: number } | null>(null);
    useLayoutEffect(() => {
        const step = pendingStep.current;
        if (step === null) return;
        pendingStep.current = null;
        const at = model[step.to] === step.id ? step.to : step.from;
        chipItems()[at]?.querySelector<HTMLElement>('[data-slot="chip-remove"]')?.focus();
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
        listOpen.current = false;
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

    // ---- Another order: `reorder` ----

    /** The chips' list items in order, without the drop bar's. */
    function chipItems(): HTMLElement[] {
        return Array.from(
            chipsRef.current?.querySelectorAll<HTMLElement>(':scope > li:not([data-slot])') ?? [],
        );
    }

    /** Moves the chip whose remove button is `button` one place, and keeps the focus on it. */
    function stepChip(button: HTMLElement, by: 1 | -1): void {
        const from = chipItems().findIndex((item) => item.contains(button));
        const chip = chips[from];
        const to = from + by;
        if (chip === undefined || to < 0 || to >= chips.length) return;
        // Past the last drawn chip the fold opens, so the moved chip never goes with the focus
        // on it.
        if (to >= shownChips.length) setExpanded(true);
        pendingStep.current = { id: chip.id, from, to };
        setModel(moveItem(model, from, to));
        announce(formatLabel(labels.sortableListMoved, { position: to + 1, count: chips.length }));
    }

    /** The key of the chip a pointer drags, and the picture of it that follows the pointer. */
    const [dragged, setDragged] = useState<string | null>(null);
    const picture = useRef<HTMLElement | null>(null);

    const drag = usePointerDrag(rootRef, {
        axis: 'both',
        containers: () => {
            const element = boxRef.current;
            if (element === null) return [];
            const items = chipItems().flatMap((item, index) => {
                const chip = shownChips[index];
                return chip === undefined ? [] : [{ id: chip.key, element: item }];
            });
            return [{ id: 'chips', element, items, flow: 'wrap' }];
        },
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || previous.phase === 'dragging') return;
            const at = shownChips.findIndex((chip) => chip.key === state.id);
            // Taken before the chip is drawn as its own dashed outline.
            const source = chipItems()[at]?.firstElementChild;
            picture.current = source == null ? null : dragCopyOf(source);
            setDragged(state.id);
            if (open) closeMenu();
            if (folds) setExpanded(true);
        },
        onDrop: ({ id, to }) => {
            const from = chips.findIndex((chip) => chip.key === id);
            setDragged(null);
            const chip = chips[from];
            if (chip === undefined || !reorderable) return;
            if (to.index !== from) setModel(moveItem(model, from, to.index));
            announce(
                formatLabel(labels.sortableListDropped, {
                    label: chip.label,
                    position: to.index + 1,
                    count: chips.length,
                }),
            );
        },
        onCancel: ({ id }) => {
            const at = chips.findIndex((chip) => chip.key === id);
            setDragged(null);
            const chip = chips[at];
            if (chip === undefined) return;
            announce(
                formatLabel(labels.sortableListCancelled, {
                    label: chip.label,
                    position: at + 1,
                    count: chips.length,
                }),
            );
        },
    });

    function onChipPointerDown(key: string, event: PointerEvent<HTMLLIElement>): void {
        // A press on the remove button is the button's.
        if (!reorderable || (event.target as Element).closest('button') !== null) return;
        drag.press(event, key);
    }

    // Where the bar is drawn: before the chip at this index, at the end past the last, or nowhere.
    const dropTarget = dragged === null ? null : drag.state.target;
    const own = shownChips.findIndex((chip) => chip.key === dragged);
    const barAt =
        dropTarget === null || dropTarget.index === own
            ? -1
            : dropTarget.index > own
              ? dropTarget.index + 1
              : dropTarget.index;
    const copying = dragged !== null && drag.state.origin !== null;

    // The copy, placed against the root: the chip at the press, moved with the pointer.
    const copyRef = useRef<HTMLSpanElement | null>(null);
    const dragState = drag.state;
    useLayoutEffect(() => {
        const { origin, translate } = dragState;
        const element = copyRef.current;
        const anchor = rootRef.current;
        if (element === null || anchor === null || origin === null) return;
        // `absolute` places from the padding box, inside the root's own border.
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left - anchor.clientLeft + translate.x}px`;
        element.style.top = `${origin.top - box.top - anchor.clientTop + translate.y}px`;
        element.style.width = `${origin.width}px`;
    }, [dragState, copying]);
    useLayoutEffect(() => {
        if (copying && picture.current !== null) copyRef.current?.replaceChildren(picture.current);
    }, [copying]);

    // Chips drawn under a drag (the fold it opened, a value that changed) are measured again.
    const shownKeys = shownChips.map((chip) => chip.key).join('\n');
    const { remeasure, cancel: cancelDrag } = drag;
    const live = useRef({ remeasure, cancelDrag });
    useLayoutEffect(() => {
        live.current = { remeasure, cancelDrag };
    });
    useLayoutEffect(() => {
        if (dragged !== null) live.current.remeasure();
    }, [shownKeys, dragged]);
    useEffect(() => {
        if (!reorderable && dragged !== null) live.current.cancelDrag();
    }, [reorderable, dragged]);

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
                // A held Enter ticks once.
                if (event.repeat) return;
                confirmActive();
                break;
            case 'Escape':
                // Consumed only while the list is open, so a dialog around a closed field hears it.
                // One an input method composes with is the composition's, and closes nothing.
                if (!open || event.nativeEvent.isComposing || event.keyCode === 229) return;
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
                break;
            case 'Tab':
                if (open) closeMenu();
                break;
            case 'Backspace': {
                if (input.value !== '' || !removable || chips.length === 0) return;
                event.preventDefault();
                // A held Backspace that cleared the query does not run on into the chips.
                if (event.repeat) return;
                const last = chips[chips.length - 1]!;
                if (folds && !expanded) {
                    // Never remove a value the user cannot see: unfold first, and say so.
                    setExpanded(true);
                    announce(
                        formatLabel(labels.multiSelectUnfolded, {
                            count: chips.length,
                            label: last.label,
                        }),
                    );
                    return;
                }
                removeAt(chips.length - 1);
                break;
            }
            case 'ArrowLeft': {
                if (input.value !== '' || input.selectionStart !== 0) return;
                const last = boxButtons().at(-1);
                if (last === undefined) return;
                event.preventDefault();
                // Focus leaves the combobox, so its list closes: Escape on a chip is not the list's.
                if (open) closeMenu();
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
        if (event.key === 'Escape' && open) {
            // A press on a chip can leave the list open; Escape there closes it, and only it.
            event.preventDefault();
            event.stopPropagation();
            closeMenu();
            return;
        }
        const up = event.key === 'ArrowUp';
        if (
            (up || event.key === 'ArrowDown') &&
            event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            reorderable &&
            target.dataset.slot === 'chip-remove'
        ) {
            event.preventDefault();
            if (!event.repeat && dragged === null) stepChip(target, up ? -1 : 1);
            return;
        }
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

    /**
     * While the list is open a press in the control never moves the focus, except into the
     * input, where it places the caret. Left alone, a press on the box around the input or on the
     * panel's edge sends the focus to the nearest focusable ancestor, a dialog say: the focus-out
     * below would close the list, and the box's own click open it again.
     */
    function onRootMouseDown(event: MouseEvent<HTMLDivElement>): void {
        if (open && event.target !== inputRef.current) event.preventDefault();
    }

    /**
     * Focus that leaves the root closes the list, and stays where it went. With no next target (a
     * script's `blur()`, the window losing focus) the focus is read once the move has settled:
     * the window's own blur leaves it on the input, and the list stays open for its return.
     */
    function onRootBlur(event: FocusEvent<HTMLDivElement>): void {
        if (!open) return;
        const box = rootRef.current;
        if (box === null) return;
        const next = event.relatedTarget;
        if (next instanceof Node) {
            if (!box.contains(next)) closeMenu();
            return;
        }
        queueMicrotask(() => {
            if (!listOpen.current) return;
            const active = (box.getRootNode() as Document | ShadowRoot).activeElement;
            if (active === null || !box.contains(active)) closeMenu();
        });
    }
    // The package's `Dialog` hears Escape before this field's handler does; while the list is
    // open the key is cancelled first, so the dialog leaves it to the list.
    useEscapeGuard(rootRef, open, closeMenu);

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
        const ticked = chosen.has(option.value);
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
                        <span
                            id={`${rowId(index)}-description`}
                            className={MULTI_OPTION_DESCRIPTION}
                        >
                            {option.description}
                        </span>
                    ) : null}
                </span>
                {option.hint ? (
                    <span id={`${rowId(index)}-hint`} className={MULTI_OPTION_HINT}>
                        {option.hint}
                    </span>
                ) : null}
            </li>
        );
    }

    return (
        <div
            ref={rootRef}
            data-slot="multi-select"
            className={cn(copying && MULTI_DRAGGING, MULTI_ROOT, className)}
            onMouseDown={onRootMouseDown}
            onBlur={onRootBlur}
        >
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
                                <Fragment key={chip.key}>
                                    {barAt === index ? (
                                        <li
                                            data-slot="multi-select-drop"
                                            aria-hidden="true"
                                            className={MULTI_DROP}
                                        />
                                    ) : null}
                                    <li
                                        className={cn(
                                            MULTI_CHIP_ITEM,
                                            reorderable && MULTI_CHIP_DRAGGABLE,
                                        )}
                                        onPointerDown={(event) =>
                                            onChipPointerDown(chip.key, event)
                                        }
                                    >
                                        <Chip
                                            label={chip.label}
                                            kind={removable ? 'removable' : 'static'}
                                            tone="neutral"
                                            removeDescribedBy={reorderable ? moveHintId : undefined}
                                            className={cn(
                                                chip.option === undefined && MULTI_CHIP_MISSING,
                                                chip.key === dragged && MULTI_CHIP_GHOST,
                                            )}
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
                                </Fragment>
                            ))}
                            {barAt >= shownChips.length ? (
                                <li
                                    data-slot="multi-select-drop"
                                    aria-hidden="true"
                                    className={MULTI_DROP}
                                />
                            ) : null}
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
                {disabled || readonly ? null : (
                    <span data-chevron="" aria-hidden="true" className={MULTI_CHEVRON}>
                        <ChevronDownIcon />
                    </span>
                )}
            </div>
            {reason ? (
                <span id={reasonId} data-slot="multi-select-reason" className={MULTI_REASON}>
                    {reason}
                </span>
            ) : null}
            <span role="status" aria-live="polite" className={MULTI_LIVE}>
                {announcement}
            </span>
            {reorderable ? (
                <span id={moveHintId} data-slot="multi-select-move-hint" hidden>
                    {labels.multiSelectMoveHint}
                </span>
            ) : null}
            {/* Last of the field's own, so that it paints over the box it is dragged across. */}
            {copying ? (
                <span
                    ref={copyRef}
                    data-slot="multi-select-copy"
                    aria-hidden="true"
                    inert
                    className={MULTI_COPY}
                />
            ) : null}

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
                        aria-label={rest['aria-labelledby'] ? undefined : rest['aria-label']}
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
