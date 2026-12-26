<script setup lang="ts" generic="T extends string | number = number">
import { COMBOBOX_LABELS, foldSearch, formatLabel } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { onClickOutside, useDebounceFn } from '@vueuse/core';
import { computed, nextTick, ref, useAttrs, useId, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { ChevronDownIcon, XIcon } from '../icon';
import { OPTION_CREATE, OPTION_CREATE_ACTIVE } from '../search-select/optionRowClasses';
import type { FieldPassThrough } from '../../lib/passThrough';
import type { ComboboxProps } from './props';

/**
 * A text field that searches a list and picks one entry from it. The list is the caller's:
 * typing emits a debounced `search`, and `options` is whatever the caller answers with.
 *
 * It builds its own listbox rather than leaning on a headless library, so the keyboard is
 * written out here: ArrowDown opens and moves down, ArrowUp moves up, Home and End jump,
 * Enter chooses the highlighted option, Escape closes, and leaving the field closes. The
 * field is always an `<input role="combobox">`, also while a value is chosen, so a keyboard
 * can reach it and change the value without clearing it first.
 *
 * The ids are numbers or strings, and the type follows what `options` holds: a caller who passes
 * numbers gets numbers back. Ids compare with `===`, so `1` and `'1'` are two values.
 *
 * With `creatable`, a typed term that names no option is offered as a last row, the search
 * select's quick-create row: choosing it reports `create` with the trimmed term and closes the
 * list. The component only reports: it adds nothing to `options` and does not change the value.
 *
 * `clearable` (`true` by default) draws a clear button while a value is chosen. With `false` the
 * field has none and reports no `null`, and draws the search select's chevron at its end in its
 * place, hidden from assistive technology; a press on it opens the list.
 *
 * `id` and `aria-describedby` land on the input — which is what a `FormField` hands its
 * control — and `class` on the outer box.
 */
defineOptions({ inheritAttrs: false });

interface Option {
    id: T;
    label: string;
}

const props = withDefaults(
    defineProps<
        ComboboxProps<T> &
            /* @vue-ignore */ Omit<
                FieldPassThrough,
                'placeholder' | 'disabled' | 'type' | 'role' | 'autocomplete'
            >
    >(),
    {
        placeholder: undefined,
        emptyText: undefined,
        loading: false,
        disabled: false,
        creatable: false,
        clearable: true,
    },
);
const emit = defineEmits<{
    /** The chosen option's id, or `null` when the field is cleared. */
    (e: 'update:modelValue', id: T | null): void;
    /**
     * The text typed, debounced by a quarter of a second. A pick, a create or a clear drops the
     * one still waiting, which is for text the field no longer shows. A search reported before
     * that stays the last one sent, so a caller that filters its options by the term resets
     * them on `update:modelValue` and `create`.
     */
    (e: 'search', term: string): void;
    /** The term typed in the quick-create row's offer, trimmed, when that row is chosen. */
    (e: 'create', term: string): void;
}>();

defineSlots<{
    /** The glyph on the clear button. Defaults to the package's own cross. */
    'clear-icon'?: () => unknown;
    /** The glyph on the chevron drawn with `clearable` off. Defaults to the package's own. */
    'chevron-icon'?: () => unknown;
}>();

const labels = useFamilyLabels(COMBOBOX_LABELS);
const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const inputAttrs = computed(() =>
    Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')),
);
/**
 * `aria-invalid` is the one attribute that goes to two places. It has to be on the `<input>`,
 * because that is the control assistive technology reads the state from — `inputAttrs` above
 * already takes it there — and it has to be on the bordered wrapper, because that is the
 * element the invalid edge is drawn on. Routing it only to the input, which is what this
 * component did, left a field inside a `FormField` printing a red message with no red edge.
 */
const ariaInvalid = computed(() => attrs['aria-invalid'] as HTMLAttributes['aria-invalid']);

const listId = useId();
const root = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const open = ref(false);
const term = ref('');
const activeIndex = ref(-1);

const selectedLabel = computed(
    () => props.options.find((o) => o.id === props.modelValue)?.label ?? '',
);
// While the list is open the field is for typing; closed, it shows what was chosen.
const shownValue = computed(() =>
    open.value && !props.disabled ? term.value : selectedLabel.value,
);
const shownPlaceholder = computed(() =>
    open.value && selectedLabel.value !== ''
        ? selectedLabel.value
        : (props.placeholder ?? labels.value.search),
);
const showsList = computed(() => open.value && !props.disabled);

/**
 * The quick-create row: offered for a non-empty trimmed term that names no option, compared as
 * `SearchSelect` compares it (trimmed, folded as the search folds: `foldSearch`), and never
 * while the list is loading, which draws no rows at all.
 */
const showCreate = computed(() => {
    const value = term.value.trim();
    if (!props.creatable || props.loading || value === '') {
        return false;
    }
    const needle = foldSearch(value);
    return !props.options.some((o) => foldSearch(o.label) === needle);
});
// The create row sits one past the last option, so the keyboard can land on either.
const rowCount = computed(() => props.options.length + (showCreate.value ? 1 : 0));
const createIndex = computed(() => (showCreate.value ? props.options.length : -1));
const createText = computed(() =>
    formatLabel(labels.value.createOption, { term: term.value.trim() }),
);

/**
 * The row's DOM id is built from its place in the list, not from its id: a string id may hold
 * whitespace, which an IDREF such as `aria-activedescendant` cannot.
 */
function optionId(index: number): string {
    return `${listId}-option-${index}`;
}
const activeDescendant = computed(() => {
    const option = props.options[activeIndex.value];
    const onRow = option !== undefined || activeIndex.value === createIndex.value;
    return showsList.value && activeIndex.value >= 0 && onRow
        ? optionId(activeIndex.value)
        : undefined;
});

const emitSearch = useDebounceFn((value: string) => emit('search', value), 250);
function onInput(event: Event): void {
    const typed = (event.target as HTMLInputElement).value;
    // Closed over a chosen value, the field is showing that value's label, and typing extends
    // it. What the user means is a new search, so the label is taken back off. Doing it here,
    // rather than on the key, also covers paste, composition and virtual keyboards.
    const label = selectedLabel.value;
    term.value =
        !open.value && label !== '' && typed.startsWith(label) ? typed.slice(label.length) : typed;
    open.value = true;
    activeIndex.value = -1;
    void emitSearch(term.value);
}
function show(): void {
    if (props.disabled) {
        return;
    }
    open.value = true;
}
function close(): void {
    open.value = false;
    activeIndex.value = -1;
}
// A pick, a create and a clear set the field's text, so the search still waiting is for a term
// that is gone: sent after them, it would narrow the caller's list to text nobody sees. Escape
// and a focus move close the list but keep the term, and its search is still reported.
function pick(option: Option): void {
    emitSearch.cancel();
    emit('update:modelValue', option.id);
    close();
    term.value = '';
}
function create(): void {
    emitSearch.cancel();
    emit('create', term.value.trim());
    close();
    term.value = '';
}
function clear(): void {
    emitSearch.cancel();
    emit('update:modelValue', null);
    term.value = '';
    // The button disappears with the value; keep the keyboard where it was.
    input.value?.focus();
}

/**
 * A press on the chevron opens the list and keeps the focus in the input, also where the input
 * already holds it with the list shut (after Escape), which a focus alone would not reopen. A
 * press while the list is open shuts it.
 */
function onChevronMousedown(event: MouseEvent): void {
    event.preventDefault();
    if (props.disabled) {
        return;
    }
    // A second press shuts the list again, as the search select's trigger does.
    if (open.value) {
        close();
        return;
    }
    input.value?.focus();
    show();
}

function move(to: number): void {
    const last = rowCount.value - 1;
    if (last < 0) {
        return;
    }
    activeIndex.value = Math.min(Math.max(to, 0), last);
    void nextTick(() => {
        const onRow =
            props.options[activeIndex.value] !== undefined ||
            activeIndex.value === createIndex.value;
        const el = onRow ? document.getElementById(optionId(activeIndex.value)) : null;
        el?.scrollIntoView?.({ block: 'nearest' });
    });
}

function onKeydown(event: KeyboardEvent): void {
    if (props.disabled) {
        return;
    }
    switch (event.key) {
        case 'ArrowDown':
            event.preventDefault();
            if (!open.value) {
                show();
                const chosen = props.options.findIndex((o) => o.id === props.modelValue);
                move(chosen >= 0 ? chosen : 0);
            } else {
                move(activeIndex.value + 1);
            }
            break;
        case 'ArrowUp':
            event.preventDefault();
            if (!open.value) {
                show();
                move(rowCount.value - 1);
            } else {
                move(activeIndex.value < 0 ? rowCount.value - 1 : activeIndex.value - 1);
            }
            break;
        case 'Home':
            if (open.value) {
                event.preventDefault();
                move(0);
            }
            break;
        case 'End':
            if (open.value) {
                event.preventDefault();
                move(rowCount.value - 1);
            }
            break;
        case 'Enter':
            if (open.value) {
                // An open list owns Enter, so it never submits the form around it by accident.
                //
                // And Enter acts on the **active** option and on nothing else, so on a list
                // narrowed to one entry it does nothing until ArrowDown highlights it. That is
                // the ARIA combobox pattern rather than an oversight: a list with no highlight
                // has no selection to confirm, and autoselecting the sole match would commit a
                // value the user has not looked at. `SearchSelect` agrees, and a user moves
                // between the two. The cost is one ArrowDown.
                event.preventDefault();
                if (activeIndex.value >= 0 && activeIndex.value === createIndex.value) {
                    create();
                    break;
                }
                const option = props.options[activeIndex.value];
                if (option !== undefined) {
                    pick(option);
                }
            }
            break;
        case 'Escape':
            if (open.value) {
                event.preventDefault();
                close();
            }
            break;
    }
}

// Tab (or any focus move) out of the control closes the list. A move to the clear button stays
// inside. The list itself never takes focus: `@mousedown.prevent` keeps a click from moving it,
// and `tabindex="-1"` keeps Tab out of it — a scrolling list is otherwise a tab stop in Chrome.
function onFocusout(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && root.value?.contains(next)) {
        return;
    }
    close();
}

