import { formatLabel, matchesOption } from '@noix-dev/brix-core';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
    ChangeEvent,
    ClipboardEvent,
    ComponentPropsWithRef,
    CSSProperties,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { Chip } from '../chip';
import type { SearchSelectOption } from '../search-select';
import {
    OPTION_DESCRIPTION,
    OPTION_HINT,
    OPTION_LABEL,
    OPTION_LIST,
    OPTION_LOADING,
    OPTION_PANEL,
    OPTION_ROW,
    OPTION_ROW_ACTIVE,
    OPTION_ROW_HINTED,
    OPTION_ROW_PARTS,
} from '../search-select/optionRowClasses';
import {
    TAG_BOX,
    TAG_BOX_DISABLED,
    TAG_BOX_READONLY,
    TAG_CHIPS,
    TAG_CHIP_ITEM,
    TAG_DUPLICATE,
    TAG_FOOT,
    TAG_INPUT,
    TAG_LIST_NAME,
    TAG_LIVE,
    TAG_ROOT,
    TAG_STATUS,
} from './tagInputClasses';

export type TagInputProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'children' | 'className' | 'type' | 'placeholder'
> & {
    /** The tags, in the order they were added. */
    value?: string[];
    /** The tags the field starts with while it keeps its own value. */
    defaultValue?: string[];
    /** The tags, in the order they were added. */
    onValueChange?: (value: string[]) => void;
    /** A refusal's message, or `null` once it is cleared by the next keystroke. */
    onRefusalChange?: (message: string | null) => void;
    /** The text typed, debounced by a quarter of a second. Only reported with `serverFilter`. */
    onSearch?: (term: string) => void;
    /** The keys that commit the text besides Enter; a paste is split on them and on newlines. */
    separators?: string[];
    /** Refuses a tag with the message it returns; `undefined` lets it through. */
    validate?: (tag: string) => string | undefined;
    /** Rewrites a trimmed tag before it is validated and added. */
    normalise?: (tag: string) => string;
    /** Compares tags exactly when looking for a duplicate, instead of ignoring case. */
    caseSensitive?: boolean;
    /** Commits the text when the input loses focus. */
    commitOnBlur?: boolean;
    /** The most tags the field holds. At the limit the input is read only. */
    max?: number;
    /** Draws a tag with the chip's lock and no remove button. */
    isLocked?: (tag: string) => boolean;
    /** Why a locked tag is locked, read after it. */
    lockedReason?: (tag: string) => string | undefined;
    /** Tags to offer while typing, in `SearchSelect`'s option model; a choice adds its value. */
    suggestions?: readonly SearchSelectOption[];
    /** Stops filtering the suggestions locally: typing calls a debounced `onSearch`. */
    serverFilter?: boolean;
    /** Shows a loading line in the suggestion panel while the caller fetches. */
    loading?: boolean;
    /** What the chips are called in the chip list's name; the label contract's "Tags". */
    listLabel?: string;
    /** Fades the field and takes every part of it out of use. */
    disabled?: boolean;
    /** Draws the chips without remove buttons; the input takes focus and commits nothing. */
    readonly?: boolean;
    /** The input's placeholder. At `max` it counts the tags instead. */
    placeholder?: string;
    /** Lands on the root, around the box and the status line. */
    className?: string;
};

const GAP = 4;
/** How long the duplicate's chip stays marked. */
const MARK_MS = 1200;
const DEFAULT_SEPARATORS = [','];

interface Placed {
    left: number;
    top: number;
    width: number;
}

type Outcome =
    | { kind: 'added'; tag: string }
    | { kind: 'empty' }
    | { kind: 'refused'; message: string }
    | { kind: 'duplicate'; tag: string; index: number }
    | { kind: 'full' };

