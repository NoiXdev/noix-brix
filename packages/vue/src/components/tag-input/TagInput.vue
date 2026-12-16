<script setup lang="ts">
import type { FieldPassThrough } from '../../lib/passThrough';
import { TAG_INPUT_LABELS, formatLabel, matchesOption } from '@noix-dev/brix-core';
import { onClickOutside, useDebounceFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue';
import type { CSSProperties, HTMLAttributes, Ref } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { takeListEscape } from '../../lib/escapeHold';
import { useTextFieldModel } from '../../lib/textFieldModel';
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
 * `refusal-change` carries the message, which a caller hands to a `FormField`'s `error`. The next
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
 * locally unless `serverFilter` (then `search` is emitted, debounced, and `loading` draws the
 * loading line). Nothing is highlighted until an arrow is pressed, so Enter commits the typed
 * text unless a suggestion was chosen on purpose; a chosen suggestion commits its `value`.
 * Escape closes the panel and nothing else, inside the package's `Dialog` too.
 * Without suggestions the input is a plain text field.
 *
 * The chips, their keyboard, `disabled`, `readonly` and the `FormField` wiring are the multi
 * select's: every attribute lands on the input, `aria-invalid` on the box too, `class` on the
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
 * reported: the text and the chips stay, the box takes the invalid edge, `refusal-change` carries
 * the string, else the error's `message`, else the words announced ("Tag {tag} was not added",
 * "Tag {tag} was not removed", or "The tags were not saved" for a change of more than one tag),
 * and the next keystroke clears it. A split paste that is refused leaves the input as it was before
 * the paste. After a refused removal by its button, focus is on that button. A result that arrives
 * after the field is gone is ignored.
 *
 * A resolve reports the list the field computed when it called `commit`, so a list the parent
 * handed down in between is overwritten by that report, and the parent's next value wins, as with
 * any controlled value. A resolve also clears a refusal an earlier commit left, never one of
 * `validate`. A `commit` that throws refuses at once. A promise that never settles keeps the field busy: settling it is the
 * caller's. While an addition waits, the other chips' remove buttons do nothing; the box's
 * `aria-busy` says why. `disabled` turned on while a commit waits does not stop it from settling.
 */
const props = withDefaults(
    defineProps<
        {
            /** The tags, in the order they were added. */
            modelValue: string[];
            /** The input's id, so a `<label for>` can name it. */
            id?: string;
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
             * Commits the text, or chooses the highlighted suggestion, on a plain Tab, as Enter does.
             * The Tab is cancelled only when a tag was added; otherwise focus moves on.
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
            /** Stops filtering the suggestions locally: typing emits a debounced `search`. */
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
            class?: HTMLAttributes['class'];
            /**
             * Called with every change the field itself accepts, before it is reported: `next` is the
             * whole list, `change` the tags added and removed. Returning nothing, the change is
             * reported at once, as without it. Returning a promise, the field is busy until it
             * settles: resolved with nothing, the change is reported; rejected, or resolved with a
             * string, it is refused. One that throws refuses at once.
             */
            commit?: (
                next: string[],
                change: { added: string[]; removed: string[] },
            ) => void | Promise<void | string>;
        } & /* @vue-ignore */ Omit<
            FieldPassThrough,
            | 'id'
            | 'max'
            | 'disabled'
            | 'readonly'
            | 'placeholder'
            | 'type'
            | 'role'
            | 'autocomplete'
        >
    >(),
    {
        id: undefined,
        separators: () => [','],
        validate: undefined,
        normalise: undefined,
        caseSensitive: false,
        commitOnBlur: false,
        commitOnTab: false,
        max: undefined,
        isLocked: undefined,
        lockedReason: undefined,
        suggestions: undefined,
        serverFilter: false,
        loading: false,
        listLabel: undefined,
        disabled: false,
        readonly: false,
        placeholder: undefined,
        commit: undefined,
    },
);

