<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { onClickOutside, useDebounceFn } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import type { CSSProperties, HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { ChevronDownIcon, SearchIcon, XIcon } from '../icon';
import type { SearchSelectOption } from './types';

/**
 * A button that opens a searchable list and picks one entry from it. Matching is local unless
 * `serverFilter` is set, in which case typing emits a debounced `search` and `options` is
 * whatever the caller answers with.
 *
 * The control is two focusable things side by side, never one inside the other: the trigger
 * (`role="combobox"`, which carries `id` and `aria-describedby`, so a `FormField` names it) and,
 * while a value is chosen, a real clear button. Opening moves focus into the search field.
 * From there: ArrowDown and ArrowUp move and stop at the ends (ArrowUp with nothing
 * highlighted enters at the last row), Home and End jump, Enter chooses the
 * highlighted entry, Escape closes, and Tab closes and carries on from the trigger. Whatever
 * closes it from the keyboard or from a click inside it puts focus back on the trigger, so the
 * keyboard is never left on a field that has just been removed.
 *
 * `class` lands on the outer box, which is what the panel is measured against.
 */
const props = withDefaults(
    defineProps<{
        /** The chosen option's value, or `null` for none. */
        modelValue: string | number | null;
        /** The options to choose from, each a `value` and a `label`, optionally disabled. */
        options: SearchSelectOption[];
        /** The trigger's id, so a `<label for>` can name it. */
        id?: string;
        /** The trigger's text while nothing is chosen; `Select…` when not given. */
        placeholder?: string;
        /** Overrides the label contract's `search` for this control's search field. */
        searchPlaceholder?: string;
        /** Overrides the label contract's `noMatches` for this control's empty list. */
        emptyText?: string;
        /** Greys the trigger out; the list does not open. */
        disabled?: boolean;
        /** Draws a clear button beside the trigger while a value is chosen; on by default. */
        clearable?: boolean;
        /** Shows a loading line in place of the list while the caller fetches options. */
        loading?: boolean;
        /** Offers a quick-create row for a typed term that matches no option exactly. */
        creatable?: boolean;
        // When true the component stops filtering locally and defers to the parent,
        // which reacts to `search` and feeds back a pre-filtered `options` list.
        serverFilter?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    {
        placeholder: 'Select…',
        searchPlaceholder: undefined,
        emptyText: undefined,
        disabled: false,
        clearable: true,
        loading: false,
        creatable: false,
        serverFilter: false,
    },
);

const emit = defineEmits<{
    /** The chosen option's value, or `null` when the select is cleared. */
    (e: 'update:modelValue', value: string | number | null): void;
    /** The term typed in the quick-create row's offer, trimmed, when that row is chosen. */
    (e: 'create', term: string): void;
    /**
     * The text typed, debounced by a quarter of a second. Only emitted when `serverFilter` is set.
     */
    (e: 'search', term: string): void;
}>();

defineSlots<{
    /** The arrow at the trigger's end. Defaults to the package's own chevron. */
    'chevron-icon'?: () => unknown;
    /** The glyph beside the search field. Defaults to the package's own magnifier. */
    'search-icon'?: () => unknown;
    /** The glyph on the clear button. Defaults to the package's own cross. */
    'clear-icon'?: () => unknown;
}>();

defineOptions({ inheritAttrs: false });

const labels = useUiLabels();

const listId = useId();
const root = ref<HTMLElement | null>(null);
const triggerEl = ref<HTMLButtonElement | null>(null);
const searchEl = ref<HTMLInputElement | null>(null);
const open = ref(false);
const term = ref('');
const activeIndex = ref(-1);

/**
 * The strings around the list come from the shared label contract, which is this package's
 * only i18n mechanism; `searchPlaceholder` and `emptyText` beat it for one call site. The
 * create row's wording is a template rather than a prefix the component glues the query
 * onto: the quotation marks and the word order differ by language, and only the catalogue
 * knows them — the German wording puts the query first.
 */
const searchText = computed(() => props.searchPlaceholder ?? labels.value.search);
const emptyMessage = computed(() => props.emptyText ?? labels.value.noMatches);
const createText = computed(() =>
    formatLabel(labels.value.createOption, { term: term.value.trim() }),
);

const selectedLabel = computed(
    () => props.options.find((o) => o.value === props.modelValue)?.label ?? '',
);

const filtered = computed(() => {
    if (props.serverFilter || term.value.trim() === '') {
        return props.options;
    }
    const needle = term.value.trim().toLowerCase();
    return props.options.filter((o) => o.label.toLowerCase().includes(needle));
});

const showCreate = computed(() => {
    const value = term.value.trim();
    if (!props.creatable || value === '') {
        return false;
    }
    const needle = value.toLowerCase();
    return !props.options.some((o) => o.label.toLowerCase() === needle);
});

// Row count spans the options plus the optional quick-create row, so keyboard
// navigation can land on either.
// While loading, no row is rendered at all, so none can be counted or pointed at.
const rowCount = computed(() =>
    props.loading ? 0 : filtered.value.length + (showCreate.value ? 1 : 0),
);
const createIndex = computed(() => (showCreate.value ? filtered.value.length : -1));

function rowId(index: number): string {
    return `${listId}-row-${index}`;
}
const activeDescendant = computed(() =>
    open.value && activeIndex.value >= 0 && activeIndex.value < rowCount.value
        ? rowId(activeIndex.value)
        : undefined,
);

const emitSearch = useDebounceFn((value: string) => emit('search', value), 250);

/**
 * The panel is `fixed` and positioned against the viewport rather than sitting beside the
 * trigger, so no scrolling ancestor can clip it: inside a dialog, an absolutely positioned
 * panel is cut off at the dialog body's edge. It stays in the root's subtree, though, so a
 * `transform` above it (a dialog centred with a translate) makes that ancestor the containing
 * block instead of the viewport; `position` measures where the panel landed and corrects for it.
 */
const panelEl = ref<HTMLElement | null>(null);
const placed = ref({ left: 0, top: 0, width: 0 });

const panelStyle = computed<CSSProperties>(() => ({
    left: `${placed.value.left}px`,
    top: `${placed.value.top}px`,
    width: `${placed.value.width}px`,
}));

/** The gap between the trigger and the panel. */
const GAP = 4;

function position(): void {
    const box = root.value;
    if (box === null) {
        return;
    }

    const rect = box.getBoundingClientRect();
    const panel = panelEl.value;
    const height = panel?.offsetHeight ?? 0;

    const below = window.innerHeight - rect.bottom;
    const flipUp = height > 0 && below < height + GAP && rect.top > below;

    const wantLeft = rect.left;
    const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;

    // Measure where the panel actually landed and shift by the difference. Guarded on a real
    // measurement: jsdom reports every box as zero, and an unguarded correction would read that
    // as a huge offset and walk the panel further away on each call.
    let shiftX = 0;
    let shiftY = 0;
    const landed = panel?.getBoundingClientRect();
    if (landed !== undefined && landed.width > 0) {
        shiftX = placed.value.left - landed.left;
        shiftY = placed.value.top - landed.top;
    }

    placed.value = {
        left: wantLeft + shiftX,
        top: wantTop + shiftY,
        width: rect.width,
    };
}

// Capture, so a scroll inside a dialog body moves the panel too, not just a scroll of the page.
const TRACK = { capture: true, passive: true } as const;

function track(): void {
    window.addEventListener('scroll', position, TRACK);
    window.addEventListener('resize', position);
}

function untrack(): void {
    window.removeEventListener('scroll', position, TRACK);
    window.removeEventListener('resize', position);
}

function openMenu(): void {
    if (props.disabled) {
        return;
    }
    open.value = true;
    term.value = '';
    // Open over a value and the highlight starts on it, so the keyboard and the screen reader
    // begin where the choice is.
    activeIndex.value = props.options.findIndex((o) => o.value === props.modelValue);
    position();
    track();
    void nextTick(() => {
        // Again after the panel exists: opening can shift the trigger itself,
        // for instance when a dialog stops scrolling.
        position();
        searchEl.value?.focus();
        scrollActiveIntoView();
    });
}

/** Closes the list. `restoreFocus` is for closes the keyboard or a click inside the list made. */
function closeMenu(restoreFocus = false): void {
    open.value = false;
    term.value = '';
    activeIndex.value = -1;
    untrack();
    if (restoreFocus) {
        triggerEl.value?.focus();
    }
}

onBeforeUnmount(untrack);

function toggle(): void {
    if (open.value) {
        closeMenu(true);
    } else {
        openMenu();
    }
}

function onInput(event: Event): void {
    term.value = (event.target as HTMLInputElement).value;
    activeIndex.value = -1;
    if (props.serverFilter) {
        void emitSearch(term.value);
    }
}

function pick(option: SearchSelectOption): void {
    if (option.disabled) {
        return;
    }
    emit('update:modelValue', option.value);
    closeMenu(true);
}

function create(): void {
    emit('create', term.value.trim());
    closeMenu(true);
}

function clear(): void {
    emit('update:modelValue', null);
    // The button disappears with the value; keep the keyboard where it was.
    triggerEl.value?.focus();
}

function isSkipped(index: number): boolean {
    return index !== createIndex.value && filtered.value[index]?.disabled === true;
}

function scrollActiveIntoView(): void {
    if (activeIndex.value < 0) {
        return;
    }
    document.getElementById(rowId(activeIndex.value))?.scrollIntoView?.({ block: 'nearest' });
}

/**
 * The first row at or past `from` in the direction of `delta` that is not disabled, or -1
 * when the list ends first. `delta` is always one step, so the bounds check terminates it.
 */
function nextIndex(from: number, delta: 1 | -1): number {
    const count = rowCount.value;
    let next = from;
    for (;;) {
        next += delta;
        if (next < 0 || next > count - 1) {
            return -1;
        }
        if (!isSkipped(next)) {
            return next;
        }
    }
}

function highlight(index: number): void {
    if (index < 0) {
        return;
    }
    activeIndex.value = index;
    void nextTick(scrollActiveIntoView);
}

/**
 * Moves the highlight by `delta`, passing over disabled options and **stopping** at either
 * end rather than wrapping. The clamp is deliberate: CLAUDE.md's control-state recipe says a
 * listbox-shaped control clamps, `Combobox` clamps, and a user moves between the two
 * interchangeably.
 */
function move(delta: 1 | -1): void {
    highlight(nextIndex(activeIndex.value, delta));
}

function jump(to: 'first' | 'last'): void {
    // Start one step outside the end, so the first stop is the end itself.
    highlight(to === 'first' ? nextIndex(-1, 1) : nextIndex(rowCount.value, -1));
}

/**
 * Enter acts on the **active** row and on nothing else, so on a list narrowed to one entry it
 * does nothing until ArrowDown highlights it. That is the ARIA combobox pattern rather than an
 * oversight: a list with no highlight has no selection to confirm, and autoselecting the sole
 * match would commit a value the user has not looked at. `Combobox` agrees, and a user moves
 * between the two. The cost is one ArrowDown.
 */
function confirmActive(): void {
    if (activeIndex.value < 0 || activeIndex.value >= rowCount.value) {
        return;
    }
    if (activeIndex.value === createIndex.value) {
        create();
        return;
    }
    const option = filtered.value[activeIndex.value];
    if (option) {
        pick(option);
    }
}

function onSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
        case 'ArrowDown':
            event.preventDefault();
            move(1);
            break;
        case 'ArrowUp':
            event.preventDefault();
            // Entering the list from no highlight at all is not an end, so this one case
            // reaches across: ArrowUp opens at the last row, the way `Combobox` does.
            if (activeIndex.value < 0) {
                jump('last');
            } else {
                move(-1);
            }
            break;
        case 'Home':
            event.preventDefault();
            jump('first');
            break;
        case 'End':
            event.preventDefault();
            jump('last');
            break;
        case 'Enter':
            // An open list owns Enter, so it never submits the form around it by accident.
            event.preventDefault();
            confirmActive();
            break;
        case 'Escape':
            // The innermost dismissable consumes the key: inside a dialog, one Escape closes
            // this list and leaves the dialog (and what was typed in it) alone. This handler
            // only runs while the list is open, so an Escape on a closed control still
            // reaches whatever is outside.
            event.preventDefault();
            event.stopPropagation();
            closeMenu(true);
            break;
        case 'Tab':
            // Focus goes back to the trigger first and the browser's own Tab then moves on from
            // there (Shift+Tab backwards), instead of from a field that is about to be removed.
            closeMenu(true);
            break;
    }
}