function hasParts(option: SearchSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/**
 * A field whose value is a list of free-text tags, in the order they were added. It is the multi
 * select's box with a free-text input in place of a query: the tags are chips inside the box, and
 * the input follows the last one.
 *
 * Enter and each of `separators` (a comma by default) commit the trimmed text; a separator never
 * becomes part of a tag, and empty text commits nothing. A paste that holds a separator or a
 * newline is split: the parts that pass are added in order, the first part refused stays in the
 * input, and one announcement counts both. Tab and blur do not commit, unless `commitOnBlur`.
 * The family trims and does nothing else: `normalise(tag)` runs before `validate(tag)`, and
 * lowercasing is the caller's, in either.
 *
 * `validate(tag)` refuses with a message: the text stays, the box takes the invalid edge, and
 * `onRefusalChange` carries the message, which a caller hands to a `FormField`'s `error`. The next
 * keystroke clears it (`null`). A tag equal to one already there (ignoring case, unless
 * `caseSensitive`) is not a refusal: nothing is added, the text stays, the existing chip is marked
 * for 1.2 s, and a status line under the box says so until the next keystroke.
 *
 * `isLocked(tag)` draws a tag with the chip's lock and no remove button, and `lockedReason(tag)`
 * is read after it; Backspace in an empty input removes the last tag that is not locked. At `max`
 * the input is read only and its placeholder counts the tags; the chips stay removable.
 *
 * With `suggestions` the input is a `combobox` and typing opens `SearchSelect`'s panel, filtered
 * locally unless `serverFilter` (then `onSearch` is called, debounced, and `loading` draws the
 * loading line). Nothing is highlighted until an arrow is pressed, so Enter commits the typed
 * text unless a suggestion was chosen on purpose; a chosen suggestion commits its `value`.
 * Without suggestions the input is a plain text field.
 *
 * The chips, their keyboard, `disabled`, `readonly` and the `FormField` wiring are the multi
 * select's: every DOM prop lands on the input, `aria-invalid` on the box too, `className` on the
 * root; Tab reaches each chip's remove button, then the input; ArrowLeft at the start of an empty
 * input goes to the last remove button, and ArrowLeft and ArrowRight move between the buttons.
 * Additions, removals, duplicates and pastes are announced in a polite live region in the root.
 */
export function TagInput({
    value,
    defaultValue,
    onValueChange,
    onRefusalChange,
    onSearch,
    separators = DEFAULT_SEPARATORS,
    validate,
    normalise,
    caseSensitive = false,
    commitOnBlur = false,
    max,
    isLocked,
    lockedReason,
    suggestions,
    serverFilter = false,
    loading = false,
    listLabel,
    disabled = false,
    readonly = false,
    placeholder,
    className,
    ref,
    onKeyDown,
    onChange,
    onPaste,
    onBlur,
    ...rest
}: TagInputProps) {
    const labels = useUiLabels();
    const [tags, setTags] = useControllableState<string[]>({
        value,
        defaultValue: defaultValue ?? [],
        onChange: onValueChange,
    });

    const baseId = useId();
    const listId = `${baseId}-list`;
    const nameId = `${baseId}-name`;
    const statusId = `${baseId}-status`;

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
    const [term, setTerm] = useState('');
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [announcement, setAnnouncement] = useState('');
    const [status, setStatus] = useState('');
    const [marked, setMarked] = useState(-1);
    const refusal = useRef<string | null>(null);
    const [refused, setRefused] = useState(false);
    const pendingFocus = useRef<number | null>(null);
    const markTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const announceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(
        () => () => {
            clearTimeout(markTimer.current);
            clearTimeout(announceTimer.current);
        },
        [],
    );

    const atMax = max !== undefined && tags.length >= max;
    const removable = !disabled && !readonly;
    const shut = disabled || readonly || atMax;
    const hasSuggestions = suggestions !== undefined;

    const listName = formatLabel(labels.multiSelectListName, {
        label: listLabel ?? labels.tagInputListLabel,
        count: tags.length,
    });
    const inputPlaceholder =
        atMax && !disabled && !readonly
            ? formatLabel(labels.tagInputCount, { count: tags.length, max: max! })
            : placeholder;

    const locked = (tag: string): boolean => isLocked?.(tag) === true;
    const same = (a: string, b: string): boolean =>
        caseSensitive ? a === b : a.toLowerCase() === b.toLowerCase();

    const shown = useMemo(() => {
        const list = suggestions ?? [];
        const fresh = list.filter(
            (s) =>
                !tags.some((tag) =>
                    caseSensitive
                        ? tag === String(s.value)
                        : tag.toLowerCase() === String(s.value).toLowerCase(),
                ),
        );
        if (serverFilter) return fresh;
        return fresh.filter((s) => matchesOption(s, term));
    }, [suggestions, tags, caseSensitive, serverFilter, term]);
    const rowCount = loading ? 0 : shown.length;
    const panelOpen = open && hasSuggestions && !shut && (loading || shown.length > 0);
    const rowId = (index: number): string => `${baseId}-row-${index}`;
    const active = activeIndex < rowCount ? activeIndex : -1;
    const activeDescendant = panelOpen && active >= 0 ? rowId(active) : undefined;

    /** Says something in the live region; cleared first, so the same words are said again. */
    function announce(text: string): void {
        setAnnouncement('');
        clearTimeout(announceTimer.current);
        announceTimer.current = setTimeout(() => setAnnouncement(text), 0);
    }

    function setRefusal(message: string | null): void {
        if (refusal.current === message) return;
        refusal.current = message;
        setRefused(message !== null);
        onRefusalChange?.(message);
    }

    function markDuplicate(index: number): void {
        clearTimeout(markTimer.current);
        setMarked(index);
        markTimer.current = setTimeout(() => setMarked(-1), MARK_MS);
    }

    /** Judges one piece of text against `list`, without adding it. */
    function judge(text: string, list: readonly string[]): Outcome {
        let tag = text.trim();
        if (tag === '') return { kind: 'empty' };
        if (normalise) tag = normalise(tag).trim();
        if (tag === '') return { kind: 'empty' };
        const message = validate?.(tag);
        if (message !== undefined) return { kind: 'refused', message };
        const index = list.findIndex((existing) => same(existing, tag));
        if (index >= 0) return { kind: 'duplicate', tag, index };
        if (max !== undefined && list.length >= max) return { kind: 'full' };
        return { kind: 'added', tag };
    }

    /** Commits `text` as one tag. Answers whether the text was used up (added). */
    function commit(text: string): boolean {
        if (shut) return false;
        const outcome = judge(text, tags);
        switch (outcome.kind) {
            case 'added':
                setTags([...tags, outcome.tag]);
                announce(formatLabel(labels.tagInputAdded, { tag: outcome.tag }));
                return true;
            case 'refused':
                setRefusal(outcome.message);
                return false;
            case 'duplicate': {
                const said = formatLabel(labels.tagInputDuplicate, { tag: outcome.tag });
                setStatus(said);
                markDuplicate(outcome.index);
                announce(said);
                return false;
            }
            default:
                return false;
        }
    }

    function closeMenu(): void {
        setOpen(false);
        setActiveIndex(-1);
    }

    function commitText(text: string): void {
        if (commit(text)) {
            setTerm('');
            closeMenu();
        }
    }

    function splitParts(text: string): string[] {
        let parts = text.split(/\r?\n/);
        for (const separator of separators) {
            if (separator === '') continue;
            parts = parts.flatMap((part) => part.split(separator));
        }
        return parts;
    }
    function holdsSeparator(text: string): boolean {
        return /[\r\n]/.test(text) || separators.some((s) => s !== '' && text.includes(s));
    }

    /** Splits `text` on the separators and newlines, committing every part in order. Answers
     *  the text left in the input: the first part refused, else nothing. */
    function commitMany(text: string): string {
        if (shut) return text;
        const next = [...tags];
        let added = 0;
        let refusedCount = 0;
        let kept: string | undefined;
        let first: Outcome | undefined;
        for (const part of splitParts(text)) {
            const outcome = judge(part, next);
            if (outcome.kind === 'empty') continue;
            if (outcome.kind === 'added') {
                next.push(outcome.tag);
                added++;
                continue;
            }
            refusedCount++;
            if (kept === undefined) {
                kept = part.trim();
                first = outcome;
            }
        }
        if (added > 0) setTags(next);
        if (first?.kind === 'refused') setRefusal(first.message);
        if (first?.kind === 'duplicate') {
            setStatus(formatLabel(labels.tagInputDuplicate, { tag: first.tag }));
            if (first.index < tags.length) markDuplicate(first.index);
        }
        if (refusedCount === 0 && added === 1) {
            announce(formatLabel(labels.tagInputAdded, { tag: next.at(-1)! }));
        } else if (added + refusedCount > 0) {
            announce(formatLabel(labels.tagInputPasted, { added, refused: refusedCount }));
        }
        closeMenu();
        return kept ?? '';
    }

    function removeAt(index: number): void {
        const tag = tags[index];
        if (tag === undefined || locked(tag)) return;
        setTags(tags.filter((_, i) => i !== index));
        announce(formatLabel(labels.tagInputRemoved, { tag }));
    }

    function removeFromChip(index: number): void {
        if (!removable) return;
        pendingFocus.current = index;
        removeAt(index);
    }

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

    function boxButtons(): HTMLButtonElement[] {
        return Array.from(boxRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    }

    const emitSearch = useDebouncedCallback((sent: string) => onSearch?.(sent), 250);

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
        if (!panelOpen) return;
        position();
        const track = { capture: true, passive: true } as const;
        window.addEventListener('scroll', position, track);
        window.addEventListener('resize', position);
        return () => {
            window.removeEventListener('scroll', position, track);
            window.removeEventListener('resize', position);
        };
    }, [panelOpen, position]);

    function nextIndex(from: number, delta: 1 | -1): number {
        let next = from;
        for (;;) {
            next += delta;
            if (next < 0 || next > rowCount - 1) return -1;
            if (shown[next]?.disabled !== true) return next;
        }
    }
    function highlight(index: number): void {
        if (index < 0) return;
        setActiveIndex(index);
        setTimeout(() => {
            document.getElementById(rowId(index))?.scrollIntoView?.({ block: 'nearest' });
        }, 0);
    }

    function choose(option: SearchSelectOption): void {
        if (option.disabled) return;
        commitText(String(option.value));
    }

    /** The next keystroke clears a refusal and the duplicate's line. */
    function clearNotes(): void {
        setRefusal(null);
        setStatus('');
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        onKeyDown?.(event);
        const input = event.currentTarget;
        if (event.nativeEvent.isComposing) return;
        if (separators.includes(event.key)) {
            event.preventDefault();
            if (!readonly) commitText(term);
            return;
        }
        switch (event.key) {
            case 'Enter':
                if (readonly) return;
                // Enter belongs to the field: it never submits the form around it by accident.
                event.preventDefault();
                if (panelOpen && active >= 0) {
                    const option = shown[active];
                    if (option) choose(option);
                } else {
                    commitText(term);
                }
                break;
            case 'ArrowDown':
            case 'ArrowUp': {
                if (!hasSuggestions || shut) return;
                event.preventDefault();
                setOpen(true);
                const down = event.key === 'ArrowDown';
                if (active < 0) highlight(nextIndex(down ? -1 : rowCount, down ? 1 : -1));
                else highlight(nextIndex(active, down ? 1 : -1));
                break;
            }
            case 'Escape':
                // Consumed only while the panel is open, so a dialog around the field hears it.
                if (!panelOpen) return;
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
                break;
            case 'Tab':
                if (open) closeMenu();
                break;
            case 'Backspace': {
                if (input.value !== '' || !removable) return;
                let last = tags.length - 1;
                while (last >= 0 && locked(tags[last]!)) last--;
                if (last < 0) return;
                event.preventDefault();
                removeAt(last);
                break;
            }
            case 'ArrowLeft': {
                if (input.value !== '' || input.selectionStart !== 0) return;
                const button = boxButtons().at(-1);
                if (button === undefined) return;
                event.preventDefault();
                button.focus();
                break;
            }
        }
    }

    function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
        onChange?.(event);
        clearNotes();
        const next = event.target.value;
        // A separator that reached the text without its key (a phone keyboard, an IME): split.
        if (holdsSeparator(next)) {
            const parts = splitParts(next);
            const tail = parts.pop() ?? '';
            const kept = commitMany(parts.join('\n'));
            // What follows the last separator is still being typed; a refused part, if any, wins.
            setTerm(kept === '' ? tail : kept);
            return;
        }
        setTerm(next);
        setActiveIndex(-1);
        setOpen(next.trim() !== '' && hasSuggestions && !shut);
        if (serverFilter && next.trim() !== '') emitSearch(next);
    }

    function onInputPaste(event: ClipboardEvent<HTMLInputElement>): void {
        onPaste?.(event);
        const text = event.clipboardData?.getData('text') ?? '';
        if (!holdsSeparator(text) || shut) return;
        event.preventDefault();
        clearNotes();
        setTerm(commitMany(`${term}${text}`));
    }

    function onInputBlur(event: FocusEvent<HTMLInputElement>): void {
        onBlur?.(event);
        if (commitOnBlur && !readonly && term.trim() !== '') commitText(term);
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

    /** A press on the box outside its buttons puts the caret in the input. */
    function onBoxClick(event: MouseEvent<HTMLDivElement>): void {
        if ((event.target as HTMLElement).closest('button') !== null) return;
        if (disabled) return;
        inputRef.current?.focus();
    }

    useClickOutside(rootRef, () => closeMenu(), open);

    const consumerInvalid = rest['aria-invalid'];
    const invalid =
        (consumerInvalid !== undefined &&
            consumerInvalid !== false &&
            consumerInvalid !== 'false') ||
        refused
            ? 'true'
            : undefined;
    const described =
        [rest['aria-describedby'], status ? statusId : undefined]
            .filter((part) => typeof part === 'string' && part !== '')
            .join(' ') || undefined;

    return (
        <div ref={rootRef} data-slot="tag-input" className={cn(TAG_ROOT, className)}>
            {/* The box is not a control of its own: a press on it only hands the caret on. */}
            <div
                ref={boxRef}
                data-slot="tag-input-box"
                aria-invalid={invalid}
                className={cn(TAG_BOX, readonly && TAG_BOX_READONLY, disabled && TAG_BOX_DISABLED)}
                onClick={onBoxClick}
                onKeyDown={onBoxKeyDown}
            >
                {tags.length > 0 ? (
                    <>
                        <span id={nameId} className={TAG_LIST_NAME}>
                            {listName}
                        </span>
                        <ul
                            ref={chipsRef}
                            data-slot="tag-input-chips"
                            aria-labelledby={nameId}
                            className={TAG_CHIPS}
                        >
                            {tags.map((tag, index) => (
                                <li key={tag} className={TAG_CHIP_ITEM}>
                                    <Chip
                                        label={tag}
                                        kind={removable ? 'removable' : 'static'}
                                        tone="neutral"
                                        locked={locked(tag)}
                                        lockedReason={locked(tag) ? lockedReason?.(tag) : undefined}
                                        removeLabel={formatLabel(labels.tagInputRemove, { tag })}
                                        className={index === marked ? TAG_DUPLICATE : undefined}
                                        onRemove={() => removeFromChip(index)}
                                    />
                                </li>
                            ))}
                        </ul>
                    </>
                ) : null}
                <input
                    {...rest}
                    ref={setInput}
                    data-slot="tag-input-input"
                    type="text"
                    autoComplete="off"
                    role={hasSuggestions ? 'combobox' : undefined}
                    aria-autocomplete={hasSuggestions ? 'list' : undefined}
                    aria-expanded={hasSuggestions ? panelOpen : undefined}
                    aria-controls={panelOpen ? listId : undefined}
                    aria-activedescendant={activeDescendant}
                    aria-invalid={invalid}
                    aria-describedby={described}
                    disabled={disabled}
                    readOnly={readonly || atMax}
                    placeholder={inputPlaceholder}
                    value={term}
                    className={TAG_INPUT}
                    onKeyDown={onInputKeyDown}
                    onChange={onInputChange}
                    onPaste={onInputPaste}
                    onBlur={onInputBlur}
                />
            </div>
            {status ? (
                <span id={statusId} data-slot="tag-input-status" className={TAG_STATUS}>
                    {status}
                </span>
            ) : null}
            <span role="status" aria-live="polite" className={TAG_LIVE}>
                {announcement}
            </span>

            {panelOpen ? (
                <div
                    ref={panelRef}
                    data-slot="tag-input-panel"
                    style={panelStyle}
                    className={OPTION_PANEL}
                >
                    {/* The list never takes focus: mousedown is held so a click cannot move it
                        out of the input, and tabindex -1 keeps a scrolling list from being a tab
                        stop. */}
                    <ul
                        id={listId}
                        role="listbox"
                        tabIndex={-1}
                        aria-labelledby={rest['aria-labelledby']}
                        className={OPTION_LIST}
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        {loading ? (
                            <li className={OPTION_LOADING}>{labels.loadingResults}</li>
                        ) : (
                            shown.map((option, index) => (
                                <li
                                    key={String(option.value)}
                                    id={rowId(index)}
                                    data-slot="tag-input-suggestion"
                                    data-active={index === active ? '' : undefined}
                                    role="option"
                                    aria-selected="false"
                                    aria-disabled={option.disabled ? true : undefined}
                                    className={cn(
                                        OPTION_ROW,
                                        option.hint && OPTION_ROW_HINTED,
                                        hasParts(option) && OPTION_ROW_PARTS,
                                        index === active && OPTION_ROW_ACTIVE,
                                    )}
                                    onClick={() => choose(option)}
                                    onMouseMove={() => {
                                        if (!option.disabled) setActiveIndex(index);
                                    }}
                                >
                                    <span className={OPTION_LABEL}>
                                        {option.label}
                                        {option.description ? (
                                            <span className={OPTION_DESCRIPTION}>
                                                {option.description}
                                            </span>
                                        ) : null}
                                    </span>
                                    {option.hint ? (
                                        <span className={OPTION_HINT}>{option.hint}</span>
                                    ) : null}
                                </li>
                            ))
                        )}
                    </ul>
                    <div className={TAG_FOOT}>
                        {formatLabel(labels.tagInputSuggestionHint, { term: term.trim() })}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