const emit = defineEmits<{
    /** The tags, in the order they were added. */
    (e: 'update:modelValue', value: string[]): void;
    /**
     * A refusal's message, or `null` once it is cleared by the next keystroke or by a commit that
     * resolves.
     */
    (e: 'refusal-change', message: string | null): void;
    /** The text typed, debounced by a quarter of a second. Only emitted with `serverFilter`. */
    (e: 'search', term: string): void;
}>();

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const labels = useFamilyLabels(TAG_INPUT_LABELS);

const baseId = useId();
const listId = `${baseId}-list`;
const nameId = `${baseId}-name`;
const statusId = `${baseId}-status`;

/** How long the duplicate's chip stays marked. */
const MARK_MS = 1200;
/** The most tags one paste adds; what follows is not read, and that is said. */
const PASTE_MAX = 200;

const root = ref<HTMLElement | null>(null);
const boxEl = ref<HTMLElement | null>(null);
const chipsEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const term = ref('');
const open = ref(false);
const activeIndex = ref(-1);
const announcement = ref('');
const refusal = ref<string | null>(null);
const status = ref('');
/** The duplicate's mark: the compared form of the tag it points at, so it stays on that tag. */
const marked = ref<string | null>(null);
/** True through the task of a `compositionend`, so the key that confirmed it is not taken. */
let justComposed = false;
/**
 * True through the task of a Tab that judged the text or a suggestion and added nothing, so the
 * blur that Tab causes does not judge again (one refusal, one announcement per keystroke).
 */
let tabJudged = false;
let markTimer: ReturnType<typeof setTimeout> | undefined;
/** A commit the caller's promise holds: `removing` names the tag a removal takes. */
const busy = ref<{ removing?: string } | null>(null);
let alive = true;
onBeforeUnmount(() => {
    alive = false;
});
/** The text the input held before its latest change, so a change while busy can be undone. */
let previousTerm = '';
watch(
    term,
    (_now, old) => {
        previousTerm = old;
    },
    { flush: 'sync' },
);

const atMax = computed(() => props.max !== undefined && props.modelValue.length >= props.max);
const removable = computed(() => !props.disabled && !props.readonly);
/** Nothing can be added: disabled, read only or full. */
const shut = computed(() => props.disabled || props.readonly || atMax.value);
const hasSuggestions = computed(() => props.suggestions !== undefined);

const listName = computed(() =>
    formatLabel(labels.value.multiSelectListName, {
        label: props.listLabel ?? labels.value.tagInputListLabel,
        count: props.modelValue.length,
    }),
);
const inputPlaceholder = computed(() =>
    atMax.value && !props.disabled && !props.readonly
        ? formatLabel(labels.value.tagInputCount, {
              count: props.modelValue.length,
              max: props.max!,
          })
        : props.placeholder,
);

function locked(tag: string): boolean {
    return props.isLocked?.(tag) === true;
}

/** The form two tags are compared in: as written with `caseSensitive`, else lowercased. */
function compared(tag: string): string {
    return props.caseSensitive ? tag : tag.toLowerCase();
}

/** The compared form of every tag, so a duplicate is found without a scan. */
const taken = computed(() => new Set(props.modelValue.map(compared)));

/** The suggestions to draw: those not already a tag, matching the text unless the caller filters. */
const shown = computed(() => {
    const list = props.suggestions ?? [];
    const fresh = list.filter((s) => !taken.value.has(compared(String(s.value))));
    if (props.serverFilter) return fresh;
    return fresh.filter((s) => matchesOption(s, term.value));
});
const rowCount = computed(() => (props.loading ? 0 : shown.value.length));
const panelOpen = computed(
    () =>
        open.value &&
        hasSuggestions.value &&
        busy.value === null &&
        (props.loading || shown.value.length > 0),
);

function rowId(index: number): string {
    return `${baseId}-row-${index}`;
}
const activeDescendant = computed(() =>
    panelOpen.value && activeIndex.value >= 0 && activeIndex.value < rowCount.value
        ? rowId(activeIndex.value)
        : undefined,
);
function hasParts(option: SearchSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}

