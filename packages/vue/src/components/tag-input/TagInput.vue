<script setup lang="ts">
import { formatLabel, matchesOption } from '@noix-dev/brix-core';
import { onClickOutside, useDebounceFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue';
import type { CSSProperties, HTMLAttributes, Ref } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useTextFieldModel } from '../../lib/textFieldModel';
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
 * `refusal-change` carries the message, which a caller hands to a `FormField`'s `error`. The next
 * keystroke clears it (`null`). A tag equal to one already there (ignoring case, unless
 * `caseSensitive`) is not a refusal: nothing is added, the text stays, the existing chip is marked
 * for 1.2 s, and a status line under the box says so until the next keystroke.
 *
 * `isLocked(tag)` draws a tag with the chip's lock and no remove button, and `lockedReason(tag)`
 * is read after it; Backspace in an empty input removes the last tag that is not locked. At `max`
 * the input is read only and its placeholder counts the tags; the chips stay removable.
 *
 * With `suggestions` the input is a `combobox` and typing opens `SearchSelect`'s panel, filtered
 * locally unless `serverFilter` (then `search` is emitted, debounced, and `loading` draws the
 * loading line). Nothing is highlighted until an arrow is pressed, so Enter commits the typed
 * text unless a suggestion was chosen on purpose; a chosen suggestion commits its `value`.
 * Without suggestions the input is a plain text field.
 *
 * The chips, their keyboard, `disabled`, `readonly` and the `FormField` wiring are the multi
 * select's: every attribute lands on the input, `aria-invalid` on the box too, `class` on the
 * root; Tab reaches each chip's remove button, then the input; ArrowLeft at the start of an empty
 * input goes to the last remove button, and ArrowLeft and ArrowRight move between the buttons.
 * Additions, removals, duplicates and pastes are announced in a polite live region in the root.
 */
const props = withDefaults(
    defineProps<{
        /** The tags, in the order they were added. */
        modelValue: string[];
        /** The input's id, so a `<label for>` can name it. */
        id?: string;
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
    }>(),
    {
        id: undefined,
        separators: () => [','],
        validate: undefined,
        normalise: undefined,
        caseSensitive: false,
        commitOnBlur: false,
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
    },
);

const emit = defineEmits<{
    /** The tags, in the order they were added. */
    (e: 'update:modelValue', value: string[]): void;
    /** A refusal's message, or `null` once it is cleared by the next keystroke. */
    (e: 'refusal-change', message: string | null): void;
    /** The text typed, debounced by a quarter of a second. Only emitted with `serverFilter`. */
    (e: 'search', term: string): void;
}>();

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const labels = useUiLabels();

const baseId = useId();
const listId = `${baseId}-list`;
const nameId = `${baseId}-name`;
const statusId = `${baseId}-status`;

/** How long the duplicate's chip stays marked. */
const MARK_MS = 1200;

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
const marked = ref(-1);
let markTimer: ReturnType<typeof setTimeout> | undefined;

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

function same(a: string, b: string): boolean {
    return props.caseSensitive ? a === b : a.toLowerCase() === b.toLowerCase();
}