function onTriggerKeydown(event: KeyboardEvent): void {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !open.value) {
        event.preventDefault();
        openMenu();
    }
}

// Keep the highlight on the same entry when new results arrive, and drop it if it is gone.
watch(filtered, (next, previous) => {
    // The create row sits one past the last option, so its index moves with the list. Left
    // alone, a highlight on it became a highlight on whichever option took that index — under
    // `serverFilter` with `creatable`, a late result list could leave the keyboard on a real
    // option the user never highlighted, and Enter would choose it instead of creating.
    if (activeIndex.value === previous.length) {
        activeIndex.value = showCreate.value ? next.length : -1;
        return;
    }
    const kept = previous[activeIndex.value]?.value;
    if (activeIndex.value >= 0 && activeIndex.value < previous.length) {
        activeIndex.value = next.findIndex((o) => o.value === kept);
    }
});

watch(
    () => props.modelValue,
    () => {
        // A programmatic reset (e.g. form clear) should not leave a stale term.
        if (!open.value) {
            term.value = '';
        }
    },
);

onClickOutside(root, () => closeMenu());
</script>

<template>
    <div ref="root" data-slot="search-select" :class="cn('relative w-full', props.class)">
        <!-- The trigger is a DIRECT child of the slot element, and has to stay one: the
             compact and dense height rules in `packages/tokens/src/density.css` select
             `[data-slot='search-select'] > button`, which is the shape five other slots
             already satisfy. A wrapper around it breaks all four rules with no error and no
             failing test. The root carries `relative`, so the absolutely positioned clear
             button has its containing block here.

             `aria-controls` is gated on the open state because the `<ul>` it names is
             `v-if`-gated: pointed at an absent id it is a dangling IDREF, which is invalid
             ARIA. The search field's own `aria-controls` needs no gate — that field only
             exists while the list does. -->
        <button
            :id="props.id"
            ref="triggerEl"
            type="button"
            data-testid="search-select-trigger"
            role="combobox"
            aria-haspopup="listbox"
            :aria-expanded="open"
            :aria-controls="open ? listId : undefined"
            :disabled="props.disabled"
            v-bind="$attrs"
            class="flex h-8 w-full items-center gap-1.5 rounded-lg border border-muted-foreground bg-transparent px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:aria-invalid:ring-destructive/40"
            @click="toggle"
            @keydown="onTriggerKeydown"
        >
            <span
                :class="
                    cn(
                        'min-w-0 flex-1 truncate text-left',
                        !selectedLabel && 'text-muted-foreground',
                        props.clearable && props.modelValue !== null && 'pr-6',
                    )
                "
            >
                {{ selectedLabel || props.placeholder }}
            </span>
            <span class="shrink-0 text-muted-foreground">
                <slot name="chevron-icon">
                    <ChevronDownIcon />
                </slot>
            </span>
        </button>
        <button
            v-if="props.clearable && props.modelValue !== null && !props.disabled"
            type="button"
            :aria-label="labels.clearSelection"
            class="absolute top-1/2 right-8 -translate-y-1/2 rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            @click="clear"
        >
            <slot name="clear-icon">
                <XIcon />
            </slot>
        </button>

        <div
            v-if="open"
            ref="panelEl"
            data-testid="search-select-panel"
            :style="panelStyle"
            class="fixed z-50 overflow-hidden rounded-md border border-border bg-popover shadow-lg"
        >
            <div class="flex items-center gap-2 border-b border-border px-2.5 py-2">
                <span class="shrink-0 text-muted-foreground">
                    <slot name="search-icon">
                        <SearchIcon />
                    </slot>
                </span>
                <input
                    ref="searchEl"
                    data-testid="search-select-search"
                    type="text"
                    autocomplete="off"
                    aria-autocomplete="list"
                    :aria-label="searchText"
                    :aria-controls="listId"
                    :aria-activedescendant="activeDescendant"
                    :value="term"
                    :placeholder="searchText"
                    class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    @input="onInput"
                    @keydown="onSearchKeydown"
                />
            </div>
            <!-- The list never takes focus: mousedown is held so a click cannot move it, and
                 tabindex -1 keeps a scrolling list from being a tab stop in Chrome. -->
            <ul
                :id="listId"
                role="listbox"
                tabindex="-1"
                class="max-h-56 overflow-auto p-1"
                @mousedown.prevent
            >
                <li v-if="props.loading" class="px-2 py-1.5 text-xs text-muted-foreground">
                    {{ labels.loadingResults }}
                </li>
                <template v-else>
                    <li
                        v-for="(option, index) in filtered"
                        :id="rowId(index)"
                        :key="option.value"
                        :data-testid="`search-select-option-${option.value}`"
                        :data-active="index === activeIndex ? '' : undefined"
                        role="option"
                        :aria-selected="option.value === props.modelValue"
                        :aria-disabled="option.disabled ? true : undefined"
                        :class="
                            cn(
                                'cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted',
                                option.value === props.modelValue && 'bg-muted font-semibold',
                                option.disabled && 'cursor-not-allowed opacity-50',
                                // The wash alone is 1.1-1.3:1 against the list, too faint to be the
                                // only sign of where the keyboard is, so the highlighted entry also
                                // takes the focus colour.
                                index === activeIndex &&
                                    'bg-accent text-accent-foreground ring-2 ring-ring ring-inset',
                            )
                        "
                        @click="pick(option)"
                        @mousemove="!option.disabled && (activeIndex = index)"
                    >
                        {{ option.label }}
                    </li>
                    <li
                        v-if="filtered.length === 0 && !showCreate"
                        class="px-2 py-1.5 text-xs text-muted-foreground"
                    >
                        {{ emptyMessage }}
                    </li>
                    <li
                        v-if="showCreate"
                        :id="rowId(createIndex)"
                        data-testid="search-select-create"
                        :data-active="createIndex === activeIndex ? '' : undefined"
                        role="option"
                        aria-selected="false"
                        :class="
                            cn(
                                // `--primary-on-wash` is the role that means ink on a wash,
                                // which is what this row draws: measured over a 5% wash of
                                // `--primary` on `--popover` it is 5.40-10.94 in the six
                                // theme/mode pairs, and 5.03-9.80 on the 10% wash the
                                // highlight uses. The panel's own instrument cannot see this
                                // row — it is `v-if`-gated, so it is outside the walk — which
                                // is why the figures are here.
                                //
                                // `border-primary/35` is a **deviation from the control-state
                                // recipe**'s no-halved-edges rule, named as one in CLAUDE.md's
                                // recipe section, and it stays: measured against the row's own
                                // wash it is 1.69-2.53:1 (1.65-1.99 on the 10% highlight wash,
                                // 1.81-2.80 against the popover beyond the row), under the 3:1
                                // an edge needs. It is decoration on a row whose *text* carries
                                // the state at 5.40-10.94:1, and it is dashed, which is the
                                // shape cue. Nothing here depends on it being seen; an edge
                                // that did would be at full strength.
                                'm-1 flex cursor-pointer items-center gap-2 rounded border border-dashed border-primary/35 bg-primary/5 px-2.5 py-2 text-sm font-medium text-primary-on-wash',
                                createIndex === activeIndex &&
                                    'bg-primary/10 ring-2 ring-ring ring-inset',
                            )
                        "
                        @click="create"
                        @mousemove="activeIndex = createIndex"
                    >
                        <!-- Text, not an icon, so it has no slot; hidden so it is not read as part of the name. -->
                        <span aria-hidden="true" class="font-bold">＋</span>
                        <span>{{ createText }}</span>
                    </li>
                </template>
            </ul>
        </div>
    </div>
</template>