/** Says something in the live region; cleared first, so the same words are said again. */
function announce(text: string): void {
    announcement.value = '';
    void nextTick(() => {
        announcement.value = text;
    });
}

/** Whether the refusal standing was left by a commit, which a commit that resolves may clear. */
let refusalByCommit = false;

function setRefusal(message: string | null, byCommit = false): void {
    refusalByCommit = byCommit && message !== null;
    if (refusal.value === message) return;
    refusal.value = message;
    emit('refusal-change', message);
}

function markDuplicate(tag: string): void {
    clearTimeout(markTimer);
    marked.value = compared(tag);
    markTimer = setTimeout(() => {
        marked.value = null;
    }, MARK_MS);
}
onBeforeUnmount(() => clearTimeout(markTimer));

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

/** Refuses a change the caller turned down: the message, else the words said. */
function refuse(message: string | undefined, change: Write): void {
    setRefusal(message ?? change.words, true);
    announce(change.words);
    change.refused?.();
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
        result = props.commit?.(change.next, change.change);
    } catch (error) {
        refuse(messageOf(error), change);
        return 'refused';
    }
    if (!isThenable(result)) {
        emit('update:modelValue', change.next);
        change.done(false);
        return 'done';
    }
    busy.value = { removing: change.removing };
    closeMenu();
    const settle = (): boolean => {
        if (!alive) return false;
        busy.value = null;
        return true;
    };
    Promise.resolve(result).then(
        (value) => {
            if (!settle()) return;
            if (typeof value === 'string') {
                refuse(value === '' ? undefined : value, change);
                return;
            }
            // A retry that succeeds clears the refusal the last attempt left, and only that one:
            // a refusal of `validate` stands while its text is in the input.
            if (refusalByCommit) setRefusal(null);
            emit('update:modelValue', change.next);
            change.done(true);
        },
        (error: unknown) => {
            if (settle()) refuse(messageOf(error), change);
        },
    );
    return 'pending';
}

type Outcome =
    | { kind: 'added'; tag: string }
    | { kind: 'empty' }
    | { kind: 'refused'; message: string }
    | { kind: 'duplicate'; tag: string }
    | { kind: 'full' };

/** Judges one piece of text against `count` tags whose compared forms are `keys`. */
function judge(text: string, keys: ReadonlySet<string>, count: number): Outcome {
    let tag = text.trim();
    if (tag === '') return { kind: 'empty' };
    if (props.normalise) tag = props.normalise(tag).trim();
    if (tag === '') return { kind: 'empty' };
    const message = props.validate?.(tag);
    if (message !== undefined) return { kind: 'refused', message };
    if (keys.has(compared(tag))) return { kind: 'duplicate', tag };
    if (props.max !== undefined && count >= props.max) return { kind: 'full' };
    return { kind: 'added', tag };
}

/** Says what a duplicate is and marks the chip it repeats. */
function showDuplicate(tag: string): void {
    const said = formatLabel(labels.value.tagInputDuplicate, { tag });
    status.value = said;
    markDuplicate(tag);
    announce(said);
}

/**
 * Commits `text` as one tag; `added` runs once it is reported. Answers `'added'` when it was,
 * `'pending'` while the caller's commit waits, else `false`.
 */
function commitOne(text: string, added: () => void): 'added' | 'pending' | false {
    if (shut.value || busy.value !== null) return false;
    const outcome = judge(text, taken.value, props.modelValue.length);
    switch (outcome.kind) {
        case 'added': {
            const tag = outcome.tag;
            const result = write({
                next: [...props.modelValue, tag],
                change: { added: [tag], removed: [] },
                words: formatLabel(labels.value.tagInputNotAdded, { tag }),
                done: () => {
                    announce(formatLabel(labels.value.tagInputAdded, { tag }));
                    added();
                },
            });
            if (result === 'refused') return false;
            return result === 'done' ? 'added' : 'pending';
        }
        case 'refused':
            setRefusal(outcome.message);
            return false;
        case 'duplicate':
            showDuplicate(outcome.tag);
            return false;
        default:
            return false;
    }
}