onClickOutside(root, close);
// New results arrive while the user may already be arrowing through the old ones: keep the
// highlight on the same entry if it is still there, and drop it if it is not.
watch(
    () => props.options,
    (next, previous) => {
        // A highlight on the create row stays on it, which has moved to one past the new last
        // option; left alone it would land on whichever option took its index, and Enter would
        // choose that instead of creating. `SearchSelect` does the same.
        if (activeIndex.value >= 0 && activeIndex.value === previous.length) {
            activeIndex.value = showCreate.value ? next.length : -1;
            return;
        }
        const keptId = previous[activeIndex.value]?.id;
        activeIndex.value = keptId === undefined ? -1 : next.findIndex((o) => o.id === keptId);
    },
);
</script>

<template>
    <div ref="root" v-bind="rootAttrs" data-slot="combobox" class="relative" @focusout="onFocusout">
        <div
            data-slot="combobox-field"
            :aria-invalid="ariaInvalid"
            class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"
            :class="{ 'cursor-not-allowed opacity-50': props.disabled }"
        >
            <span
                v-if="props.label"
                aria-hidden="true"
                class="text-[10px] font-bold text-muted-foreground uppercase"
                >{{ props.label }}</span
            >
            <!-- `aria-controls` is gated on the open state because the `<ul>` it names is
                 `v-if`-gated: pointed at an absent id it is a dangling IDREF, which is
                 invalid ARIA. -->
            <input
                ref="input"
                v-bind="inputAttrs"
                data-testid="combobox-input"
                type="text"
                role="combobox"
                autocomplete="off"
                aria-autocomplete="list"
                :aria-expanded="showsList"
                :aria-controls="showsList ? listId : undefined"
                :aria-activedescendant="activeDescendant"
                :aria-label="(inputAttrs['aria-label'] as string | undefined) ?? props.label"
                :value="shownValue"
                :placeholder="shownPlaceholder"
                :disabled="props.disabled"
                :class="
                    cn(
                        'min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
                        !open && selectedLabel !== '' && 'truncate',
                    )
                "
                @focus="show"
                @click="show"
                @input="onInput"
                @keydown="onKeydown"
            />
            <button
                v-if="props.clearable && props.modelValue !== null && !props.disabled"
                data-slot="combobox-clear"
                type="button"
                :aria-label="labels.clearSelection"
                class="text-muted-foreground hover:text-foreground"
                @click="clear"
            >
                <slot name="clear-icon">
                    <XIcon />
                </slot>
            </button>
            <!-- The search select's chevron, drawn where the field can never be cleared. -->
            <span
                v-if="!props.clearable"
                data-slot="combobox-chevron"
                aria-hidden="true"
                class="shrink-0 text-muted-foreground"
                @mousedown="onChevronMousedown"
            >
                <slot name="chevron-icon">
                    <ChevronDownIcon />
                </slot>
            </span>
        </div>
        <ul
            v-if="showsList"
            :id="listId"
            role="listbox"
            tabindex="-1"
            class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"
            @mousedown.prevent
        >
            <li v-if="props.loading" class="px-2 py-1.5 text-xs text-muted-foreground">
                {{ labels.loadingResults }}
            </li>
            <li
                v-else-if="props.options.length === 0 && !showCreate"
                class="px-2 py-1.5 text-xs text-muted-foreground"
            >
                {{ props.emptyText ?? labels.noMatches }}
            </li>
            <template v-else>
                <li
                    v-for="(option, index) in props.options"
                    :id="optionId(index)"
                    :key="option.id"
                    data-slot="combobox-option"
                    role="option"
                    :aria-selected="option.id === props.modelValue"
                    :data-active="index === activeIndex ? '' : undefined"
                    :data-testid="`combobox-option-${option.id}`"
                    :class="
                        cn(
                            'cursor-pointer rounded px-2 py-1.5 text-sm',
                            option.id === props.modelValue && 'bg-muted font-semibold',
                            // The wash alone is 1.1-1.3:1 against the list, too faint to be the only sign of
                            // where the keyboard is, so the highlighted entry also takes the focus colour.
                            index === activeIndex &&
                                'bg-accent text-accent-foreground ring-2 ring-inset ring-ring',
                        )
                    "
                    @mousemove="activeIndex = index"
                    @click="pick(option)"
                >
                    {{ option.label }}
                </li>
                <li
                    v-if="showCreate"
                    :id="optionId(createIndex)"
                    data-slot="combobox-create"
                    data-testid="combobox-create"
                    role="option"
                    aria-selected="false"
                    :data-active="createIndex === activeIndex ? '' : undefined"
                    :class="
                        cn(
                            // The search select's row: its figures and its recipe deviation are
                            // in `search-select/optionRowClasses.ts`.
                            OPTION_CREATE,
                            createIndex === activeIndex && OPTION_CREATE_ACTIVE,
                        )
                    "
                    @mousemove="activeIndex = createIndex"
                    @click="create"
                >
                    <!-- Text, not an icon, so it has no slot; hidden so it is not read as part of the name. -->
                    <span aria-hidden="true" class="font-bold">＋</span>
                    <span>{{ createText }}</span>
                </li>
            </template>
        </ul>
    </div>
</template>
