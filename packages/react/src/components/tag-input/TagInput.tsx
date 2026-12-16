import { TAG_INPUT_LABELS, formatLabel, matchesOption } from '@noix-dev/brix-core';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
/** How long the duplicate's chip stays marked. */
const MARK_MS = 1200;
/** The most tags one paste adds; what follows is not read, and that is said. */
const PASTE_MAX = 200;
const DEFAULT_SEPARATORS = [','];

interface Placed {
    left: number;
    top: number;
    width: number;
}

/** A change handed to `commit`, and what reporting or refusing it does. */
interface Write {
    next: string[];
    change: { added: string[]; removed: string[] };
    /** What is said, and the refusal's message failing one of the caller's, on a refusal. */
    words: string;
    /** Reports the change as today, after the value: `waited` when the caller's promise did. */
    done: (waited: boolean) => void;
    /** The tag a removal takes; its chip draws the spinner while the commit waits. */
    removing?: string;
    /** Runs after a refusal. */
    refused?: () => void;
}

/** The message of a refusal's error, when it has one to give. */
function messageOf(error: unknown): string | undefined {
    const message = (error as { message?: unknown } | null | undefined)?.message;
    return typeof message === 'string' && message !== '' ? message : undefined;
}

function isThenable(value: unknown): value is PromiseLike<void | string> {
    return typeof (value as PromiseLike<unknown> | null | undefined)?.then === 'function';
}

