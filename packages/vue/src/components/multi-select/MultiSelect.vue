<script setup lang="ts">
import {
    MULTI_SELECT_LABELS,
    dragCopyOf,
    foldSearch,
    formatLabel,
    matchesOption,
    moveItem,
    optionSections,
} from '@noix-dev/brix-core';
import { createReusableTemplate, onClickOutside, useDebounceFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue';
import type { CSSProperties, Ref } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { takeListEscape } from '../../lib/escapeHold';
import { usePointerDrag } from '../../lib/pointerDrag';
import { useTextFieldModel } from '../../lib/textFieldModel';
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
import type { FieldPassThrough } from '../../lib/passThrough';
import type { MultiSelectProps } from './props';

/**
 * `SearchSelect` for several values: the value is an array of string ids in the order they were
 * chosen, and the chips in the box show that order. A chosen option stays in the list, ticked, so
 * it can be unticked there; the option rows, the panel, the groups, the descriptions and hints,
 * loading, the empty line and the create row are `SearchSelect`'s.
 *
 * The query input after the chips is the `combobox`, and it is what a `FormField` wires: every
 * attribute (`id`, `aria-describedby`, `aria-labelledby`, `aria-required`, `aria-invalid`) lands
 * on it, `aria-invalid` on the box too, and `class` on the root. The list is named by the
 * input's `aria-labelledby`, else by its `aria-label`. The chips are a list named
 * "{listLabel}: {count}". Tab reaches each chip's remove button in chip order, then the input.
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
const props = withDefaults(
    defineProps<
        MultiSelectProps &
            /* @vue-ignore */ Omit<
                FieldPassThrough,
                | 'id'
                | 'disabled'
                | 'readonly'
                | 'placeholder'
                | 'max'
                | 'type'
                | 'role'
                | 'autocomplete'
            >
    >(),
    {
        selectedOptions: undefined,
        id: undefined,
        listLabel: undefined,
        max: undefined,
        pickerDisabled: false,
        pickerDisabledReason: undefined,
        disabled: false,
        readonly: false,
        missingLabel: undefined,
        maxVisible: undefined,
        reorder: false,
        placeholder: undefined,
        emptyText: undefined,
        loading: false,
        serverFilter: false,
        searchOnOpen: false,
        creatable: false,
    },
);

const emit = defineEmits<{
    /** The chosen ids, in the order they were chosen. */
    (e: 'update:modelValue', value: string[]): void;
    /** The text typed, debounced by a quarter of a second. Only emitted with `serverFilter`. */
    (e: 'search', term: string): void;
    /** The term typed in the quick-create row's offer, trimmed, when that row is chosen. */
    (e: 'create', term: string): void;
}>();

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const labels = useFamilyLabels(MULTI_SELECT_LABELS);

const baseId = useId();
const listId = `${baseId}-list`;
const nameId = `${baseId}-name`;
const reasonId = `${baseId}-reason`;
const moveHintId = `${baseId}-move`;

const root = ref<HTMLElement | null>(null);
const boxEl = ref<HTMLElement | null>(null);
const chipsEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const open = ref(false);
const term = ref('');
const activeIndex = ref(-1);
const expanded = ref(false);
const announcement = ref('');

/** What a chip is drawn from: the options, then the chosen ones the caller knows besides. */
const byValue = computed(
    () => new Map([...(props.selectedOptions ?? []), ...props.options].map((o) => [o.value, o])),
);

const chosen = computed(() => new Set(props.modelValue));

/**
 * Every chosen id as a chip: its option, or the caller's label for a value none holds. A
 * value may hold one id twice; each chip is keyed by its id and which of those it is.
 */
const chips = computed(() => {
    const seen = new Map<string, number>();
    return props.modelValue.map((id) => {
        const option = byValue.value.get(id);
        const nth = seen.get(id) ?? 0;
        seen.set(id, nth + 1);
        return {
            id,
            key: `${id}#${nth}`,
            option,
            label: option?.label ?? props.missingLabel?.(id) ?? id,
        };
    });
});

const folds = computed(
    () => props.maxVisible !== undefined && chips.value.length > props.maxVisible,
);
const shownChips = computed(() =>
    folds.value && !expanded.value ? chips.value.slice(0, props.maxVisible) : chips.value,
);
const hiddenCount = computed(() => chips.value.length - shownChips.value.length);

