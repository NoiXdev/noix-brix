import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

/**
 * The machine a field of chips typed into shares: the tag input and the recipient field. It holds
 * the text, the commit hook and its busy state, judging a text (empty, refused, a duplicate, full),
 * the duplicate's mark, the split paste and its announcement, refusals, the live region's words,
 * removal and the focus a removal hands on, Backspace in an empty input, the box's arrow keys
 * between its buttons, and the composition, held-key and Tab-then-blur guards. The suggestion
 * panel stays in each family. Private: not exported from the package barrel. The Vue twin is
 * `lib/chipEntry.ts`, with the same option and member names.
 *
 * The options are read through a ref to the latest render's, written in a layout effect, so a
 * callback that runs later (a commit that settles, a timer) never sees a stale value. `T` is the
 * chip's item; `key(item)` is the form two items are compared in, which also names the item in
 * `marked` and in `busy.removing`.
 */

/** What judging one text gives: an item to add, nothing, or a refusal with its message. */
export type ChipJudgement<T> =
    { kind: 'item'; item: T } | { kind: 'empty' } | { kind: 'refused'; message: string };

/** The words a field of chips says, each built from the item it is about. */
export interface ChipEntryWords<T> {
    added(item: T): string;
    removed(item: T): string;
    duplicate(item: T): string;
    notAdded(item: T): string;
    notRemoved(item: T): string;
    notSaved(): string;
    pasted(added: number, refused: number): string;
    /** Said after `pasted` when a paste held more parts than one paste adds. */
    pasteDropped(count: number, max: number): string;
    /** Said after `pasted` when a paste held more than the field has room for (`fullIsUnread`). */
    full?(count: number, max: number): string;
}

/**
 * A family's `commit` hook: called with every change the field accepts itself, before it is
 * reported. Returning a promise holds the field busy until it settles; a string or a rejection
 * refuses the change.
 */
export type ChipCommit<T> = (
    next: T[],
    change: { added: T[]; removed: T[] },
) => void | Promise<void | string>;

export interface ChipEntryOptions<T> {
    /** The items the field holds now. */
    value: () => readonly T[];
    /** The form two items are compared in. */
    key: (item: T) => string;
    /** Trims, reads and validates one text; the duplicate and the full check are the machine's. */
    judge: (text: string) => ChipJudgement<T>;
    /** Splits a text on the separators and on line breaks. */
    split: (text: string) => string[];
    /** Whether a text holds a separator or a line break, so that it is split. */
    holdsSeparator: (text: string) => boolean;
    /** Whether a key commits the text typed before it; a chord is never one. */
    separatorKey: (event: ReactKeyboardEvent<HTMLInputElement>, term: string) => boolean;
    /** The text a split paste leaves in the input, from the parts it refused, in order. */
    keepRefused: (parts: string[]) => string;
    /**
     * Whether a part of a split paste that repeats an item counts among the parts kept: the tag
     * input keeps it, the recipient field drops it and names it in the status line.
     */
    keepsDuplicates: boolean;
    /**
     * The note for an item another field already holds, or `undefined` when none does. Such an item
     * is dropped as a duplicate is, with this note and no chip marked, whatever `keepsDuplicates`
     * says. Asked after the field's own duplicates and before the full check.
     */
    elsewhere?: (item: T) => string | undefined;
    /** Whether the parts a full field has no room for are counted as not read, not as refused. */
    fullIsUnread: boolean;
    max: () => number | undefined;
    disabled: () => boolean;
    readonly: () => boolean;
    /** Whether an item has no remove button and Backspace passes it by. */
    locked: (item: T) => boolean;
    commit: () => ChipCommit<T> | undefined;
    words: () => ChipEntryWords<T>;
    emitValue: (next: T[]) => void;
    emitRefusal: (message: string | null) => void;
    /**
     * Says a refusal of typed text in the live region, once per attempt, and a commit's reason
     * after the words of its refusal: for a family that draws the refusal itself. Left out, the
     * refusal is only handed on, and the caller's own line says it.
     */
    saysRefusals?: boolean;
    closePanel: () => void;
    /**
     * The selector of a chip's remove button inside its list item, so that the focus a removal
     * hands on counts remove buttons only, when a chip draws another button: `button` by default.
     */
    removeSelector?: string;
    /**
     * Runs once a commit that waited is refused, after the text is left as it stands, so a family
     * can ask again for the rows of that text: the wait closed its list and dropped its search.
     */
    refusedAfterWait?: () => void;
}