/** Commits what is typed; the input is cleared only when it became a tag. */
function commitTerm(): void {
    commitOne(term.value, clearTerm);
}

function clearTerm(): void {
    term.value = '';
    closeMenu();
}

/**
 * Splits `text` on the separators and on newlines, committing every part in order, and hands
 * `place` the text left in the input: the first part refused, else nothing. One part is committed
 * as the keys commit it, with the same announcement; the count is for two or more. At most
 * `PASTE_MAX` parts are added, and the parts after that are not read, which is announced. While
 * the caller's commit waits the input shows one part as it was typed, and two or more as
 * `before`, the text it held before them; a refusal leaves it so.
 */
function commitMany(text: string, before: string, place: (kept: string) => void): void {
    if (shut.value || busy.value !== null) return;
    const parts = splitParts(text).filter((part) => part.trim() !== '');
    if (parts.length === 1) {
        const part = parts[0]!;
        if (commitOne(part, () => place('')) !== 'added') term.value = part.trim();
        closeMenu();
        return;
    }
    const tags = [...props.modelValue];
    const keys = new Set(taken.value);
    let added = 0;
    let refused = 0;
    let dropped = 0;
    let kept: string | undefined;
    let first: Outcome | undefined;
    for (const part of parts) {
        if (added === PASTE_MAX) {
            dropped++;
            continue;
        }
        const outcome = judge(part, keys, tags.length);
        if (outcome.kind === 'added') {
            tags.push(outcome.tag);
            keys.add(compared(outcome.tag));
            added++;
            continue;
        }
        refused++;
        if (kept === undefined) {
            kept = part.trim();
            first = outcome;
        }
    }
    const report = (): void => {
        place(kept ?? '');
        if (first?.kind === 'refused') setRefusal(first.message);
        if (first?.kind === 'duplicate') {
            status.value = formatLabel(labels.value.tagInputDuplicate, { tag: first.tag });
            markDuplicate(first.tag);
        }
        if (added + refused > 0) {
            const pasted = formatLabel(labels.value.tagInputPasted, { added, refused });
            const unread = formatLabel(labels.value.tagInputPasteDropped, {
                count: dropped,
                max: PASTE_MAX,
            });
            announce(dropped > 0 ? `${pasted}. ${unread}` : pasted);
        }
    };
    if (added > 0) {
        const fresh = tags.slice(props.modelValue.length);
        const result = write({
            next: tags,
            change: { added: fresh, removed: [] },
            words:
                fresh.length === 1
                    ? formatLabel(labels.value.tagInputNotAdded, { tag: fresh[0]! })
                    : labels.value.tagInputNotSaved,
            done: report,
        });
        if (result !== 'done') term.value = before;
    } else {
        report();
    }
    closeMenu();
}

function splitParts(text: string): string[] {
    let parts = text.split(/\r?\n/);
    for (const separator of props.separators) {
        if (separator === '') continue;
        parts = parts.flatMap((part) => part.split(separator));
    }
    return parts;
}
function holdsSeparator(text: string): boolean {
    return /[\r\n]/.test(text) || props.separators.some((s) => s !== '' && text.includes(s));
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
    if (busy.value !== null) return false;
    const tag = props.modelValue[index];
    if (tag === undefined || locked(tag)) return false;
    write({
        next: props.modelValue.filter((_, i) => i !== index),
        change: { added: [], removed: [tag] },
        words: formatLabel(labels.value.tagInputNotRemoved, { tag }),
        removing: tag,
        done: (waited) => {
            announce(formatLabel(labels.value.tagInputRemoved, { tag }));
            removed?.(waited);
        },
        refused,
    });
    return true;
}

/**
 * A chip went by its remove button: focus the remove button of the tag now at its place among
 * the removable tags (a locked tag has none), else the previous one, else the input.
 */