const atMax = computed(() => props.max !== undefined && props.modelValue.length >= props.max);
/** The picker alone is shut: by the prop or by the limit. */
const limited = computed(
    () => !props.disabled && !props.readonly && (props.pickerDisabled || atMax.value),
);
const pickerShut = computed(() => props.disabled || props.readonly || limited.value);
const removable = computed(() => !props.disabled && !props.readonly);
const reason = computed(() => {
    if (!limited.value) return undefined;
    if (props.pickerDisabledReason) return props.pickerDisabledReason;
    return atMax.value ? formatLabel(labels.value.multiSelectMaxReason, { max: props.max! }) : '';
});

const listName = computed(() =>
    formatLabel(labels.value.multiSelectListName, {
        label: props.listLabel ?? labels.value.multiSelectListLabel,
        count: props.modelValue.length,
    }),
);
// Read only, the input searches nothing, so it offers nothing; "Limit reached" is said only at the
// limit, and a picker the caller shut keeps the caller's placeholder.
const inputPlaceholder = computed(() => {
    if (props.readonly) return undefined;
    if (limited.value)
        return atMax.value ? labels.value.multiSelectLimitReached : props.placeholder;
    return props.placeholder ?? labels.value.search;
});
const emptyMessage = computed(() => props.emptyText ?? labels.value.noMatches);
const createText = computed(() =>
    formatLabel(labels.value.createOption, { term: term.value.trim() }),
);

/** The options in the order they are drawn: grouped, as `SearchSelect` draws them. */
function drawOrder(list: readonly MultiSelectOption[]): readonly MultiSelectOption[] {
    if (!list.some((o) => o.group !== undefined && o.group !== '')) {
        return list;
    }
    return optionSections(list).flatMap((section) => section.options);
}

const filtered = computed(() => {
    if (props.serverFilter || term.value.trim() === '') {
        return props.options;
    }
    return props.options.filter((o) => matchesOption(o, term.value));
});
const drawn = computed(() => drawOrder(filtered.value));

const sections = computed(() => {
    let index = 0;
    let groups = 0;
    return optionSections(drawn.value).map((section) => ({
        key: section.key,
        heading: section.heading,
        headingId: section.heading === undefined ? '' : `${baseId}-group-${groups++}`,
        rows: section.options.map((option) => ({ option, index: index++ })),
    }));
});

const showCreate = computed(() => {
    const value = term.value.trim();
    if (!props.creatable || value === '') {
        return false;
    }
    const needle = foldSearch(value);
    return !props.options.some((o) => foldSearch(o.label) === needle);
});
const rowCount = computed(() =>
    props.loading ? 0 : drawn.value.length + (showCreate.value ? 1 : 0),
);
const createIndex = computed(() => (showCreate.value ? drawn.value.length : -1));

function rowId(index: number): string {
    return `${baseId}-row-${index}`;
}
const activeDescendant = computed(() =>
    open.value && activeIndex.value >= 0 && activeIndex.value < rowCount.value
        ? rowId(activeIndex.value)
        : undefined,
);

function isTicked(option: MultiSelectOption): boolean {
    return chosen.value.has(option.value);
}
function hasParts(option: MultiSelectOption): boolean {
    return Boolean(option.description) || Boolean(option.hint);
}
function describedBy(option: MultiSelectOption, index: number): string | undefined {
    const ids = [
        option.description ? `${rowId(index)}-description` : undefined,
        option.hint ? `${rowId(index)}-hint` : undefined,
    ].filter((id) => id !== undefined);
    return ids.length > 0 ? ids.join(' ') : undefined;
}

/** Says something in the live region; cleared first, so the same words are said again. */
function announce(text: string): void {
    announcement.value = '';
    void nextTick(() => {
        announcement.value = text;
    });
}

// `inheritAttrs: false`, or the two props would also land on the row as attributes.
const [DefineRow, ReuseRow] = createReusableTemplate<{
    option: MultiSelectOption;
    index: number;
}>({ inheritAttrs: false });

// A search still waiting for a term that is gone is dropped: a create empties the term while the
// list stays open, and the old term's answer, sent after it, would narrow the list to text nobody
// sees. The React family reads its latest render the same way.
const emitSearch = useDebounceFn((value: string) => {
    if (value === term.value) emit('search', value);
}, 250);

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

function firstRow(): number {
    return nextIndex(-1, 1);
}
function lastRow(): number {
    return nextIndex(rowCount.value, -1);
}