type Outcome =
    | { kind: 'added'; tag: string }
    | { kind: 'empty' }
    | { kind: 'refused'; message: string }
    | { kind: 'duplicate'; tag: string }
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
    const [term, setTerm] = useState('');
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [announcement, setAnnouncement] = useState('');
    const [status, setStatus] = useState('');
    // The duplicate's mark: the compared form of the tag it points at, so it stays on that tag.
    const [marked, setMarked] = useState<string | null>(null);
    const refusal = useRef<string | null>(null);
    /** Whether the refusal standing was left by a commit, which a commit that resolves may clear. */
    const refusalByCommit = useRef(false);
    const [refused, setRefused] = useState(false);
    // The place among the removable tags whose button takes focus after a removal, and the tags
    // it was taken from: a render that still draws those tags (a parent that refused) drops it.
    const pendingFocus = useRef<{ place: number; from: string[] } | null>(null);
    // While an input method composes, and through the task of its `compositionend`.
    const composing = useRef(false);
    const justComposed = useRef(false);
    // True through the task of a Tab that judged the text or a suggestion and added nothing, so
    // the blur that Tab causes does not judge again (one refusal, one announcement per keystroke).
    const tabJudged = useRef(false);
    // A commit the caller's promise holds: `removing` names the tag a removal takes. The ref
    // answers within one task, before the state is drawn.
    const [busy, setBusy] = useState<{ removing?: string } | null>(null);
    const busyRef = useRef(false);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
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
    /** The form two tags are compared in: as written with `caseSensitive`, else lowercased. */
    const compared = useCallback(
        (tag: string): string => (caseSensitive ? tag : tag.toLowerCase()),
        [caseSensitive],
    );
    // The compared form of every tag, so a duplicate is found without a scan.
    const taken = useMemo(() => new Set(tags.map(compared)), [tags, compared]);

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

    /** Says something in the live region; cleared first, so the same words are said again. */
    function announce(text: string): void {
        setAnnouncement('');
        clearTimeout(announceTimer.current);
        announceTimer.current = setTimeout(() => setAnnouncement(text), 0);
    }

    function setRefusal(message: string | null, byCommit = false): void {
        refusalByCommit.current = byCommit && message !== null;
        if (refusal.current === message) return;
        refusal.current = message;
        setRefused(message !== null);
        onRefusalChange?.(message);
    }

    function markDuplicate(tag: string): void {
        clearTimeout(markTimer.current);
        setMarked(compared(tag));
        markTimer.current = setTimeout(() => setMarked(null), MARK_MS);
    }

    /** Judges one piece of text against `count` tags whose compared forms are `keys`. */
    function judge(text: string, keys: ReadonlySet<string>, count: number): Outcome {
        let tag = text.trim();
        if (tag === '') return { kind: 'empty' };
        if (normalise) tag = normalise(tag).trim();
        if (tag === '') return { kind: 'empty' };
        const message = validate?.(tag);
        if (message !== undefined) return { kind: 'refused', message };
        if (keys.has(compared(tag))) return { kind: 'duplicate', tag };
        if (max !== undefined && count >= max) return { kind: 'full' };
        return { kind: 'added', tag };
    }

    /** Refuses a change the caller turned down: the message, else the words said. */
    function refuse(message: string | undefined, write: Write): void {
        setRefusal(message ?? write.words, true);
        announce(write.words);
        write.refused?.();
    }

    /**
     * Hands a change to `commit` and reports it, at once or once the caller's promise resolves.
     * Answers `'done'` when it was reported, `'pending'` while it waits, and `'refused'` when
     * `commit` threw. The promise is adopted with `Promise.resolve`, so a thenable whose `then`
     * throws refuses and one that calls back twice reports once.
     */
    function write(change: Write): 'done' | 'pending' | 'refused' {
        let result: unknown;
        try {
            result = commitChange?.(change.next, change.change);
        } catch (error) {
            refuse(messageOf(error), change);
            return 'refused';
        }
        if (!isThenable(result)) {
            setTags(change.next);
            change.done(false);
            return 'done';
        }
        busyRef.current = true;
        setBusy({ removing: change.removing });
        closeMenu();
        const settle = (): boolean => {
            if (!alive.current) return false;
            busyRef.current = false;
            setBusy(null);
            return true;
        };
        Promise.resolve(result).then(
            (value) => {
                if (!settle()) return;
                if (typeof value === 'string') {
                    refuse(value === '' ? undefined : value, change);
                    return;
                }
                // A retry that succeeds clears the refusal the last attempt left, and only that
                // one: a refusal of `validate` stands while its text is in the input.
                if (refusalByCommit.current) setRefusal(null);
                setTags(change.next);
                change.done(true);
            },
            (error: unknown) => {
                if (settle()) refuse(messageOf(error), change);
            },
        );
        return 'pending';
    }

    /**
     * Commits `text` as one tag; `added` runs once it is reported. Answers `'added'` when it was,
     * `'pending'` while the caller's commit waits, else `false`.
     */
    function commitOne(text: string, added: () => void): 'added' | 'pending' | false {
        if (shut || busyRef.current) return false;
        const outcome = judge(text, taken, tags.length);
        switch (outcome.kind) {
            case 'added': {
                const tag = outcome.tag;
                const result = write({
                    next: [...tags, tag],
                    change: { added: [tag], removed: [] },
                    words: formatLabel(labels.tagInputNotAdded, { tag }),
                    done: () => {
                        announce(formatLabel(labels.tagInputAdded, { tag }));
                        added();
                    },
                });
                if (result === 'refused') return false;
                return result === 'done' ? 'added' : 'pending';
            }
            case 'refused':
                setRefusal(outcome.message);
                return false;
            case 'duplicate': {
                const said = formatLabel(labels.tagInputDuplicate, { tag: outcome.tag });
                setStatus(said);
                markDuplicate(outcome.tag);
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
        commitOne(text, () => {
            setTerm('');
            closeMenu();
        });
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

    /**
     * Splits `text` on the separators and newlines, committing every part in order, and hands
     * `place` the text left in the input: the first part refused, else nothing. One part is
     * committed as the keys commit it, with the same announcement; the count is for two or more.
     * At most `PASTE_MAX` parts are added, and the parts after that are not read, which is
     * announced. While the caller's commit waits the input shows one part as it was typed, and
     * two or more as `before`, the text it held before them; a refusal leaves it so.
     */
    function commitMany(text: string, before: string, place: (kept: string) => void): void {
        if (busyRef.current) return;
        if (shut) {
            place(text);
            return;
        }
        const parts = splitParts(text).filter((part) => part.trim() !== '');
        if (parts.length === 1) {
            const part = parts[0]!;
            closeMenu();
            const result = commitOne(part, () => place(''));
            if (result === false) place(part.trim());
            else if (result === 'pending') setTerm(part.trim());
            return;
        }
        const next = [...tags];
        const keys = new Set(taken);
        let added = 0;
        let refusedCount = 0;
        let dropped = 0;
        let kept: string | undefined;
        let first: Outcome | undefined;
        for (const part of parts) {
            if (added === PASTE_MAX) {
                dropped++;
                continue;
            }
            const outcome = judge(part, keys, next.length);
            if (outcome.kind === 'added') {
                next.push(outcome.tag);
                keys.add(compared(outcome.tag));
                added++;
                continue;
            }
            refusedCount++;
            if (kept === undefined) {
                kept = part.trim();
                first = outcome;
            }
        }
        const report = (): void => {
            if (first?.kind === 'refused') setRefusal(first.message);
            if (first?.kind === 'duplicate') {
                setStatus(formatLabel(labels.tagInputDuplicate, { tag: first.tag }));
                markDuplicate(first.tag);
            }
            if (added + refusedCount > 0) {
                const pasted = formatLabel(labels.tagInputPasted, { added, refused: refusedCount });
                const unread = formatLabel(labels.tagInputPasteDropped, {
                    count: dropped,
                    max: PASTE_MAX,
                });
                announce(dropped > 0 ? `${pasted}. ${unread}` : pasted);
            }
            place(kept ?? '');
        };
        if (added > 0) {
            const fresh = next.slice(tags.length);
            const result = write({
                next,
                change: { added: fresh, removed: [] },
                words:
                    fresh.length === 1
                        ? formatLabel(labels.tagInputNotAdded, { tag: fresh[0]! })
                        : labels.tagInputNotSaved,
                done: report,
            });
            if (result !== 'done') setTerm(before);
        } else {
            report();
        }
        closeMenu();
    }

    /**
     * Removes the tag at `index`; `removed` runs once it is reported, `refused` after a refusal.
     * Answers whether a removal was asked for.
     */
    function removeAt(
        index: number,
        removed?: (waited: boolean) => void,
        refused?: () => void,
    ): boolean {
        if (busyRef.current) return false;
        const tag = tags[index];
        if (tag === undefined || locked(tag)) return false;
        write({
            next: tags.filter((_, i) => i !== index),
            change: { added: [], removed: [tag] },
            words: formatLabel(labels.tagInputNotRemoved, { tag }),
            removing: tag,
            done: (waited) => {
                announce(formatLabel(labels.tagInputRemoved, { tag }));
                removed?.(waited);
            },
            refused,
        });
        return true;
    }

    function removeFromChip(index: number): void {
        if (!removable || busyRef.current) return;
        const place = tags.slice(0, index).filter((tag) => !locked(tag)).length;
        const from = tags;
        const button = chipsRef.current
            ?.querySelectorAll('li')
            [index]?.querySelector<HTMLButtonElement>('button');
        // Once the caller's commit has waited, focus moves on only from where it was left: the
        // chip's button, or nowhere.
        const held = (): boolean => {
            const active = document.activeElement;
            return active === null || active === document.body || active === button;
        };
        removeAt(
            index,
            (waited) => {
                if (!waited || held()) pendingFocus.current = { place, from };
            },
            () => {
                if (held()) button?.focus();
            },
        );
    }

    // A chip went by its remove button: once the list is drawn without it, focus the remove
    // button of the tag now at its place among the removable tags (a locked tag has none), else
    // the previous one, else the input. A render that still draws the old tags drops the request.
    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (pending === null) return;
        pendingFocus.current = null;
        const unchanged =
            pending.from.length === tags.length && pending.from.every((tag, i) => tag === tags[i]);
        if (unchanged) return;
        const buttons = chipsRef.current?.querySelectorAll<HTMLButtonElement>('li button');
        const next = buttons?.[pending.place] ?? buttons?.[pending.place - 1];
        if (next !== undefined) next.focus();
        else inputRef.current?.focus();
    });

    function boxButtons(): HTMLButtonElement[] {
        return Array.from(boxRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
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
        if (shut || busyRef.current) return false;
        const option = panelOpen && active >= 0 ? shown[active] : undefined;
        const text = option !== undefined ? String(option.value) : term;
        if (option === undefined && text.trim() === '') return false;
        if (option?.disabled) return false;
        const result = commitOne(text, () => {
            setTerm('');
            closeMenu();
        });
        if (result === 'added') return true;
        // A commit that waits lets the Tab move on; it settles all the same.
        if (result === 'pending') return false;
        tabJudged.current = true;
        setTimeout(() => {
            tabJudged.current = false;
        }, 0);
        return false;
    }

    /** The next keystroke clears a refusal and the duplicate's line. */
    function clearNotes(): void {
        setRefusal(null);
        setStatus('');
    }

    /** A key pressed with Ctrl (not AltGr, which sets Ctrl and Alt) or Meta: a shortcut. */
    function isChord(event: KeyboardEvent<HTMLInputElement>): boolean {
        return event.metaKey || (event.ctrlKey && !event.altKey);
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        onKeyDown?.(event);
        const input = event.currentTarget;
        // An input method owns its keys: while it composes (Safari reports that by `keyCode` 229
        // only), and in the task of its `compositionend`, where Safari sends the confirming Enter.
        const native = event.nativeEvent;
        if (native.isComposing || native.keyCode === 229 || composing.current) return;
        if (justComposed.current) return;
        if (separators.includes(event.key) && !isChord(event)) {
            event.preventDefault();
            if (!readonly) commitText(term);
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
                if (busyRef.current) {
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
                if (!hasSuggestions || shut || busyRef.current) return;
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
            case 'Backspace': {
                if (input.value !== '' || !removable) return;
                let last = tags.length - 1;
                while (last >= 0 && locked(tags[last]!)) last--;
                if (last < 0) return;
                event.preventDefault();
                // A held Backspace that cleared the text does not run on into the tags.
                if (event.repeat) return;
                removeAt(last);
                break;
            }
            case 'ArrowLeft': {
                if (input.value !== '' || input.selectionStart !== 0) return;
                const button = boxButtons().at(-1);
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
        if (busyRef.current) return;
        clearNotes();
        const next = event.target.value;
        // While an input method composes, the text is the method's: it is kept as it is, and
        // split once the composition ends.
        if (composing.current) {
            setTerm(next);
            return;
        }
        takeText(next);
    }

    /** Takes the input's text: splits it where a separator arrived without its key. */
    function takeText(next: string): void {
        if (busyRef.current) return;
        // A separator that reached the text without its key (a phone keyboard, an IME): split.
        if (holdsSeparator(next)) {
            const parts = splitParts(next);
            const tail = parts.pop() ?? '';
            // What follows the last separator is still being typed; a refused part, if any, wins.
            commitMany(parts.join('\n'), term, (kept) => setTerm(kept === '' ? tail : kept));
            return;
        }
        setTerm(next);
        setActiveIndex(-1);
        setOpen(next.trim() !== '' && hasSuggestions && !shut);
        if (serverFilter && next.trim() !== '') emitSearch(next);
    }

    function onInputCompositionStart(event: CompositionEvent<HTMLInputElement>): void {
        onCompositionStart?.(event);
        composing.current = true;
    }

    function onInputCompositionEnd(event: CompositionEvent<HTMLInputElement>): void {
        onCompositionEnd?.(event);
        composing.current = false;
        justComposed.current = true;
        setTimeout(() => {
            justComposed.current = false;
        }, 0);
        takeText(event.currentTarget.value);
    }

    function onInputPaste(event: ClipboardEvent<HTMLInputElement>): void {
        onPaste?.(event);
        const text = event.clipboardData?.getData('text') ?? '';
        if (busyRef.current) {
            event.preventDefault();
            return;
        }
        if (!holdsSeparator(text) || shut) return;
        event.preventDefault();
        clearNotes();
        commitMany(`${term}${text}`, term, setTerm);
    }

    function onInputBlur(event: FocusEvent<HTMLInputElement>): void {
        onBlur?.(event);
        // The Tab that caused this blur already judged the text; it is not judged twice.
        if (tabJudged.current) {
            tabJudged.current = false;
            return;
        }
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
        <div ref={rootRef} data-slot="tag-input" className={cn(TAG_ROOT, className)}>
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
                                        busy={busy?.removing === tag ? true : undefined}
                                        className={
                                            compared(tag) === marked ? TAG_DUPLICATE : undefined
                                        }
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