function removeFromChip(index: number): void {
    if (!removable.value || busy.value !== null) return;
    const place = props.modelValue.slice(0, index).filter((tag) => !locked(tag)).length;
    const button = chipsEl.value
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
            if (waited && !held()) return;
            // After the chip's own hand-on, which finds no chip beside it in its list item.
            void nextTick(() => {
                const buttons = chipsEl.value?.querySelectorAll<HTMLButtonElement>('li button');
                const next = buttons?.[place] ?? buttons?.[place - 1];
                if (next !== undefined) next.focus();
                else inputEl.value?.focus();
            });
        },
        () => {
            if (held()) button?.focus();
        },
    );
}

function boxButtons(): HTMLButtonElement[] {
    return Array.from(boxEl.value?.querySelectorAll<HTMLButtonElement>('button') ?? []);
}

const emitSearch = useDebounceFn((value: string) => emit('search', value), 250);

// The panel is fixed and placed against the box, as `SearchSelect` places its panel.
const placed = ref({ left: 0, top: 0, width: 0 });
const panelStyle = computed<CSSProperties>(() => ({
    left: `${placed.value.left}px`,
    top: `${placed.value.top}px`,
    width: `${placed.value.width}px`,
}));
const GAP = 4;

function position(): void {
    const box = boxEl.value;
    if (box === null) return;
    const rect = box.getBoundingClientRect();
    const panel = panelEl.value;
    const height = panel?.offsetHeight ?? 0;
    const below = window.innerHeight - rect.bottom;
    const flipUp = height > 0 && below < height + GAP && rect.top > below;
    const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;
    // Guarded on a real measurement, as in `SearchSelect`: jsdom reports every box as zero.
    let shiftX = 0;
    let shiftY = 0;
    const landed = panel?.getBoundingClientRect();
    if (landed !== undefined && landed.width > 0) {
        shiftX = placed.value.left - landed.left;
        shiftY = placed.value.top - landed.top;
    }
    placed.value = { left: rect.left + shiftX, top: wantTop + shiftY, width: rect.width };
}

const TRACK = { capture: true, passive: true } as const;
function track(): void {
    window.addEventListener('scroll', position, TRACK);
    window.addEventListener('resize', position);
}
function untrack(): void {
    window.removeEventListener('scroll', position, TRACK);
    window.removeEventListener('resize', position);
}
onBeforeUnmount(untrack);

function openMenu(): void {
    if (!hasSuggestions.value || shut.value || busy.value !== null || open.value) return;
    open.value = true;
    activeIndex.value = -1;
    position();
    track();
    void nextTick(position);
}

function closeMenu(): void {
    emitSearch.cancel();
    open.value = false;
    activeIndex.value = -1;
    untrack();
}

function nextIndex(from: number, delta: 1 | -1): number {
    let next = from;
    for (;;) {
        next += delta;
        if (next < 0 || next > rowCount.value - 1) return -1;
        if (shown.value[next]?.disabled !== true) return next;
    }
}
function highlight(index: number): void {
    if (index < 0) return;
    activeIndex.value = index;
    void nextTick(() => {
        document.getElementById(rowId(index))?.scrollIntoView?.({ block: 'nearest' });
    });
}

function choose(option: SearchSelectOption): void {
    if (option.disabled) return;
    commitOne(String(option.value), clearTerm);
}

/**
 * A plain Tab with `commitOnTab`: chooses the highlighted suggestion, else commits the text, as
 * Enter does. Answers whether a tag was added; only then is the Tab cancelled.
 */
function commitTab(key: KeyboardEvent): boolean {
    if (key.shiftKey || key.ctrlKey || key.metaKey || key.altKey || key.repeat) return false;
    if (shut.value || busy.value !== null) return false;
    const option =
        panelOpen.value && activeIndex.value >= 0 ? shown.value[activeIndex.value] : undefined;
    const text = option !== undefined ? String(option.value) : term.value;
    if (option === undefined && text.trim() === '') return false;
    if (option?.disabled) return false;
    const result = commitOne(text, clearTerm);
    if (result === 'added') return true;
    // A commit that waits lets the Tab move on; it settles all the same.
    if (result === 'pending') return false;
    tabJudged = true;
    setTimeout(() => {
        tabJudged = false;
    }, 0);
    return false;
}