function openMenu(start: 'none' | 'first' | 'last' = 'none'): void {
    if (pickerShut.value) return;
    if (!open.value) {
        open.value = true;
        activeIndex.value = -1;
        if (props.serverFilter && props.searchOnOpen) {
            emit('search', '');
        }
        position();
        track();
        void nextTick(position);
    }
    if (start === 'first') highlight(firstRow());
    if (start === 'last') highlight(lastRow());
}

function closeMenu(): void {
    emitSearch.cancel();
    open.value = false;
    term.value = '';
    activeIndex.value = -1;
    untrack();
}

function isSkipped(index: number): boolean {
    return index !== createIndex.value && drawn.value[index]?.disabled === true;
}
function nextIndex(from: number, delta: 1 | -1): number {
    let next = from;
    for (;;) {
        next += delta;
        if (next < 0 || next > rowCount.value - 1) return -1;
        if (!isSkipped(next)) return next;
    }
}
function scrollActiveIntoView(): void {
    if (activeIndex.value < 0) return;
    document.getElementById(rowId(activeIndex.value))?.scrollIntoView?.({ block: 'nearest' });
}
function highlight(index: number): void {
    if (index < 0) return;
    activeIndex.value = index;
    void nextTick(scrollActiveIntoView);
}
/** Moves the highlight, passing over disabled rows and stopping at either end (the listbox rule). */
function move(delta: 1 | -1): void {
    highlight(nextIndex(activeIndex.value, delta));
}

function add(option: MultiSelectOption): void {
    const next = [...props.modelValue, option.value];
    emit('update:modelValue', next);
    const said = formatLabel(labels.value.multiSelectAdded, {
        label: option.label,
        count: next.length,
    });
    const reached = props.max !== undefined && next.length >= props.max;
    if (reached) {
        // The picker shuts with this choice: say why once, with it, and close the list.
        const why =
            props.pickerDisabledReason ??
            formatLabel(labels.value.multiSelectMaxReason, { max: props.max! });
        announce(`${said} ${why}`);
        closeMenu();
    } else {
        announce(said);
    }
}

function removeAt(index: number): void {
    const chip = chips.value[index];
    if (chip === undefined) return;
    const next = props.modelValue.filter((_, i) => i !== index);
    emit('update:modelValue', next);
    announce(
        formatLabel(labels.value.multiSelectRemoved, { label: chip.label, count: next.length }),
    );
}

function toggle(option: MultiSelectOption): void {
    if (option.disabled || pickerShut.value) return;
    const at = props.modelValue.indexOf(option.value);
    if (at >= 0) {
        removeAt(at);
    } else {
        add(option);
    }
}

function create(): void {
    emit('create', term.value.trim());
    term.value = '';
    activeIndex.value = -1;
}

function confirmActive(): void {
    if (activeIndex.value < 0 || activeIndex.value >= rowCount.value) return;
    if (activeIndex.value === createIndex.value) {
        create();
        return;
    }
    const option = drawn.value[activeIndex.value];
    if (option) toggle(option);
}

