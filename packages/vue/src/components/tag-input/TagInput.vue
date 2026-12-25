<script setup lang="ts">
import type { FieldPassThrough } from '../../lib/passThrough';
import { TAG_INPUT_LABELS, formatLabel, matchesOption } from '@noix-dev/brix-core';
import { onClickOutside, useDebounceFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue';
import { isChord, useChipEntry, type ChipJudgement } from '../../lib/chipEntry';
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
 *
 * While the suggestion list is open, a press anywhere in the control but the input keeps the focus
 * where it is, and focus that leaves the control by any other means (a script, a focus trap,
 * another field) closes the list and stays where it went, after `commitOnBlur` has judged the
 * text.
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

const root = ref<HTMLElement | null>(null);
const boxEl = ref<HTMLElement | null>(null);
const chipsEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const open = ref(false);
const activeIndex = ref(-1);

function locked(tag: string): boolean {
    return props.isLocked?.(tag) === true;
}

/** The form two tags are compared in: as written with `caseSensitive`, else lowercased. */
function compared(tag: string): string {
    return props.caseSensitive ? tag : tag.toLowerCase();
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

/** Trims, normalises and validates one text; the duplicate and the full check are the machine's. */
function judgeTag(text: string): ChipJudgement<string> {
    let tag = text.trim();
    if (tag === '') return { kind: 'empty' };
    if (props.normalise) tag = props.normalise(tag).trim();
    if (tag === '') return { kind: 'empty' };
    const message = props.validate?.(tag);
    if (message !== undefined) return { kind: 'refused', message };
    return { kind: 'item', item: tag };
}

const entry = useChipEntry<string>({
    value: () => props.modelValue,
    key: compared,
    judge: judgeTag,
    split: splitParts,
    holdsSeparator,
    separatorKey: (event) => props.separators.includes(event.key),
    keepRefused: (parts) => parts[0] ?? '',
    keepsDuplicates: true,
    fullIsUnread: false,
    max: () => props.max,
    disabled: () => props.disabled,
    readonly: () => props.readonly,
    locked,
    commit: () => props.commit,
    words: () => ({
        added: (tag) => formatLabel(labels.value.tagInputAdded, { tag }),
        removed: (tag) => formatLabel(labels.value.tagInputRemoved, { tag }),
        duplicate: (tag) => formatLabel(labels.value.tagInputDuplicate, { tag }),
        notAdded: (tag) => formatLabel(labels.value.tagInputNotAdded, { tag }),
        notRemoved: (tag) => formatLabel(labels.value.tagInputNotRemoved, { tag }),
        notSaved: () => labels.value.tagInputNotSaved,
        pasted: (added, refused) => formatLabel(labels.value.tagInputPasted, { added, refused }),
        pasteDropped: (count, max) =>
            formatLabel(labels.value.tagInputPasteDropped, { count, max }),
    }),
    emitValue: (next) => emit('update:modelValue', next),
    emitRefusal: (message) => emit('refusal-change', message),
    closePanel: () => closeMenu(),
});
const { term, busy, refusal, status, announcement, marked, atMax, removable, shut, taken } = entry;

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

/** Commits what is typed; the input is cleared only when it became a tag. */
function commitTerm(): void {
    entry.commitText(term.value, clearTerm);
}

function clearTerm(): void {
    term.value = '';
    closeMenu();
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
    entry.commitText(String(option.value), clearTerm);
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
    const result = entry.commitText(text, clearTerm);
    if (result === 'added') return true;
    // A commit that waits lets the Tab move on; it settles all the same.
    if (result === 'pending') return false;
    entry.markTabJudged();
    return false;
}

function onInputKeydown(event: Event): void {
    const key = event as KeyboardEvent;
    const input = key.target as HTMLInputElement;
    // An input method owns its keys: while it composes, and in the task of its `compositionend`.
    if (entry.composing(key)) {
        // An Escape that cancels a composition is the input method's: it closes no layer.
        if (key.key === 'Escape' && panelOpen.value) takeListEscape(key, true);
        return;
    }
    if (entry.takeSeparator(key, clearTerm)) return;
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
        case 'Backspace':
            entry.onBackspace(key, input);
            break;
        case 'ArrowLeft': {
            if (input.value !== '' || input.selectionStart !== 0) return;
            const button = Array.from(
                boxEl.value?.querySelectorAll<HTMLButtonElement>('button') ?? [],
            ).at(-1);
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
        term.value = entry.previous();
        return;
    }
    entry.clearNotes();
    // A separator that reached the text without its key (a phone keyboard, an IME): split there.
    if (holdsSeparator(term.value)) {
        const parts = splitParts(term.value);
        const rest = parts.pop() ?? '';
        // What follows the last separator is still being typed; a refused part, if any, wins.
        entry.commitMany(parts.join('\n'), entry.previous(), (kept) => {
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
    entry.clearNotes();
    entry.commitMany(`${term.value}${text}`, term.value, (kept) => {
        term.value = kept;
    });
}

function onBlur(): void {
    // The Tab that caused this blur already judged the text; it is not judged twice.
    if (entry.takeTabJudged()) return;
    if (props.commitOnBlur && !props.readonly && term.value.trim() !== '') commitTerm();
}

function onBoxKeydown(event: KeyboardEvent): void {
    entry.onBoxKeydown(event, boxEl.value, inputEl.value, panelOpen.value);
}

function removeFromChip(index: number): void {
    entry.removeFromChip(index, chipsEl.value, inputEl.value);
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

/**
 * While the list is open a press in the control never moves the focus, except into the input,
 * where it places the caret. Left alone, a press on the box around the input or on the panel's
 * edge sends the focus to the nearest focusable ancestor, a dialog say: the focus-out below would
 * close the list, and the box's own click open it again.
 */
function onRootMousedown(event: MouseEvent): void {
    if (panelOpen.value && event.target !== inputEl.value) event.preventDefault();
}

/**
 * Focus that leaves the root closes the list, and stays where it went. With no next target (a
 * script's `blur()`, the window losing focus) the focus is read once the move has settled: the
 * window's own blur leaves it on the input, and the list stays open for its return.
 */
function onRootFocusout(event: FocusEvent): void {
    if (!open.value) return;
    const box = root.value;
    if (box === null) return;
    const next = event.relatedTarget;
    if (next instanceof Node) {
        if (!box.contains(next)) closeMenu();
        return;
    }
    queueMicrotask(() => {
        if (!open.value) return;
        const active = (box.getRootNode() as Document | ShadowRoot).activeElement;
        if (active === null || !box.contains(active)) closeMenu();
    });
}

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
        onCompositionend: entry.onCompositionend as Listener,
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
    <div
        ref="root"
        data-slot="tag-input"
        :class="cn(TAG_ROOT, props.class)"
        @mousedown="onRootMousedown"
        @focusout="onRootFocusout"
    >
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
                            :busy="busy?.removing === compared(tag)"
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