/** The next keystroke clears a refusal and the duplicate's line. */
function clearNotes(): void {
    setRefusal(null);
    status.value = '';
}

/** A key pressed with Ctrl (not AltGr, which sets Ctrl and Alt) or Meta: a shortcut, not ours. */
function isChord(key: KeyboardEvent): boolean {
    return key.metaKey || (key.ctrlKey && !key.altKey);
}

function onInputKeydown(event: Event): void {
    const key = event as KeyboardEvent;
    const input = key.target as HTMLInputElement;
    // An input method owns its keys: while it composes (Safari reports that by `keyCode` 229
    // only), and in the task of its `compositionend`, where Safari sends the confirming Enter.
    if (key.isComposing || key.keyCode === 229 || justComposed) {
        // An Escape that cancels a composition is the input method's: it closes no layer.
        if (key.key === 'Escape' && panelOpen.value) takeListEscape(key, true);
        return;
    }
    if (props.separators.includes(key.key) && !isChord(key)) {
        key.preventDefault();
        if (!props.readonly) commitTerm();
        return;
    }
    switch (key.key) {
        case 'Enter': {
            // Read only, disabled or full nothing can be added, and an empty Enter adds nothing:
            // that Enter, and one with Ctrl or Meta, is the form's, so the form submits.
            if (isChord(key)) return;
            if (key.repeat) {
                // A held Enter adds once, and its repeats never submit: not even the repeats of
                // the Enter that added the last tag `max` allows and left the field full.
                key.preventDefault();
                return;
            }
            // While a commit waits, an Enter neither adds nor submits.
            if (busy.value !== null) {
                key.preventDefault();
                return;
            }
            if (shut.value) return;
            const picking = panelOpen.value && activeIndex.value >= 0;
            if (!picking && term.value.trim() === '') return;
            key.preventDefault();
            if (picking) {
                const option = shown.value[activeIndex.value];
                if (option) choose(option);
            } else {
                commitTerm();
            }
            break;
        }
        case 'ArrowDown':
        case 'ArrowUp': {
            if (!hasSuggestions.value || shut.value || busy.value !== null) return;
            key.preventDefault();
            openMenu();
            const down = key.key === 'ArrowDown';
            if (activeIndex.value < 0)
                highlight(nextIndex(down ? -1 : rowCount.value, down ? 1 : -1));
            else highlight(nextIndex(activeIndex.value, down ? 1 : -1));
            break;
        }
        case 'Escape':
            // Consumed only while the panel is open, so a dialog around the field still hears it.
            // A held key's repeats are swallowed until it is up (`lib/escapeHold.ts`).
            if (!panelOpen.value) return;
            if (takeListEscape(key)) closeMenu();
            break;
        case 'Tab':
            if (props.commitOnTab && commitTab(key)) key.preventDefault();
            if (open.value) closeMenu();
            break;
        case 'Backspace': {
            if (input.value !== '' || !removable.value) return;
            let last = props.modelValue.length - 1;
            while (last >= 0 && locked(props.modelValue[last]!)) last--;
            if (last < 0) return;
            key.preventDefault();
            // A held Backspace that cleared the text does not run on into the tags.
            if (key.repeat) return;
            removeAt(last);
            break;
        }
        case 'ArrowLeft': {
            if (input.value !== '' || input.selectionStart !== 0) return;
            const button = boxButtons().at(-1);
            if (button === undefined) return;
            key.preventDefault();
            // Focus leaves the combobox, so its panel closes, as in `MultiSelect`.
            if (open.value) closeMenu();
            button.focus();
            break;
        }
    }
}