/** The suggestions to draw: those not already a tag, matching the text unless the caller filters. */
const shown = computed(() => {
    const list = props.suggestions ?? [];
    const fresh = list.filter((s) => !props.modelValue.some((tag) => same(tag, String(s.value))));
    if (props.serverFilter) return fresh;
    return fresh.filter((s) => matchesOption(s, term.value));
});
const rowCount = computed(() => (props.loading ? 0 : shown.value.length));
const panelOpen = computed(
    () => open.value && hasSuggestions.value && (props.loading || shown.value.length > 0),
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

function setRefusal(message: string | null): void {
    if (refusal.value === message) return;
    refusal.value = message;
    emit('refusal-change', message);
}

function markDuplicate(index: number): void {
    clearTimeout(markTimer);
    marked.value = index;
    markTimer = setTimeout(() => {
        marked.value = -1;
    }, MARK_MS);
}
onBeforeUnmount(() => clearTimeout(markTimer));

type Outcome =
    | { kind: 'added'; tag: string }
    | { kind: 'empty' }
    | { kind: 'refused'; message: string }
    | { kind: 'duplicate'; tag: string; index: number }
    | { kind: 'full' };

/** Judges one piece of text against `tags`, without adding it. */
function judge(text: string, tags: readonly string[]): Outcome {
    let tag = text.trim();
    if (tag === '') return { kind: 'empty' };
    if (props.normalise) tag = props.normalise(tag).trim();
    if (tag === '') return { kind: 'empty' };
    const message = props.validate?.(tag);
    if (message !== undefined) return { kind: 'refused', message };
    const index = tags.findIndex((existing) => same(existing, tag));
    if (index >= 0) return { kind: 'duplicate', tag, index };
    if (props.max !== undefined && tags.length >= props.max) return { kind: 'full' };
    return { kind: 'added', tag };
}

/** Says what a duplicate is and marks the chip it repeats. */
function showDuplicate(tag: string, index: number): void {
    const said = formatLabel(labels.value.tagInputDuplicate, { tag });
    status.value = said;
    markDuplicate(index);
    announce(said);
}

/** Commits `text` as one tag. Answers whether the text was used up (added). */
function commit(text: string): boolean {
    if (shut.value) return false;
    const outcome = judge(text, props.modelValue);
    switch (outcome.kind) {
        case 'added': {
            emit('update:modelValue', [...props.modelValue, outcome.tag]);
            announce(formatLabel(labels.value.tagInputAdded, { tag: outcome.tag }));
            return true;
        }
        case 'refused':
            setRefusal(outcome.message);
            return false;
        case 'duplicate':
            showDuplicate(outcome.tag, outcome.index);
            return false;
        default:
            return false;
    }
}

/** Commits what is typed; the input is cleared only when it became a tag. */
function commitTerm(): void {
    if (commit(term.value)) {
        term.value = '';
        closeMenu();
    }
}

/** Splits `text` on the separators and on newlines, committing every part in order. */
function commitMany(text: string): void {
    if (shut.value) return;
    const parts = splitParts(text);
    const tags = [...props.modelValue];
    let added = 0;
    let refused = 0;
    let kept: string | undefined;
    let first: Outcome | undefined;
    for (const part of parts) {
        const outcome = judge(part, tags);
        if (outcome.kind === 'empty') continue;
        if (outcome.kind === 'added') {
            tags.push(outcome.tag);
            added++;
            continue;
        }
        refused++;
        if (kept === undefined) {
            kept = part.trim();
            first = outcome;
        }
    }
    if (added > 0) emit('update:modelValue', tags);
    term.value = kept ?? '';
    if (first?.kind === 'refused') setRefusal(first.message);
    if (first?.kind === 'duplicate') {
        status.value = formatLabel(labels.value.tagInputDuplicate, { tag: first.tag });
        if (first.index < props.modelValue.length) markDuplicate(first.index);
    }
    if (refused === 0 && added === 1) {
        announce(formatLabel(labels.value.tagInputAdded, { tag: tags.at(-1)! }));
    } else if (added + refused > 0) {
        announce(formatLabel(labels.value.tagInputPasted, { added, refused }));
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

function removeAt(index: number): void {
    const tag = props.modelValue[index];
    if (tag === undefined || locked(tag)) return;
    emit(
        'update:modelValue',
        props.modelValue.filter((_, i) => i !== index),
    );
    announce(formatLabel(labels.value.tagInputRemoved, { tag }));
}

/** A chip went by its remove button: focus the button now at its place, else the input. */
function removeFromChip(index: number): void {
    if (!removable.value) return;
    removeAt(index);
    // After the chip's own hand-on, which finds no chip beside it in its list item.
    void nextTick(() => {
        const next = chipsEl.value?.querySelectorAll<HTMLButtonElement>('li button')[index];
        if (next !== undefined) next.focus();
        else inputEl.value?.focus();
    });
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
    if (!hasSuggestions.value || shut.value || open.value) return;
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
    if (commit(String(option.value))) {
        term.value = '';
        closeMenu();
    }
}

/** The next keystroke clears a refusal and the duplicate's line. */
function clearNotes(): void {
    setRefusal(null);
    status.value = '';
}

function onInputKeydown(event: Event): void {
    const key = event as KeyboardEvent;
    const input = key.target as HTMLInputElement;
    if (key.isComposing) return;
    if (props.separators.includes(key.key)) {
        key.preventDefault();
        if (!props.readonly) commitTerm();
        return;
    }
    switch (key.key) {
        case 'Enter':
            if (props.readonly) return;
            // Enter belongs to the field: it never submits the form around it by accident.
            key.preventDefault();
            if (panelOpen.value && activeIndex.value >= 0) {
                const option = shown.value[activeIndex.value];
                if (option) choose(option);
            } else {
                commitTerm();
            }
            break;
        case 'ArrowDown':
        case 'ArrowUp': {
            if (!hasSuggestions.value || shut.value) return;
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
            if (!panelOpen.value) return;
            key.preventDefault();
            key.stopPropagation();
            closeMenu();
            break;
        case 'Tab':
            if (open.value) closeMenu();
            break;
        case 'Backspace': {
            if (input.value !== '' || !removable.value) return;
            let last = props.modelValue.length - 1;
            while (last >= 0 && locked(props.modelValue[last]!)) last--;
            if (last < 0) return;
            key.preventDefault();
            removeAt(last);
            break;
        }
        case 'ArrowLeft': {
            if (input.value !== '' || input.selectionStart !== 0) return;
            const button = boxButtons().at(-1);
            if (button === undefined) return;
            key.preventDefault();
            button.focus();
            break;
        }
    }
}

function onInput(): void {
    clearNotes();
    // A separator that reached the text without its key (a phone keyboard, an IME): split there.
    if (holdsSeparator(term.value)) {
        const parts = splitParts(term.value);
        const rest = parts.pop() ?? '';
        commitMany(parts.join('\n'));
        // What follows the last separator is still being typed; a refused part, if any, wins.
        if (term.value === '') term.value = rest;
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
    if (!holdsSeparator(text) || shut.value) return;
    paste.preventDefault();
    clearNotes();
    commitMany(`${term.value}${text}`);
}

function onBlur(): void {
    if (props.commitOnBlur && !props.readonly && term.value.trim() !== '') commitTerm();
}

/** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
function onBoxKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.tagName !== 'BUTTON') return;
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
                            :class="index === marked ? TAG_DUPLICATE : undefined"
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
                :readonly="props.readonly || atMax"
                :placeholder="inputPlaceholder"
                :class="TAG_INPUT"
            />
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