/** The remove buttons and the fold toggle, in order: the box's controls before the input. */
function boxButtons(): HTMLButtonElement[] {
    return Array.from(boxEl.value?.querySelectorAll<HTMLButtonElement>('button') ?? []);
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

// ---- Another order: `reorder` ----

const reorderable = computed(() => props.reorder && removable.value && chips.value.length > 1);

/** The chips' list items in order, without the drop bar's. */
function chipItems(): HTMLElement[] {
    return Array.from(
        chipsEl.value?.querySelectorAll<HTMLElement>(':scope > li:not([data-slot])') ?? [],
    );
}

/** Moves the chip whose remove button is `button` one place, and keeps the focus on it. */
function stepChip(button: HTMLElement, by: 1 | -1): void {
    const from = chipItems().findIndex((item) => item.contains(button));
    const chip = chips.value[from];
    const to = from + by;
    if (chip === undefined || to < 0 || to >= chips.value.length) return;
    // Past the last drawn chip the fold opens, so the moved chip never goes with the focus on it.
    if (to >= shownChips.value.length) expanded.value = true;
    emit('update:modelValue', moveItem(props.modelValue, from, to));
    announce(
        formatLabel(labels.value.sortableListMoved, {
            position: to + 1,
            count: chips.value.length,
        }),
    );
    // Moving the item in the document takes the focus from it. A parent that kept the old order
    // left the chip where it was.
    void nextTick(() => {
        const at = props.modelValue[to] === chip.id ? to : from;
        chipItems()[at]?.querySelector<HTMLElement>('[data-slot="chip-remove"]')?.focus();
    });
}

/** The key of the chip a pointer drags, and the picture of it that follows the pointer. */
const dragged = ref<string | null>(null);
let picture: HTMLElement | null = null;

const drag = usePointerDrag(root, {
    axis: 'both',
    containers: () => {
        const element = boxEl.value;
        if (element === null) return [];
        const items = chipItems().flatMap((item, index) => {
            const chip = shownChips.value[index];
            return chip === undefined ? [] : [{ id: chip.key, element: item }];
        });
        return [{ id: 'chips', element, items, flow: 'wrap' }];
    },
    onChange: (state, previous) => {
        if (state.phase !== 'dragging' || previous.phase === 'dragging') return;
        const at = shownChips.value.findIndex((chip) => chip.key === state.id);
        // Taken before the chip is drawn as its own dashed outline.
        const source = chipItems()[at]?.firstElementChild;
        picture = source == null ? null : dragCopyOf(source);
        dragged.value = state.id;
        if (open.value) closeMenu();
        if (folds.value) expanded.value = true;
    },
    onDrop: ({ id, to }) => {
        const from = chips.value.findIndex((chip) => chip.key === id);
        dragged.value = null;
        const chip = chips.value[from];
        if (chip === undefined || !reorderable.value) return;
        if (to.index !== from)
            emit('update:modelValue', moveItem(props.modelValue, from, to.index));
        announce(
            formatLabel(labels.value.sortableListDropped, {
                label: chip.label,
                position: to.index + 1,
                count: chips.value.length,
            }),
        );
    },
    onCancel: ({ id }) => {
        const at = chips.value.findIndex((chip) => chip.key === id);
        dragged.value = null;
        const chip = chips.value[at];
        if (chip === undefined) return;
        announce(
            formatLabel(labels.value.sortableListCancelled, {
                label: chip.label,
                position: at + 1,
                count: chips.value.length,
            }),
        );
    },
});

function onChipPointerdown(key: string, event: PointerEvent): void {
    // A press on the remove button is the button's.
    if (!reorderable.value || (event.target as Element).closest('button') !== null) return;
    drag.press(event, key);
}

/** Where the bar is drawn: before the chip at this index, at the end past the last, or nowhere. */
const barAt = computed(() => {
    const target = drag.state.value.target;
    if (dragged.value === null || target === null) return -1;
    const own = shownChips.value.findIndex((chip) => chip.key === dragged.value);
    if (target.index === own) return -1;
    return target.index > own ? target.index + 1 : target.index;
});

/** The copy, placed against the root: the chip at the press, moved with the pointer. */
const copyStyle = computed<CSSProperties | null>(() => {
    const { origin, translate } = drag.state.value;
    const element = root.value;
    if (dragged.value === null || origin === null || element === null) return null;
    // `absolute` places from the padding box, inside the root's own border.
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left - element.clientLeft + translate.x}px`,
        top: `${origin.top - box.top - element.clientTop + translate.y}px`,
        width: `${origin.width}px`,
    };
});
const copyHost = ref<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        if (host !== null && picture !== null) host.replaceChildren(picture);
    },
    { flush: 'post' },
);

// Chips drawn under a drag (the fold it opened, a value that changed) are measured again.
watch(
    () => shownChips.value.map((chip) => chip.key),
    () => {
        if (dragged.value !== null) drag.remeasure();
    },
    { flush: 'post' },
);
watch(reorderable, (can) => {
    if (!can && dragged.value !== null) drag.cancel();
});

function onInputKeydown(event: Event): void {
    const key = event as KeyboardEvent;
    const input = key.target as HTMLInputElement;
    switch (key.key) {
        case 'ArrowDown':
            if (pickerShut.value) return;
            key.preventDefault();
            if (!open.value) openMenu('first');
            else move(1);
            break;
        case 'ArrowUp':
            if (pickerShut.value) return;
            key.preventDefault();
            if (!open.value || activeIndex.value < 0) openMenu('last');
            else move(-1);
            break;
        case 'Home':
        case 'End':
            if (!open.value) return;
            key.preventDefault();
            highlight(key.key === 'Home' ? firstRow() : lastRow());
            break;
        case 'Enter':
            // An open list owns Enter, so it never submits the form around it by accident.
            if (!open.value) return;
            key.preventDefault();
            // A held Enter ticks once.
            if (key.repeat) return;
            confirmActive();
            break;
        case 'Escape':
            // Consumed only while the list is open, so a dialog around a closed field still hears it.
            // A held key's repeats are swallowed until it is up (`lib/escapeHold.ts`).
            if (!open.value) return;
            if (takeListEscape(key)) closeMenu();
            break;
        case 'Tab':
            if (open.value) closeMenu();
            break;
        case 'Backspace': {
            if (input.value !== '' || !removable.value || chips.value.length === 0) return;
            key.preventDefault();
            // A held Backspace that cleared the query does not run on into the chips.
            if (key.repeat) return;
            if (folds.value && !expanded.value) {
                // Never remove a value the user cannot see: unfold first, and say so.
                expanded.value = true;
                announce(
                    formatLabel(labels.value.multiSelectUnfolded, {
                        count: chips.value.length,
                        label: chips.value.at(-1)!.label,
                    }),
                );
                return;
            }
            removeAt(chips.value.length - 1);
            break;
        }
        case 'ArrowLeft': {
            if (input.value !== '' || input.selectionStart !== 0) return;
            const last = boxButtons().at(-1);
            if (last === undefined) return;
            key.preventDefault();
            // Focus leaves the combobox, so its list closes: Escape on a chip is not the list's.
            if (open.value) closeMenu();
            last.focus();
            break;
        }
    }
}

function onInput(): void {
    activeIndex.value = -1;
    if (!open.value && term.value !== '') openMenu();
    if (props.serverFilter && open.value) void emitSearch(term.value);
}

/** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
function onBoxKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.tagName !== 'BUTTON') return;
    if (event.key === 'Escape' && open.value) {
        // A press on a chip can leave the list open; Escape there closes it, and only it.
        if (takeListEscape(event)) closeMenu();
        return;
    }
    const up = event.key === 'ArrowUp';
    if (
        (up || event.key === 'ArrowDown') &&
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        reorderable.value &&
        target.dataset.slot === 'chip-remove'
    ) {
        event.preventDefault();
        if (!event.repeat && dragged.value === null) stepChip(target, up ? -1 : 1);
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

/** A press on the box outside its buttons puts the caret in the input and opens the list. */
function onBoxClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('button') !== null) return;
    if (props.disabled) return;
    inputEl.value?.focus();
    if (open.value && (event.target as HTMLElement).closest('[data-chevron]') !== null) {
        closeMenu();
        return;
    }
    openMenu();
}

// Keep the highlight on the same entry when new results arrive, and drop it if it is gone.
watch(drawn, (next, previous) => {
    if (activeIndex.value === previous.length) {
        activeIndex.value = showCreate.value ? next.length : -1;
        return;
    }
    const kept = previous[activeIndex.value]?.value;
    if (activeIndex.value >= 0 && activeIndex.value < previous.length) {
        activeIndex.value = next.findIndex((o) => o.value === kept);
    }
});

// A picker shut while the list is open (the limit, or the prop) closes the list.
watch(pickerShut, (shut) => {
    if (shut && open.value) closeMenu();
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
    if (open.value && event.target !== inputEl.value) event.preventDefault();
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

/** The consumer's attributes for the input, the description joined, the own listeners behind. */
function inputAttrs(): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...bound() };
    delete rest.class;
    delete rest.id;
    const described = [rest['aria-describedby'], reason.value ? reasonId : undefined]
        .filter((value) => typeof value === 'string' && value !== '')
        .join(' ');
    rest['aria-describedby'] = described === '' ? undefined : described;
    return consumerFirst(rest, {
        onKeydown: onInputKeydown,
        onInput: onInput as Listener,
    });
}

/** The list is named as the input is: by the field's label, else by the input's own name. */
const listLabelledBy = computed(() => {
    const value = attrs['aria-labelledby'];
    return typeof value === 'string' && value !== '' ? value : undefined;
});
const listAriaLabel = computed(() => {
    const value = attrs['aria-label'];
    return listLabelledBy.value === undefined && typeof value === 'string' ? value : undefined;
});

const invalid = computed(() => {
    const value = attrs['aria-invalid'];
    return value !== undefined && value !== false && value !== 'false' ? 'true' : undefined;
});
</script>

<template>
    <div
        ref="root"
        data-slot="multi-select"
        :class="cn(copyStyle !== null && MULTI_DRAGGING, MULTI_ROOT, props.class)"
        @mousedown="onRootMousedown"
        @focusout="onRootFocusout"
    >
        <!-- The box is not a control of its own: the input in it is the combobox and the buttons
             in it are the chips' own, so a press on it only hands the caret to the input. -->
        <div
            ref="boxEl"
            data-slot="multi-select-box"
            :aria-invalid="invalid"
            :class="
                cn(
                    MULTI_BOX,
                    props.readonly && MULTI_BOX_READONLY,
                    props.disabled && MULTI_BOX_DISABLED,
                )
            "
            @click="onBoxClick"
            @keydown="onBoxKeydown"
        >
            <template v-if="chips.length > 0">
                <span :id="nameId" :class="MULTI_LIST_NAME">{{ listName }}</span>
                <ul
                    ref="chipsEl"
                    data-slot="multi-select-chips"
                    :aria-labelledby="nameId"
                    :class="MULTI_CHIPS"
                >
                    <template v-for="(chip, index) in shownChips" :key="chip.key">
                        <li
                            v-if="barAt === index"
                            data-slot="multi-select-drop"
                            aria-hidden="true"
                            :class="MULTI_DROP"
                        />
                        <li
                            :class="cn(MULTI_CHIP_ITEM, reorderable && MULTI_CHIP_DRAGGABLE)"
                            @pointerdown="onChipPointerdown(chip.key, $event)"
                        >
                            <Chip
                                :label="chip.label"
                                :kind="removable ? 'removable' : 'static'"
                                tone="neutral"
                                :remove-described-by="reorderable ? moveHintId : undefined"
                                :class="
                                    cn(
                                        chip.option === undefined && MULTI_CHIP_MISSING,
                                        chip.key === dragged && MULTI_CHIP_GHOST,
                                    )
                                "
                                @remove="removeFromChip(index)"
                            >
                                <template v-if="chip.option?.avatar" #icon>
                                    <RecordAvatar
                                        :initials="chip.option.avatar.initials"
                                        :src="chip.option.avatar.src"
                                        :class="MULTI_AVATAR"
                                        aria-hidden="true"
                                    />
                                </template>
                            </Chip>
                        </li>
                    </template>
                    <li
                        v-if="barAt >= shownChips.length"
                        data-slot="multi-select-drop"
                        aria-hidden="true"
                        :class="MULTI_DROP"
                    />
                </ul>
                <Chip
                    v-if="folds"
                    kind="toggle"
                    :label="
                        expanded
                            ? labels.multiSelectShowFewer
                            : formatLabel(labels.multiSelectMore, { count: hiddenCount })
                    "
                    :aria-label="
                        expanded
                            ? labels.multiSelectShowFewer
                            : formatLabel(labels.multiSelectShowMore, { count: hiddenCount })
                    "
                    :pressed="expanded"
                    @update:pressed="expanded = $event"
                />
            </template>
            <input
                :id="props.id"
                ref="inputEl"
                v-field-value="term"
                v-bind="inputAttrs()"
                data-slot="multi-select-input"
                type="text"
                role="combobox"
                autocomplete="off"
                aria-autocomplete="list"
                :aria-expanded="open"
                :aria-controls="open ? listId : undefined"
                :aria-activedescendant="activeDescendant"
                :aria-invalid="invalid"
                :disabled="props.disabled"
                :readonly="props.readonly || limited"
                :placeholder="inputPlaceholder"
                :class="MULTI_INPUT"
            />
            <span
                v-if="!props.disabled && !props.readonly"
                data-chevron=""
                aria-hidden="true"
                :class="MULTI_CHEVRON"
            >
                <ChevronDownIcon />
            </span>
        </div>
        <span v-if="reason" :id="reasonId" data-slot="multi-select-reason" :class="MULTI_REASON">{{
            reason
        }}</span>
        <span role="status" aria-live="polite" :class="MULTI_LIVE">{{ announcement }}</span>
        <span v-if="reorderable" :id="moveHintId" data-slot="multi-select-move-hint" hidden>{{
            labels.multiSelectMoveHint
        }}</span>
        <!-- Last of the field's own, so that it paints over the box it is dragged across. -->
        <span
            v-if="copyStyle !== null"
            ref="copyHost"
            data-slot="multi-select-copy"
            aria-hidden="true"
            inert
            :class="MULTI_COPY"
            :style="copyStyle"
        />

        <div
            v-if="open"
            ref="panelEl"
            data-slot="multi-select-panel"
            :style="panelStyle"
            :class="OPTION_PANEL"
        >
            <!-- The list never takes focus: mousedown is held so a click cannot move it out of
                 the input, and tabindex -1 keeps a scrolling list from being a tab stop. -->
            <ul
                :id="listId"
                role="listbox"
                aria-multiselectable="true"
                tabindex="-1"
                :aria-labelledby="listLabelledBy"
                :aria-label="listAriaLabel"
                :class="OPTION_LIST"
                @mousedown.prevent
            >
                <li v-if="props.loading" :class="OPTION_LOADING">{{ labels.loadingResults }}</li>
                <template v-else>
                    <!-- One row, drawn from two places: inside a group and in the unheaded run. -->
                    <DefineRow v-slot="{ option, index }">
                        <li
                            :id="rowId(index)"
                            data-slot="multi-select-option"
                            :data-active="index === activeIndex ? '' : undefined"
                            role="option"
                            :aria-selected="isTicked(option)"
                            :aria-disabled="option.disabled ? true : undefined"
                            :aria-label="hasParts(option) ? option.label : undefined"
                            :aria-describedby="describedBy(option, index)"
                            :class="
                                cn(
                                    OPTION_ROW,
                                    MULTI_ROW,
                                    hasParts(option) && OPTION_ROW_PARTS,
                                    option.disabled && MULTI_ROW_DISABLED,
                                    index === activeIndex && OPTION_ROW_ACTIVE,
                                )
                            "
                            @click="toggle(option)"
                            @mousemove="!option.disabled && (activeIndex = index)"
                        >
                            <span
                                data-slot="multi-select-box-tick"
                                aria-hidden="true"
                                :class="
                                    cn(
                                        MULTI_TICK_BOX,
                                        isTicked(option) && MULTI_TICK_BOX_ON,
                                        option.disabled && MULTI_ROW_FADED,
                                    )
                                "
                                ><CheckIcon
                                    v-if="isTicked(option)"
                                    :class="MULTI_TICK"
                                    stroke-width="3"
                            /></span>
                            <span :class="OPTION_LABEL"
                                ><span :class="option.disabled ? MULTI_ROW_FADED : undefined">{{
                                    option.label
                                }}</span
                                ><span
                                    v-if="option.description"
                                    :id="`${rowId(index)}-description`"
                                    :class="MULTI_OPTION_DESCRIPTION"
                                    >{{ option.description }}</span
                                ></span
                            >
                            <span
                                v-if="option.hint"
                                :id="`${rowId(index)}-hint`"
                                :class="MULTI_OPTION_HINT"
                                >{{ option.hint }}</span
                            >
                        </li>
                    </DefineRow>
                    <template v-for="section in sections" :key="section.key">
                        <li
                            v-if="section.heading !== undefined"
                            role="group"
                            :aria-labelledby="section.headingId"
                        >
                            <div :id="section.headingId" :class="OPTION_GROUP">
                                {{ section.heading }}
                            </div>
                            <ul role="none">
                                <ReuseRow
                                    v-for="row in section.rows"
                                    :key="row.option.value"
                                    :option="row.option"
                                    :index="row.index"
                                />
                            </ul>
                        </li>
                        <template v-else>
                            <ReuseRow
                                v-for="row in section.rows"
                                :key="row.option.value"
                                :option="row.option"
                                :index="row.index"
                            />
                        </template>
                    </template>
                    <li v-if="filtered.length === 0 && !showCreate" :class="OPTION_EMPTY">
                        {{ emptyMessage }}
                    </li>
                    <li
                        v-if="showCreate"
                        :id="rowId(createIndex)"
                        :data-active="createIndex === activeIndex ? '' : undefined"
                        role="option"
                        aria-selected="false"
                        :class="
                            cn(OPTION_CREATE, createIndex === activeIndex && OPTION_CREATE_ACTIVE)
                        "
                        @click="create"
                        @mousemove="activeIndex = createIndex"
                    >
                        <span aria-hidden="true" class="font-bold">＋</span>
                        <span>{{ createText }}</span>
                    </li>
                </template>
            </ul>
        </div>
    </div>
</template>