/**
 * Where an item committed as it is lands, and what is said once it is: at the end, and "added",
 * by default.
 */
export interface ChipPlace {
    /** The index it is put at among the items there now. */
    at?: number;
    /** What is said once it is reported, in place of `added`. */
    said?: string;
    /** Moved in from another field, which holds it until then, so `elsewhere` is not asked. */
    movedIn?: boolean;
}

/** How long the duplicate's chip stays marked. */
export const MARK_MS = 1200;
/** The most items one paste adds; what follows is not read, and that is said. */
export const PASTE_MAX = 200;

/** A key pressed with Ctrl (not AltGr, which sets Ctrl and Alt) or Meta: a shortcut, not ours. */
export function isChord(event: { metaKey: boolean; ctrlKey: boolean; altKey: boolean }): boolean {
    return event.metaKey || (event.ctrlKey && !event.altKey);
}

type Outcome<T> =
    | { kind: 'added'; item: T }
    | { kind: 'empty' }
    | { kind: 'refused'; message: string }
    | { kind: 'duplicate'; item: T }
    | { kind: 'elsewhere'; said: string }
    | { kind: 'full' };

/** A change handed to `commit`, and what reporting or refusing it does. */
interface Write<T> {
    next: T[];
    change: { added: T[]; removed: T[] };
    /** What is said, and the refusal's message failing one of the caller's, on a refusal. */
    words: string;
    /** Reports the change, after the value: `waited` when the caller's promise did. */
    done: (waited: boolean) => void;
    /** The key of the item a removal takes; its chip draws the spinner while the commit waits. */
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

/** Where focus goes once a chip removed by its button is gone from the list. */
interface PendingFocus<T> {
    place: number;
    from: readonly T[];
    chips: HTMLElement | null;
    input: HTMLInputElement | null;
}

export interface ChipEntry<T> {
    term: string;
    setTerm: (term: string) => void;
    /** A commit the caller's promise holds: `removing` names the key of the item a removal takes. */
    busy: { removing?: string } | null;
    /** Answers within one task, before `busy` is drawn. */
    isBusy(): boolean;
    refusal: string | null;
    status: string;
    announcement: string;
    marked: string | null;
    atMax: boolean;
    removable: boolean;
    shut: boolean;
    taken: ReadonlySet<string>;
    commitText(text: string, done: () => void): 'added' | 'pending' | false;
    commitItem(item: T, done: () => void, place?: ChipPlace): 'added' | 'pending' | false;
    rewrite(
        next: T[],
        change: { added: T[]; removed: T[] },
        said: string,
        done: (waited: boolean) => void,
    ): 'done' | 'pending' | false;
    commitMany(text: string, before: string, place: (kept: string) => void): void;
    takeSeparator(event: ReactKeyboardEvent<HTMLInputElement>, done: () => void): boolean;
    removeAt(
        index: number,
        removed?: (waited: boolean) => void,
        refused?: () => void,
        said?: string | null,
    ): boolean;
    removeFromChip(index: number, chips: HTMLElement | null, input: HTMLInputElement | null): void;
    onBoxKeyDown(
        event: ReactKeyboardEvent<HTMLElement>,
        box: HTMLElement | null,
        input: HTMLInputElement | null,
    ): void;
    onBackspace(event: ReactKeyboardEvent<HTMLInputElement>, input: HTMLInputElement): void;
    onCompositionStart(): void;
    onCompositionEnd(): void;
    /** Whether a key belongs to an input method. */
    composing(event: ReactKeyboardEvent<HTMLInputElement>): boolean;
    /** Whether an input method is composing now, so a change is its text. */
    inComposition(): boolean;
    markTabJudged(): void;
    takeTabJudged(): boolean;
    clearNotes(): void;
    announce(text: string): void;
}

export function useChipEntry<T>(options: ChipEntryOptions<T>): ChipEntry<T> {
    const latest = useRef(options);
    useLayoutEffect(() => {
        latest.current = options;
    });
    const read = (): ChipEntryOptions<T> => latest.current;

    const [term, setTerm] = useState('');
    const [announcement, setAnnouncement] = useState('');
    const [status, setStatus] = useState('');
    // The duplicate's mark: the key of the item it points at, so it stays on that item.
    const [marked, setMarked] = useState<string | null>(null);
    const refusalRef = useRef<string | null>(null);
    const [refusal, setRefusalState] = useState<string | null>(null);
    /** Whether the refusal standing was left by a commit, which a commit that resolves may clear. */
    const refusalByCommit = useRef(false);
    const pendingFocus = useRef<PendingFocus<T> | null>(null);
    // While an input method composes, and through the task of its `compositionend`.
    const composingRef = useRef(false);
    const justComposed = useRef(false);
    // True through the task of a Tab that judged the text or a suggestion and added nothing, so
    // the blur that Tab causes does not judge again (one refusal, one announcement per keystroke).
    const tabJudged = useRef(false);
    // The ref answers within one task, before the state is drawn.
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

    const items = options.value();
    const max = options.max();
    const atMax = max !== undefined && items.length >= max;
    const removable = !options.disabled() && !options.readonly();
    const shut = options.disabled() || options.readonly() || atMax;
    const { key } = options;
    // The key of every item, so a duplicate is found without a scan.
    const taken = useMemo<ReadonlySet<string>>(
        () => new Set(items.map((item) => key(item))),
        [items, key],
    );

    /** Whether nothing can be added now, read from the latest options. */
    function shutNow(): boolean {
        const o = read();
        const limit = o.max();
        return o.disabled() || o.readonly() || (limit !== undefined && o.value().length >= limit);
    }
    function takenNow(): ReadonlySet<string> {
        const o = read();
        return new Set(o.value().map((item) => o.key(item)));
    }

    /** Says something in the live region; cleared first, so the same words are said again. */
    function announce(text: string): void {
        setAnnouncement('');
        clearTimeout(announceTimer.current);
        announceTimer.current = setTimeout(() => setAnnouncement(text), 0);
    }

    function setRefusal(message: string | null, byCommit = false): void {
        refusalByCommit.current = byCommit && message !== null;
        if (refusalRef.current === message) return;
        refusalRef.current = message;
        setRefusalState(message);
        read().emitRefusal(message);
    }

    function markDuplicate(item: T): void {
        clearTimeout(markTimer.current);
        setMarked(read().key(item));
        markTimer.current = setTimeout(() => setMarked(null), MARK_MS);
    }

    /** Refuses a change the caller turned down: the message, else the words said. */
    function refuse(message: string | undefined, change: Write<T>): void {
        setRefusal(message ?? change.words, true);
        const reason = read().saysRefusals ? message : undefined;
        announce(reason === undefined ? change.words : `${change.words}. ${reason}`);
        change.refused?.();
    }

    /**
     * Hands a change to `commit` and reports it, at once or once the caller's promise resolves.
     * Answers `'done'` when it was reported, `'pending'` while it waits, and `'refused'` when
     * `commit` threw. The promise is adopted with `Promise.resolve`, so a thenable whose `then`
     * throws refuses and one that calls back twice reports once.
     */
    function write(change: Write<T>): 'done' | 'pending' | 'refused' {
        let result: unknown;
        try {
            result = read().commit()?.(change.next, change.change);
        } catch (error) {
            refuse(messageOf(error), change);
            return 'refused';
        }
        if (!isThenable(result)) {
            read().emitValue(change.next);
            change.done(false);
            return 'done';
        }
        busyRef.current = true;
        setBusy({ removing: change.removing });
        read().closePanel();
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
                    read().refusedAfterWait?.();
                    return;
                }
                // A retry that succeeds clears the refusal the last attempt left, and only that
                // one: a refusal of the family's own check stands while its text is in the input.
                if (refusalByCommit.current) setRefusal(null);
                read().emitValue(change.next);
                change.done(true);
            },
            (error: unknown) => {
                if (!settle()) return;
                refuse(messageOf(error), change);
                read().refusedAfterWait?.();
            },
        );
        return 'pending';
    }

    /**
     * Judges an item against `count` items whose keys are `keys`: a duplicate, held by another
     * field (unless it moves in from there), full, or added.
     */
    function place(item: T, keys: ReadonlySet<string>, count: number, movedIn = false): Outcome<T> {
        if (keys.has(read().key(item))) return { kind: 'duplicate', item };
        const said = movedIn ? undefined : read().elsewhere?.(item);
        if (said !== undefined) return { kind: 'elsewhere', said };
        const limit = read().max();
        if (limit !== undefined && count >= limit) return { kind: 'full' };
        return { kind: 'added', item };
    }

    /** Judges one piece of text against `count` items whose keys are `keys`. */
    function judge(text: string, keys: ReadonlySet<string>, count: number): Outcome<T> {
        const judged = read().judge(text);
        if (judged.kind !== 'item') return judged;
        return place(judged.item, keys, count);
    }

    /** Adds an outcome that passed, or says why it did not. */
    function settleOne(
        outcome: Outcome<T>,
        done: () => void,
        at?: ChipPlace,
    ): 'added' | 'pending' | false {
        switch (outcome.kind) {
            case 'added': {
                const item = outcome.item;
                const value = read().value();
                const index = Math.min(Math.max(at?.at ?? value.length, 0), value.length);
                const result = write({
                    next: [...value.slice(0, index), item, ...value.slice(index)],
                    change: { added: [item], removed: [] },
                    words: read().words().notAdded(item),
                    done: () => {
                        announce(at?.said ?? read().words().added(item));
                        done();
                    },
                });
                if (result === 'refused') return false;
                return result === 'done' ? 'added' : 'pending';
            }
            case 'refused':
                setRefusal(outcome.message);
                if (read().saysRefusals) announce(outcome.message);
                return false;
            case 'duplicate': {
                const said = read().words().duplicate(outcome.item);
                setStatus(said);
                markDuplicate(outcome.item);
                announce(said);
                return false;
            }
            case 'elsewhere':
                setStatus(outcome.said);
                announce(outcome.said);
                return false;
            default:
                return false;
        }
    }

    /**
     * Commits `text` as one item; `done` runs once it is reported. Answers `'added'` when it was,
     * `'pending'` while the caller's commit waits, else `false`.
     */
    function commitText(text: string, done: () => void): 'added' | 'pending' | false {
        if (shutNow() || busyRef.current) return false;
        return settleOne(judge(text, takenNow(), read().value().length), done);
    }

    /**
     * Commits an item as it is, with the duplicate, `elsewhere` and the full check only (a
     * suggestion, or an item moved in from another field), at the end or at `place.at`.
     */
    function commitItem(item: T, done: () => void, at?: ChipPlace): 'added' | 'pending' | false {
        if (shutNow() || busyRef.current) return false;
        return settleOne(place(item, takenNow(), read().value().length, at?.movedIn), done, at);
    }

    /**
     * Writes a change the family worked out itself (a group replaced by its members) through
     * `commit`; `said` is announced once it is reported. Answers `'done'`, `'pending'` while the
     * caller's commit waits, or `false` when the field cannot change or the change was refused.
     */
    function rewrite(
        next: T[],
        change: { added: T[]; removed: T[] },
        said: string,
        done: (waited: boolean) => void,
    ): 'done' | 'pending' | false {
        const o = read();
        if (o.disabled() || o.readonly() || busyRef.current) return false;
        const result = write({
            next,
            change,
            words: o.words().notSaved(),
            done: (waited) => {
                announce(said);
                done(waited);
            },
        });
        return result === 'refused' ? false : result;
    }

    /**
     * Splits `text`, committing every part in order, and hands `place` the text left in the
     * input: `keepRefused` of the parts refused, else nothing. One part is committed as the keys
     * commit it, with the same announcement; the count is for two or more. At most `PASTE_MAX`
     * parts are added, and the parts after that are not read, which is announced; with
     * `fullIsUnread` so are the parts a full field has no room for. While the caller's commit
     * waits the input shows one part as it was typed, and two or more as `before`, the text it
     * held before them; a refusal leaves it so.
     */
    function commitMany(text: string, before: string, placeKept: (kept: string) => void): void {
        if (busyRef.current) return;
        if (shutNow()) {
            placeKept(text);
            return;
        }
        const o = read();
        const parts = o.split(text).filter((part) => part.trim() !== '');
        if (parts.length === 1) {
            const part = parts[0]!;
            o.closePanel();
            const result = commitText(part, () => placeKept(''));
            if (result === false) placeKept(part.trim());
            else if (result === 'pending') setTerm(part.trim());
            return;
        }
        const current = o.value();
        const next = [...current];
        const keys = new Set(takenNow());
        const limit = o.max();
        let added = 0;
        let refusedCount = 0;
        let dropped = 0;
        let unread = 0;
        const kept: string[] = [];
        let first: Outcome<T> | undefined;
        let firstRefusal: string | undefined;
        /** The first part dropped: its note, or the item it repeats, whose words are built later. */
        let firstDropped: { item: T } | { said: string } | undefined;
        for (const part of parts) {
            if (added === PASTE_MAX) {
                dropped++;
                continue;
            }
            if (o.fullIsUnread && limit !== undefined && next.length >= limit) {
                unread++;
                continue;
            }
            const outcome = judge(part, keys, next.length);
            if (outcome.kind === 'added') {
                next.push(outcome.item);
                keys.add(o.key(outcome.item));
                added++;
                continue;
            }
            if (outcome.kind === 'elsewhere') {
                firstDropped ??= { said: outcome.said };
                continue;
            }
            first ??= outcome;
            if (outcome.kind === 'refused') firstRefusal ??= outcome.message;
            if (outcome.kind === 'duplicate') {
                // A duplicate the field drops is named in the status line, not counted as refused:
                // nothing of it is put back.
                if (!o.keepsDuplicates) {
                    // The item already there, which may have come in earlier in this paste, as drawn.
                    const had = o.key(outcome.item);
                    const there = next.find((item) => o.key(item) === had);
                    firstDropped ??= { item: there ?? outcome.item };
                    continue;
                }
            }
            refusedCount++;
            kept.push(part.trim());
        }
        const report = (): void => {
            const words = read().words();
            if (o.keepsDuplicates) {
                if (first?.kind === 'refused') setRefusal(first.message);
                if (first?.kind === 'duplicate') {
                    setStatus(words.duplicate(first.item));
                    markDuplicate(first.item);
                }
            } else {
                if (firstRefusal !== undefined) setRefusal(firstRefusal);
                if (firstDropped !== undefined && 'item' in firstDropped) {
                    markDuplicate(firstDropped.item);
                }
            }
            const note =
                firstDropped === undefined
                    ? undefined
                    : 'said' in firstDropped
                      ? firstDropped.said
                      : words.duplicate(firstDropped.item);
            if (note !== undefined) setStatus(note);
            if (added + refusedCount === 0 && unread === 0) {
                // A paste of dropped parts only: the live region says what the status line does.
                if (note !== undefined) announce(note);
            } else {
                const said = [words.pasted(added, refusedCount)];
                if (unread > 0 && limit !== undefined && words.full) {
                    said.push(words.full(unread, limit));
                }
                if (dropped > 0) said.push(words.pasteDropped(dropped, PASTE_MAX));
                announce(said.join('. '));
            }
            placeKept(kept.length > 0 ? o.keepRefused(kept) : '');
        };
        if (added > 0) {
            const fresh = next.slice(current.length);
            const words = o.words();
            const result = write({
                next,
                change: { added: fresh, removed: [] },
                words: fresh.length === 1 ? words.notAdded(fresh[0]!) : words.notSaved(),
                done: report,
            });
            if (result !== 'done') setTerm(before);
        } else {
            report();
        }
        o.closePanel();
    }

    /**
     * A separator key: cancelled, and the text before it committed unless the field is read only.
     * Answers whether the key was one; `done` runs once the text became an item.
     */
    function takeSeparator(event: ReactKeyboardEvent<HTMLInputElement>, done: () => void): boolean {
        if (isChord(event) || !read().separatorKey(event, term)) return false;
        event.preventDefault();
        if (!read().readonly()) commitText(term, done);
        return true;
    }

    /**
     * Removes the item at `index`; `removed` runs once it is reported, `refused` after a refusal.
     * `said` replaces the words said once it is reported, and `null` says nothing (a move, which
     * the field it went to says). Answers whether a removal was asked for.
     */
    function removeAt(
        index: number,
        removed?: (waited: boolean) => void,
        refused?: () => void,
        said?: string | null,
    ): boolean {
        if (busyRef.current) return false;
        const o = read();
        const value = o.value();
        const item = value[index];
        if (item === undefined || o.locked(item)) return false;
        write({
            next: value.filter((_, i) => i !== index),
            change: { added: [], removed: [item] },
            words: o.words().notRemoved(item),
            removing: o.key(item),
            done: (waited) => {
                if (said !== null) announce(said ?? read().words().removed(item));
                removed?.(waited);
            },
            refused,
        });
        return true;
    }

    function removeFromChip(
        index: number,
        chips: HTMLElement | null,
        input: HTMLInputElement | null,
    ): void {
        const o = read();
        if (o.disabled() || o.readonly() || busyRef.current) return;
        const from = o.value();
        const place = from.slice(0, index).filter((item) => !o.locked(item)).length;
        const selector = o.removeSelector ?? 'button';
        const button = chips
            ?.querySelectorAll('li')
            [index]?.querySelector<HTMLButtonElement>(selector);
        // Once the caller's commit has waited, focus moves on only from where it was left: the
        // chip's button, or nowhere.
        const held = (): boolean => {
            const active = document.activeElement;
            return active === null || active === document.body || active === button;
        };
        removeAt(
            index,
            (waited) => {
                if (!waited || held()) pendingFocus.current = { place, from, chips, input };
            },
            () => {
                if (held()) button?.focus();
            },
        );
    }

    // A chip went by its remove button: once the list is drawn without it, focus the remove
    // button of the item now at its place among the removable items (a locked item has none),
    // else the previous one, else the input. A render that still draws the old items drops the
    // request.
    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (pending === null) return;
        pendingFocus.current = null;
        const now = latest.current.value();
        const unchanged =
            pending.from.length === now.length && pending.from.every((item, i) => item === now[i]);
        if (unchanged) return;
        const selector = latest.current.removeSelector ?? 'button';
        const buttons = pending.chips?.querySelectorAll<HTMLButtonElement>(`li ${selector}`);
        const next = buttons?.[pending.place] ?? buttons?.[pending.place - 1];
        if (next !== undefined) next.focus();
        else pending.input?.focus();
    });

    /** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
    function onBoxKeyDown(
        event: ReactKeyboardEvent<HTMLElement>,
        box: HTMLElement | null,
        input: HTMLInputElement | null,
    ): void {
        const target = event.target as HTMLElement;
        if (target.tagName !== 'BUTTON') return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const buttons = Array.from(box?.querySelectorAll<HTMLButtonElement>('button') ?? []);
        const at = buttons.indexOf(target as HTMLButtonElement);
        if (at < 0) return;
        event.preventDefault();
        if (event.key === 'ArrowLeft') buttons[Math.max(0, at - 1)]?.focus();
        else if (at === buttons.length - 1) input?.focus();
        else buttons[at + 1]?.focus();
    }

    /** Backspace in an empty input removes the last item that is not locked, once per press. */
    function onBackspace(
        event: ReactKeyboardEvent<HTMLInputElement>,
        input: HTMLInputElement,
    ): void {
        const o = read();
        if (input.value !== '' || o.disabled() || o.readonly()) return;
        const value = o.value();
        let last = value.length - 1;
        while (last >= 0 && o.locked(value[last]!)) last--;
        if (last < 0) return;
        event.preventDefault();
        // A held Backspace that cleared the text does not run on into the items.
        if (event.repeat) return;
        removeAt(last);
    }

    function onCompositionStart(): void {
        composingRef.current = true;
    }

    function onCompositionEnd(): void {
        composingRef.current = false;
        justComposed.current = true;
        setTimeout(() => {
            justComposed.current = false;
        }, 0);
    }

    /**
     * Whether a key belongs to an input method: while it composes (Safari reports that by
     * `keyCode` 229 only), and in the task of its `compositionend`, where Safari sends the
     * confirming Enter.
     */
    function composing(event: ReactKeyboardEvent<HTMLInputElement>): boolean {
        const native = event.nativeEvent;
        return (
            native.isComposing ||
            native.keyCode === 229 ||
            composingRef.current ||
            justComposed.current
        );
    }

    function markTabJudged(): void {
        tabJudged.current = true;
        setTimeout(() => {
            tabJudged.current = false;
        }, 0);
    }

    /** Whether the Tab that caused this blur already judged the text; it is not judged twice. */
    function takeTabJudged(): boolean {
        if (!tabJudged.current) return false;
        tabJudged.current = false;
        return true;
    }

    /** The next keystroke clears a refusal and the duplicate's line. */
    function clearNotes(): void {
        setRefusal(null);
        setStatus('');
    }

    return {
        term,
        setTerm,
        busy,
        isBusy: () => busyRef.current,
        refusal,
        status,
        announcement,
        marked,
        atMax,
        removable,
        shut,
        taken,
        commitText,
        commitItem,
        rewrite,
        commitMany,
        takeSeparator,
        removeAt,
        removeFromChip,
        onBoxKeyDown,
        onBackspace,
        onCompositionStart,
        onCompositionEnd,
        composing,
        inComposition: () => composingRef.current,
        markTabJudged,
        takeTabJudged,
        clearNotes,
        announce,
    };
}