function onInput(): void {
    // The input is read only while a commit waits; its text is kept.
    if (busy.value !== null) {
        term.value = previousTerm;
        return;
    }
    clearNotes();
    // A separator that reached the text without its key (a phone keyboard, an IME): split there.
    if (holdsSeparator(term.value)) {
        const parts = splitParts(term.value);
        const rest = parts.pop() ?? '';
        // What follows the last separator is still being typed; a refused part, if any, wins.
        commitMany(parts.join('\n'), previousTerm, (kept) => {
            term.value = kept === '' ? rest : kept;
        });
        return;
    }
    activeIndex.value = -1;
    if (term.value.trim() !== '') openMenu();
    else closeMenu();
    if (props.serverFilter && open.value) void emitSearch(term.value);
}

function onPaste(event: Event): void {
    const paste = event as ClipboardEvent;
    const text = paste.clipboardData?.getData('text') ?? '';
    if (busy.value !== null) {
        paste.preventDefault();
        return;
    }
    if (!holdsSeparator(text) || shut.value) return;
    paste.preventDefault();
    clearNotes();
    commitMany(`${term.value}${text}`, term.value, (kept) => {
        term.value = kept;
    });
}

function onCompositionend(): void {
    // The field's own `input` that the model sends at the end of a composition has run by now.
    justComposed = true;
    setTimeout(() => {
        justComposed = false;
    }, 0);
}

function onBlur(): void {
    // The Tab that caused this blur already judged the text; it is not judged twice.
    if (tabJudged) {
        tabJudged = false;
        return;
    }
    if (props.commitOnBlur && !props.readonly && term.value.trim() !== '') commitTerm();
}

/** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
function onBoxKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.tagName !== 'BUTTON') return;
    if (event.key === 'Escape' && panelOpen.value) {
        // A press on a chip can leave the panel open; Escape there closes it, and only it.
        if (takeListEscape(event)) closeMenu();
        return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const buttons = boxButtons();
    const at = buttons.indexOf(target as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') {
        buttons[Math.max(0, at - 1)]?.focus();
    } else if (at === buttons.length - 1) {
        inputEl.value?.focus();
    } else {
        buttons[at + 1]?.focus();
    }
}

/** A press on the box outside its buttons puts the caret in the input. */
function onBoxClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('button') !== null) return;
    if (props.disabled) return;
    inputEl.value?.focus();
}

watch(shut, (now) => {
    if (now && open.value) closeMenu();
});
watch(shown, () => {
    if (activeIndex.value >= rowCount.value) activeIndex.value = -1;
});

onClickOutside(root, () => {
    if (open.value) closeMenu();
});

const { bound, vFieldValue } = useTextFieldModel(term as Ref<string | number | undefined>, attrs);

const invalid = computed(() => {
    const value = attrs['aria-invalid'];
    const given = value !== undefined && value !== false && value !== 'false';
    return given || refusal.value !== null ? 'true' : undefined;
});

/** The consumer's attributes for the input, the description joined, the own listeners behind. */
function inputAttrs(): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...bound() };
    delete rest.class;
    delete rest.id;
    const described = [rest['aria-describedby'], status.value ? statusId : undefined]
        .filter((value) => typeof value === 'string' && value !== '')
        .join(' ');
    rest['aria-describedby'] = described === '' ? undefined : described;
    return consumerFirst(rest, {
        onKeydown: onInputKeydown,
        onInput: onInput as Listener,
        onPaste: onPaste as Listener,
        onCompositionend: onCompositionend as Listener,
        onBlur: onBlur as Listener,
    });
}

/** The panel's list is named as the input is, by the field's label. */
const listLabelledBy = computed(() => {
    const value = attrs['aria-labelledby'];
    return typeof value === 'string' ? value : undefined;
});
</script>

