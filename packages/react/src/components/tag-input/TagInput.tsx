import { TAG_INPUT_LABELS, formatLabel, matchesOption } from '@noix-dev/brix-core';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
    ChangeEvent,
    ClipboardEvent,
    ComponentPropsWithRef,
    CompositionEvent,
    CSSProperties,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { isChord, useChipEntry, type ChipJudgement } from '../../lib/useChipEntry';
import { cn } from '../../lib/cn';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { Chip } from '../chip';
import { Spinner } from '../spinner';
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
    TAG_BUSY,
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
    | 'value'
    | 'defaultValue'
    | 'children'
    | 'className'
    | 'type'
    | 'placeholder'
    | 'readOnly'
    | 'autoComplete'
    | 'role'
> & {
    /** The tags, in the order they were added. */
    value?: string[];
    /** The tags the field starts with while it keeps its own value. */
    defaultValue?: string[];
    /** The tags, in the order they were added. */
    onValueChange?: (value: string[]) => void;
    /**
     * A refusal's message, or `null` once it is cleared by the next keystroke or by a commit that
     * resolves.
     */
    onRefusalChange?: (message: string | null) => void;
    /** The text typed, debounced by a quarter of a second. Only reported with `serverFilter`. */
    onSearch?: (term: string) => void;
    /**
     * The characters, besides Enter, that commit the text as they are typed; a paste is split on
     * them and on newlines.
     */
    separators?: string[];
    /** Refuses a tag with the message it returns; `undefined` lets it through. */
    validate?: (tag: string) => string | undefined;
    /** Rewrites a trimmed tag before it is validated and added. */
    normalise?: (tag: string) => string;
    /** Compares tags exactly when looking for a duplicate, instead of ignoring case. */
    caseSensitive?: boolean;
    /** Commits the text when the input loses focus. */
    commitOnBlur?: boolean;
    /**
     * Commits the text, or chooses the highlighted suggestion, on a plain Tab, as Enter does. The
     * Tab is cancelled only when a tag was added; otherwise focus moves on.
     */
    commitOnTab?: boolean;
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
    /**
     * Called with every change the field itself accepts, before it is reported: `next` is the
     * whole list, `change` the tags added and removed. Returning nothing, the change is reported
     * at once, as without it. Returning a promise, the field is busy until it settles: resolved
     * with nothing, the change is reported; rejected, or resolved with a string, it is refused.
     * One that throws refuses at once.
     */
    commit?: (
        next: string[],
        change: { added: string[]; removed: string[] },
    ) => void | Promise<void | string>;
};

const GAP = 4;
const DEFAULT_SEPARATORS = [','];

interface Placed {
    left: number;
    top: number;
    width: number;
}