<template>
    <div ref="root" data-slot="tag-input" :class="cn(TAG_ROOT, props.class)">
        <!-- The box is not a control of its own: a press on it only hands the caret on. -->
        <div
            ref="boxEl"
            data-slot="tag-input-box"
            :aria-invalid="invalid"
            :aria-busy="busy !== null ? 'true' : undefined"
            :class="
                cn(TAG_BOX, props.readonly && TAG_BOX_READONLY, props.disabled && TAG_BOX_DISABLED)
            "
            @click="onBoxClick"
            @keydown="onBoxKeydown"
        >
            <template v-if="props.modelValue.length > 0">
                <span :id="nameId" :class="TAG_LIST_NAME">{{ listName }}</span>
                <ul
                    ref="chipsEl"
                    data-slot="tag-input-chips"
                    :aria-labelledby="nameId"
                    :class="TAG_CHIPS"
                >
                    <li v-for="(tag, index) in props.modelValue" :key="tag" :class="TAG_CHIP_ITEM">
                        <Chip
                            :label="tag"
                            :kind="removable ? 'removable' : 'static'"
                            tone="neutral"
                            :locked="locked(tag)"
                            :locked-reason="locked(tag) ? props.lockedReason?.(tag) : undefined"
                            :remove-label="formatLabel(labels.tagInputRemove, { tag })"
                            :busy="busy?.removing === tag"
                            :class="compared(tag) === marked ? TAG_DUPLICATE : undefined"
                            @remove="removeFromChip(index)"
                        />
                    </li>
                </ul>
            </template>
            <input
                :id="props.id"
                ref="inputEl"
                v-field-value="term"
                v-bind="inputAttrs()"
                data-slot="tag-input-input"
                type="text"
                autocomplete="off"
                :role="hasSuggestions ? 'combobox' : undefined"
                :aria-autocomplete="hasSuggestions ? 'list' : undefined"
                :aria-expanded="hasSuggestions ? panelOpen : undefined"
                :aria-controls="panelOpen ? listId : undefined"
                :aria-activedescendant="activeDescendant"
                :aria-invalid="invalid"
                :disabled="props.disabled"
                :readonly="props.readonly || atMax || busy !== null"
                :placeholder="inputPlaceholder"
                :class="TAG_INPUT"
            />
            <span
                v-if="busy !== null && busy.removing === undefined"
                data-slot="tag-input-busy"
                :class="TAG_BUSY"
                ><Spinner size="sm"
            /></span>
        </div>
        <span v-if="status" :id="statusId" data-slot="tag-input-status" :class="TAG_STATUS">{{
            status
        }}</span>
        <span role="status" aria-live="polite" :class="TAG_LIVE">{{ announcement }}</span>

        <div
            v-if="panelOpen"
            ref="panelEl"
            data-slot="tag-input-panel"
            :style="panelStyle"
            :class="OPTION_PANEL"
        >
            <!-- The list never takes focus: mousedown is held so a click cannot move it out of
                 the input, and tabindex -1 keeps a scrolling list from being a tab stop. -->
            <ul
                :id="listId"
                role="listbox"
                tabindex="-1"
                :aria-labelledby="listLabelledBy"
                :class="OPTION_LIST"
                @mousedown.prevent
            >
                <li v-if="props.loading" :class="OPTION_LOADING">{{ labels.loadingResults }}</li>
                <template v-else>
                    <li
                        v-for="(option, index) in shown"
                        :id="rowId(index)"
                        :key="String(option.value)"
                        data-slot="tag-input-suggestion"
                        :data-active="index === activeIndex ? '' : undefined"
                        role="option"
                        aria-selected="false"
                        :aria-disabled="option.disabled ? true : undefined"
                        :class="
                            cn(
                                OPTION_ROW,
                                option.hint && OPTION_ROW_HINTED,
                                hasParts(option) && OPTION_ROW_PARTS,
                                index === activeIndex && OPTION_ROW_ACTIVE,
                            )
                        "
                        @click="choose(option)"
                        @mousemove="!option.disabled && (activeIndex = index)"
                    >
                        <span :class="OPTION_LABEL"
                            >{{ option.label
                            }}<span v-if="option.description" :class="OPTION_DESCRIPTION">{{
                                option.description
                            }}</span></span
                        ><span v-if="option.hint" :class="OPTION_HINT">{{ option.hint }}</span>
                    </li>
                </template>
            </ul>
            <div :class="TAG_FOOT">
                {{ formatLabel(labels.tagInputSuggestionHint, { term: term.trim() }) }}
            </div>
        </div>
    </div>
</template>