function hasParts(option: SearchSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/**
 * A field whose value is a list of free-text tags, in the order they were added. It is the multi
 * select's box with a free-text input in place of a query: the tags are chips inside the box, and
 * the input follows the last one.
 *
 * Enter and each of `separators` (a comma by default) commit the trimmed text; a separator never
 * becomes part of a tag. Enter is the field's only when there is text to commit or a suggestion
 * chosen: an Enter on empty text, one pressed with Ctrl or Meta, and any Enter while the field is
 * read only, disabled or at `max` are left to the form, which submits (this reverses the first
 * cut, where Enter was always the field's). A held Enter adds once and a held Backspace removes
 * once; a separator pressed with Ctrl or Meta is a shortcut and is not taken. While an input
 * method composes nothing is split and no key adds or removes a tag, including the Enter Safari
 * sends in the task of the `compositionend`; the composed text is split once, when it ends.
 *
 * A paste that holds a separator or a newline is split: the parts that pass are added in order,
 * the first part refused stays in the input, and one announcement counts both. One paste adds at
 * most 200 tags; the parts after those are not read, and the announcement says how many. A single
 * part, from a paste or from text that arrived with a separator in it (a phone's comma), is
 * committed and announced as the keys commit it. Tab and blur do not commit, unless
 * `commitOnTab` or `commitOnBlur`. With `commitOnTab` a plain Tab chooses the highlighted suggestion
 * or commits the text, as Enter does, and is cancelled only when a tag was added, so focus stays for
 * the next one; a Tab that added nothing moves on, and a blur it causes judges nothing again. A
 * held Tab's repeats, a Tab with a modifier and one while an input method composes commit nothing.
 * The family trims and does nothing else: `normalise(tag)` runs before
 * `validate(tag)`, and lowercasing is the caller's, in either. Neither may throw: a throw leaves
 * the text and the tags as they were.
 *
 * `validate(tag)` refuses with a message: the text stays, the box takes the invalid edge, and
 * `onRefusalChange` carries the message, which a caller hands to a `FormField`'s `error`. The next
 * keystroke clears it (`null`). A tag equal to one already there (ignoring case, unless
 * `caseSensitive`) is not a refusal: nothing is added, the text stays, the existing chip is marked
 * for 1.2 s, and a status line under the box says so until the next keystroke. A focused box with
 * a refusal keeps its destructive border.
 *
 * `isLocked(tag)` draws a tag with the chip's lock and no remove button, and `lockedReason(tag)`
 * is read after it; Backspace in an empty input removes the last tag that is not locked. At `max`
 * the input is read only and its placeholder counts the tags; the chips stay removable. After a
 * removal by its button, focus goes to the remove button of the tag now at that place among the
 * removable tags, else the previous one, else the input.
 *
 * With `suggestions` the input is a `combobox` and typing opens `SearchSelect`'s panel, filtered
 * locally unless `serverFilter` (then `onSearch` is called, debounced, and `loading` draws the
 * loading line). Nothing is highlighted until an arrow is pressed, so Enter commits the typed
 * text unless a suggestion was chosen on purpose; a chosen suggestion commits its `value`.
 * Escape closes the panel and nothing else, inside the package's `Dialog` too. While the panel is open an
 * Escape reaches a consumer's `onKeyDown` already cancelled (`lib/useEscapeGuard.ts`).
 * Without suggestions the input is a plain text field.
 *
 * The chips, their keyboard, `disabled`, `readonly` and the `FormField` wiring are the multi
 * select's: every DOM prop lands on the input, `aria-invalid` on the box too, `className` on the
 * root; Tab reaches each chip's remove button, then the input; ArrowLeft at the start of an empty
 * input closes the panel and goes to the last remove button, and ArrowLeft and ArrowRight move
 * between the buttons. Escape on a chip while the panel is open closes the panel.
 * Additions, removals, duplicates and pastes are announced in a polite live region in the root.
 *
 * `commit(next, change)` is called with every change the field accepts itself, after `validate`
 * and the duplicate check, and before the change is reported. When it returns a promise, the field
 * waits: the box is `aria-busy`, the input is read only and keeps its text, the panel is shut, a
 * spinner sits at the box's end (or, for a removal, in the chip's remove button, which keeps its
 * place and focus), and nothing fades. Every other commit, by any key, paste, blur or button, is
 * ignored meanwhile, and a plain Enter is cancelled; Tab and blur are free to move focus on, and a
 * commit they started still settles. Resolved with nothing, the change is reported, the text is
 * cleared and announced as without `commit`. Rejected, or resolved with a string, nothing is
 * reported: the text and the chips stay, the box takes the invalid edge, `onRefusalChange` gets the
 * string, else the error's `message`, else the words announced ("Tag {tag} was not added", "Tag
 * {tag} was not removed", or "The tags were not saved" for a change of more than one tag), and the
 * next keystroke clears it. A split paste that is refused leaves the input as it was before the
 * paste. After a refused removal by its button, focus is on that button. A result that arrives
 * after the field is gone is ignored.
 *
 * A resolve reports the list the field computed when it called `commit`, so a list the parent
 * handed down in between is overwritten by that report, and the parent's next value wins, as with
 * any controlled value. A resolve also clears a refusal an earlier commit left, never one of
 * `validate`. A `commit` that throws refuses at once. A promise that never settles keeps the field busy: settling it is the
 * caller's. While an addition waits, the other chips' remove buttons do nothing; the box's
 * `aria-busy` says why. `disabled` turned on while a commit waits does not stop it from settling.
 *
 * While the suggestion list is open, a press anywhere in the control but the input keeps the focus
 * where it is, and focus that leaves the control by any other means (a script, a focus trap,
 * another field) closes the list and stays where it went, after `commitOnBlur` has judged the
 * text.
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
    commitOnTab = false,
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
    commit: commitChange,
    ref,
    onKeyDown,
    onChange,
    onPaste,
    onBlur,
    onCompositionStart,
    onCompositionEnd,
    ...rest
}: TagInputProps) {
    const labels = useFamilyLabels(TAG_INPUT_LABELS);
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
    const [open, setOpen] = useState(false);
    // The list's state as the last close or commit left it, for the check a focus-out's
    // microtask makes once the event is over.
    const listOpen = useRef(false);
    useLayoutEffect(() => {
        listOpen.current = open;
    }, [open]);
    const [activeIndex, setActiveIndex] = useState(-1);

    const locked = (tag: string): boolean => isLocked?.(tag) === true;
    /** The form two tags are compared in: as written with `caseSensitive`, else lowercased. */
    const compared = useCallback(
        (tag: string): string => (caseSensitive ? tag : tag.toLowerCase()),
        [caseSensitive],
    );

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

    /** Trims, normalises and validates one text; the duplicate and full checks are the hook's. */
    function judgeTag(text: string): ChipJudgement<string> {
        let tag = text.trim();
        if (tag === '') return { kind: 'empty' };
        if (normalise) tag = normalise(tag).trim();
        if (tag === '') return { kind: 'empty' };
        const message = validate?.(tag);
        if (message !== undefined) return { kind: 'refused', message };
        return { kind: 'item', item: tag };
    }

    const entry = useChipEntry<string>({
        value: () => tags,
        key: compared,
        judge: judgeTag,
        split: splitParts,
        holdsSeparator,
        separatorKey: (event) => separators.includes(event.key),
        keepRefused: (parts) => parts[0] ?? '',
        keepsDuplicates: true,
        fullIsUnread: false,
        max: () => max,
        disabled: () => disabled,
        readonly: () => readonly,
        locked,
        commit: () => commitChange,
        words: () => ({
            added: (tag) => formatLabel(labels.tagInputAdded, { tag }),
            removed: (tag) => formatLabel(labels.tagInputRemoved, { tag }),
            duplicate: (tag) => formatLabel(labels.tagInputDuplicate, { tag }),
            notAdded: (tag) => formatLabel(labels.tagInputNotAdded, { tag }),
            notRemoved: (tag) => formatLabel(labels.tagInputNotRemoved, { tag }),
            notSaved: () => labels.tagInputNotSaved,
            pasted: (added, refused) => formatLabel(labels.tagInputPasted, { added, refused }),
            pasteDropped: (count, limit) =>
                formatLabel(labels.tagInputPasteDropped, { count, max: limit }),
        }),
        emitValue: setTags,
        emitRefusal: (message) => onRefusalChange?.(message),
        closePanel: () => closeMenu(),
    });
    const { term, setTerm, busy, status, announcement, marked, atMax, removable, shut, taken } =
        entry;
    const refused = entry.refusal !== null;
    const hasSuggestions = suggestions !== undefined;

    const listName = formatLabel(labels.multiSelectListName, {
        label: listLabel ?? labels.tagInputListLabel,
        count: tags.length,
    });
    const inputPlaceholder =
        atMax && !disabled && !readonly
            ? formatLabel(labels.tagInputCount, { count: tags.length, max: max! })
            : placeholder;

    const shown = useMemo(() => {
        const list = suggestions ?? [];
        const fresh = list.filter((s) => !taken.has(compared(String(s.value))));
        if (serverFilter) return fresh;
        return fresh.filter((s) => matchesOption(s, term));
    }, [suggestions, taken, compared, serverFilter, term]);
    const rowCount = loading ? 0 : shown.length;
    const panelOpen =
        open && hasSuggestions && !shut && busy === null && (loading || shown.length > 0);
    const rowId = (index: number): string => `${baseId}-row-${index}`;
    const active = activeIndex < rowCount ? activeIndex : -1;
    const activeDescendant = panelOpen && active >= 0 ? rowId(active) : undefined;

    function closeMenu(): void {
        listOpen.current = false;
        setOpen(false);
        setActiveIndex(-1);
    }

    function commitText(text: string): void {
        entry.commitText(text, () => {
            setTerm('');
            closeMenu();
        });
    }

    // A search still waiting when the panel closed, or for text that has changed, is dropped, as
    // the Vue family cancels its debounce on close.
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

    /**
     * A plain Tab with `commitOnTab`: chooses the highlighted suggestion, else commits the text,
     * as Enter does. Answers whether a tag was added; only then is the Tab cancelled.
     */
    function commitTab(event: KeyboardEvent<HTMLInputElement>): boolean {
        if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
            return false;
        }
        if (shut || entry.isBusy()) return false;
        const option = panelOpen && active >= 0 ? shown[active] : undefined;
        const text = option !== undefined ? String(option.value) : term;
        if (option === undefined && text.trim() === '') return false;
        if (option?.disabled) return false;
        const result = entry.commitText(text, () => {
            setTerm('');
            closeMenu();
        });
        if (result === 'added') return true;
        // A commit that waits lets the Tab move on; it settles all the same.
        if (result === 'pending') return false;
        entry.markTabJudged();
        return false;
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        onKeyDown?.(event);
        const input = event.currentTarget;
        // An input method owns its keys: while it composes, and in the task of its
        // `compositionend`, where Safari sends the confirming Enter.
        if (entry.composing(event)) return;
        if (
            entry.takeSeparator(event, () => {
                setTerm('');
                closeMenu();
            })
        ) {
            return;
        }
        switch (event.key) {
            case 'Enter': {
                // Read only, disabled or full nothing can be added, and an empty Enter adds
                // nothing: that Enter, and one with Ctrl or Meta, is the form's, which submits.
                if (isChord(event)) return;
                if (event.repeat) {
                    // A held Enter adds once, and its repeats never submit: not even the repeats
                    // of the Enter that added the last tag `max` allows and left the field full.
                    event.preventDefault();
                    return;
                }
                // While a commit waits, an Enter neither adds nor submits.
                if (entry.isBusy()) {
                    event.preventDefault();
                    return;
                }
                if (shut) return;
                const picking = panelOpen && active >= 0;
                if (!picking && term.trim() === '') return;
                event.preventDefault();
                if (picking) {
                    const option = shown[active];
                    if (option) choose(option);
                } else {
                    commitText(term);
                }
                break;
            }
            case 'ArrowDown':
            case 'ArrowUp': {
                if (!hasSuggestions || shut || entry.isBusy()) return;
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
                if (commitOnTab && commitTab(event)) event.preventDefault();
                if (open) closeMenu();
                break;
            case 'Backspace':
                entry.onBackspace(event, input);
                break;
            case 'ArrowLeft': {
                if (input.value !== '' || input.selectionStart !== 0) return;
                const button = Array.from(
                    boxRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [],
                ).at(-1);
                if (button === undefined) return;
                event.preventDefault();
                // Focus leaves the combobox, so its panel closes, as in `MultiSelect`.
                if (open) closeMenu();
                button.focus();
                break;
            }
        }
    }

    function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
        onChange?.(event);
        // The input is read only while a commit waits; its text is kept.
        if (entry.isBusy()) return;
        entry.clearNotes();
        const next = event.target.value;
        // While an input method composes, the text is the method's: it is kept as it is, and
        // split once the composition ends.
        if (entry.inComposition()) {
            setTerm(next);
            return;
        }
        takeText(next);
    }

    /** Takes the input's text: splits it where a separator arrived without its key. */
    function takeText(next: string): void {
        if (entry.isBusy()) return;
        // A separator that reached the text without its key (a phone keyboard, an IME): split.
        if (holdsSeparator(next)) {
            const parts = splitParts(next);
            const tail = parts.pop() ?? '';
            // What follows the last separator is still being typed; a refused part, if any, wins.
            entry.commitMany(parts.join('\n'), term, (kept) => setTerm(kept === '' ? tail : kept));
            return;
        }
        setTerm(next);
        setActiveIndex(-1);
        setOpen(next.trim() !== '' && hasSuggestions && !shut);
        if (serverFilter && next.trim() !== '') emitSearch(next);
    }

    function onInputCompositionStart(event: CompositionEvent<HTMLInputElement>): void {
        onCompositionStart?.(event);
        entry.onCompositionStart();
    }

    function onInputCompositionEnd(event: CompositionEvent<HTMLInputElement>): void {
        onCompositionEnd?.(event);
        entry.onCompositionEnd();
        takeText(event.currentTarget.value);
    }

    function onInputPaste(event: ClipboardEvent<HTMLInputElement>): void {
        onPaste?.(event);
        const text = event.clipboardData?.getData('text') ?? '';
        if (entry.isBusy()) {
            event.preventDefault();
            return;
        }
        if (!holdsSeparator(text) || shut) return;
        event.preventDefault();
        entry.clearNotes();
        entry.commitMany(`${term}${text}`, term, setTerm);
    }

    function onInputBlur(event: FocusEvent<HTMLInputElement>): void {
        onBlur?.(event);
        // The Tab that caused this blur already judged the text; it is not judged twice.
        if (entry.takeTabJudged()) return;
        if (commitOnBlur && !readonly && term.trim() !== '') commitText(term);
    }

    /** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
    function onBoxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        entry.onBoxKeyDown(event, boxRef.current, inputRef.current);
    }

    /** A press on the box outside its buttons puts the caret in the input. */
    function onBoxClick(event: MouseEvent<HTMLDivElement>): void {
        if ((event.target as HTMLElement).closest('button') !== null) return;
        if (disabled) return;
        inputRef.current?.focus();
    }

    useClickOutside(rootRef, () => closeMenu(), open);

    /**
     * While the list is open a press in the control never moves the focus, except into the
     * input, where it places the caret. Left alone, a press on the box around the input or on the
     * panel's edge sends the focus to the nearest focusable ancestor, a dialog say: the focus-out
     * below would close the list, and the box's own click open it again.
     */
    function onRootMouseDown(event: MouseEvent<HTMLDivElement>): void {
        if (panelOpen && event.target !== inputRef.current) event.preventDefault();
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
    // The package's `Dialog` hears Escape before this field's handler does; while the panel is
    // open the key is cancelled first, so the dialog leaves it to the panel.
    useEscapeGuard(rootRef, panelOpen, closeMenu);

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
        <div
            ref={rootRef}
            data-slot="tag-input"
            className={cn(TAG_ROOT, className)}
            onMouseDown={onRootMouseDown}
            onBlur={onRootBlur}
        >
            {/* The box is not a control of its own: a press on it only hands the caret on. */}
            <div
                ref={boxRef}
                data-slot="tag-input-box"
                aria-invalid={invalid}
                aria-busy={busy !== null ? 'true' : undefined}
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
                                        busy={busy?.removing === compared(tag) ? true : undefined}
                                        className={
                                            compared(tag) === marked ? TAG_DUPLICATE : undefined
                                        }
                                        onRemove={() =>
                                            entry.removeFromChip(
                                                index,
                                                chipsRef.current,
                                                inputRef.current,
                                            )
                                        }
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
                    readOnly={readonly || atMax || busy !== null}
                    placeholder={inputPlaceholder}
                    value={term}
                    className={TAG_INPUT}
                    onKeyDown={onInputKeyDown}
                    onChange={onInputChange}
                    onPaste={onInputPaste}
                    onCompositionStart={onInputCompositionStart}
                    onCompositionEnd={onInputCompositionEnd}
                    onBlur={onInputBlur}
                />
                {busy !== null && busy.removing === undefined ? (
                    <span data-slot="tag-input-busy" className={TAG_BUSY}>
                        <Spinner size="sm" />
                    </span>
                ) : null}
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
