<script setup lang="ts">
import {
    FILTER_CHECK_MENU_LABELS,
    createNumberFormat,
    formatLabel,
    movePanelFocus,
    foldSearch,
    panelFocusables,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { computed, nextTick, ref, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import { buttonVariants } from '../button';
import { Checkbox } from '../checkbox';
import { ChevronDownIcon, ChevronUpIcon } from '../icon';
import { Input } from '../input';
import { PopoverPanel } from '../popover-panel';
import type { FilterCheckOption } from './filterCheckOption';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

/**
 * A filter dropdown: checkboxes, one level of grouping (a group's children are leaves, never
 * deeper), an optional count beside each entry, an optional search field, an optional tail
 * collapsed behind a reveal, and a reset. The model is the flat list of selected values.
 *
 * AN EMPTY SELECTION IS VALID and means "unfiltered". That is the caller's contract and nothing
 * here refuses to emit `[]`.
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger: the shell has no label prop, so
 * the panel's accessible name is the trigger's own content, `triggerLabel ?? label` and the
 * count badge. `label` is also the panel's visible heading. The shell supplies dismissal on an
 * outside press, Escape with focus back on the trigger, and the portal; it supplies no focus
 * trap and no tab stop, so what sits in the panel decides its stops, and Tab here closes the
 * panel and leaves focus on the trigger instead of stranding it in a portal at the end of the
 * document.
 *
 * VALUES THE MENU DOES NOT RENDER SURVIVE. A click adds or removes the clicked entry's values
 * and leaves everything else where it is: values the options do not cover, and the children of
 * a group that is not expanded. A selected entry behind the reveal opens the tail when the
 * menu opens, because the trigger counts it and a menu that hid it would contradict its own
 * badge; that is a starting state only, and unchecking the last such entry does not shut it.
 * The tail and the expanded groups belong to the component, not to one opening; the query
 * belongs to one opening and is cleared when the panel closes.
 *
 * `collapseAfter` is the index from which entries sit behind the reveal. Omitted: nothing is
 * collapsed. 0 (or less): every entry is behind the reveal. At or beyond the number of
 * entries: nothing is behind it, so there is no reveal and no divider.
 *
 * SEARCH covers every entry, the collapsed tail included: a search that skipped them would
 * answer "nothing found" about entries that are there. A group shows when its own label or a
 * child's matches, with the matching children listed; a group matched on its own label alone
 * stands alone and its checkbox still selects the whole group.
 *
 * WORDING comes from the labels contract (`revealMore`, `hideMore`, `variants`, `search`,
 * `searchIn`, `nothingFound`, `reset`). A prop of the same job (`revealLabel`, `hideLabel`,
 * `childrenLabel`, `searchPlaceholder`, `emptyLabel`, `resetLabel`) beats the contract for one
 * call site. The trigger's text is not wording: it is the caller's `label`.
 *
 * EVERY NUMBER IS GROUPED, through one `Intl.NumberFormat`: an entry's count, a group's child
 * count in both the label and the button, and the reveal's hidden count. `locale` names the
 * grouping; left out it is the provided language (`createUiLanguage`), else the runtime's own,
 * as the charts in the same slice have it.
 *
 * THE GLYPHS are slots (ADR 0013): `chevron-icon` (the trigger's), and `expand-icon` and
 * `collapse-icon`, which are shared by a group's toggle and by the reveal, closed and open.
 *
 * Attributes (`id`, `aria-*`, `data-*`) and `class` land on the trigger, and a consumer's attribute
 * beats the family's own default: its `data-testid` replaces `filter-check-trigger`. The one
 * exception is `type`, which is always `button`: a trigger that submitted a form would be a defect.
 * Listeners are merged, not replaced.
 *
 * THE SHELL KEEPS ITS OWN STATE ATTRIBUTES: `PopoverPanel` takes `aria-expanded`, `aria-controls`
 * and `data-state` off its trigger before the engine merges it, so a consumer value for one of
 * those three never reaches the trigger, which always says what the panel is doing.
 *
 * @slot chevron-icon - - The trigger's arrow, in place of the package's chevron.
 * @slot expand-icon - - A closed group's toggle and the closed reveal.
 * @slot collapse-icon - - An open group's toggle and the open reveal.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The panel's heading and the trigger's text, e.g. 'Job status'. */
            label: string;
            /**
             * Text on the trigger when it should differ from the heading, e.g. a summary of the
             * selection such as 'Only: On the bench'. Omit for the trigger to show `label`.
             */
            triggerLabel?: string;
            /**
             * The entries to tick, in order: each a key, a label and the values it stands for,
             * optionally with a count and one level of children.
             */
            options: FilterCheckOption[];
            /** Selected values, flat. May hold values no entry stands for; they are kept as they are. */
            modelValue: string[];
            /** Entries from this index on live behind the reveal. Omit for no collapsing. */
            collapseAfter?: number;
            /** Divider caption above the collapsed tail, e.g. 'Finished jobs from here'. */
            collapseLabel?: string;
            /** Overrides the contract's `revealMore`; the hidden count is appended in brackets. */
            revealLabel?: string;
            /** Overrides the contract's `hideMore`. */
            hideLabel?: string;
            /** Overrides the contract's `variants`: the noun after a group's child count. */
            childrenLabel?: string;
            /**
             * A search field above the entries. Worth it from a few dozen entries on; below that
             * it is one more thing to look past, so it is opt-in rather than a length threshold.
             * It finds a label in any case and with or without accents (`muller` finds `Müller`).
             */
            searchable?: boolean;
            /** Overrides the contract's `search`. */
            searchPlaceholder?: string;
            /** Overrides the contract's `nothingFound`. */
            emptyLabel?: string;
            /** Overrides the contract's `reset`. */
            resetLabel?: string;
            /**
             * The locale the counts are grouped in. Left out, the provided language
             * (`createUiLanguage`), else `Intl.NumberFormat` takes the runtime's own locale —
             * deliberately, and not `'en-US'` or `'de-DE'`: a consumer who supplies a catalogue in
             * their language should not get American digit grouping beside it. A tag `Intl` refuses
             * (`en_US`) falls back to the runtime's own too. A caller who wants a fixed grouping
             * names it here.
             */
            locale?: string;
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'type'>
    >(),
    {
        triggerLabel: undefined,
        // No default on purpose: without `collapseAfter` nothing is collapsed.
        collapseAfter: undefined,
        collapseLabel: undefined,
        revealLabel: undefined,
        hideLabel: undefined,
        childrenLabel: undefined,
        searchable: false,
        searchPlaceholder: undefined,
        emptyLabel: undefined,
        resetLabel: undefined,
        locale: undefined,
    },
);

// An empty selection is a valid result ("unfiltered" is the caller's contract), so
// nothing here ever refuses to emit [].
const emit = defineEmits<{
    /** Called with the whole new selection after every press; `[]` is a valid selection. */
    (e: 'update:modelValue', values: string[]): void;
}>();

const attrs = useAttrs();
const contract = useFamilyLabels(FILTER_CHECK_MENU_LABELS);

const text = computed(() => ({
    reveal: props.revealLabel ?? contract.value.revealMore,
    hide: props.hideLabel ?? contract.value.hideMore,
    children: props.childrenLabel ?? contract.value.variants,
    placeholder: props.searchPlaceholder ?? contract.value.search,
    empty: props.emptyLabel ?? contract.value.nothingFound,
    reset: props.resetLabel ?? contract.value.reset,
}));

// A plain function, not a `computed`: enumerating `useAttrs()` depends on the values of the
// attributes present when it runs and not on the key set, so a computed would never see a consumer
// add one later. Measured on Vue 3.5.46, identical in the development and the production build.
function triggerAttrs(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class'));
}

// Every count this menu draws goes through one formatter: a four-digit facet count read 1234
// beside a chart in the same slice reading 1.234.
const language = useUiLanguage();
const numberFormatter = computed(() => createNumberFormat(props.locale ?? language.value));
function formatCount(value: number | undefined): string {
    return numberFormatter.value.format(value ?? 0);
}

type CheckState = boolean | 'indeterminate';

interface EntryRow {
    kind: 'entry';
    key: string;
    option: FilterCheckOption;
    child: boolean;
    tail: boolean;
    // A group's expand/collapse button. Off while searching, where the matching children are
    // already on screen and a toggle would claim to control something that is not in play.
    toggleable: boolean;
}
interface DividerRow {
    kind: 'divider';
    key: string;
}
type Row = EntryRow | DividerRow;

/**
 * What a row is, said by the component rather than read off the classes that happen to draw
 * it. The playground's contrast drive keys its tail and child assertions on this: it used to
 * key them on `text-muted-foreground` and `border-l-2`, which was reachable-correct and tied
 * the one instrument nothing else checks to a restyle.
 *
 * A token list, not one value: a child of a group that sits in the tail is both, and the two
 * selectors have to keep counting it twice as the classes did.
 */
function rowKinds(row: EntryRow): string | undefined {
    const kinds = [row.child ? 'child' : '', row.tail ? 'tail' : ''].filter((kind) => kind !== '');
    return kinds.length > 0 ? kinds.join(' ') : undefined;
}

const panelEl = ref<HTMLElement | null>(null);
const open = ref(false);
// Both states belong to the component, not to one opening of the menu: once the tail or a
// group is open it stays open until the user closes it again.
const tailOpen = ref(false);
const expandedGroups = ref<Set<string>>(new Set());
// The query belongs to one opening, not to the component: a menu reopened on a stale query
// would show a handful of entries and no sign of why. Cleared when the panel closes.
const query = ref('');

const selected = computed(() => new Set(props.modelValue));

function stateOf(option: FilterCheckOption): CheckState {
    const hits = option.values.filter((value) => selected.value.has(value)).length;
    if (hits === 0) {
        return false;
    }
    return hits === option.values.length ? true : 'indeterminate';
}

function isGroup(option: FilterCheckOption): boolean {
    return (option.children?.length ?? 0) > 0;
}

// Top-level entries only; a group counts once, and only while every child is selected.
const selectedCount = computed(
    () => props.options.filter((option) => stateOf(option) === true).length,
);

const split = computed(() => {
    const at =
        props.collapseAfter === undefined ? props.options.length : Math.max(0, props.collapseAfter);
    return { head: props.options.slice(0, at), tail: props.options.slice(at) };
});

// The reveal counts what the user would see appear: a group is its children, not one entry.
const hiddenCount = computed(() =>
    split.value.tail.reduce((sum, option) => sum + (option.children?.length || 1), 0),
);

function entryRows(list: FilterCheckOption[], tail: boolean): EntryRow[] {
    return list.flatMap((option) => {
        const row: EntryRow = {
            kind: 'entry',
            key: option.key,
            option,
            child: false,
            tail,
            toggleable: true,
        };
        if (!isGroup(option) || !expandedGroups.value.has(option.key)) {
            return [row];
        }
        const children = (option.children ?? []).map((child): EntryRow => ({
            kind: 'entry',
            key: child.key,
            option: child,
            child: true,
            tail,
            toggleable: true,
        }));
        return [row, ...children];
    });
}

const trimmedQuery = computed(() => (props.searchable ? query.value.trim() : ''));
const searching = computed(() => trimmedQuery.value.length > 0);

/** Whether the label holds the folded term, in any case and with or without accents. */
function hits(option: FilterCheckOption, needle: string): boolean {
    return foldSearch(option.label).includes(needle);
}

/**
 * Search rows, drawn from every option, the collapsed tail included. A group is shown when its
 * own label matches or any child's does, and the children listed are the matching ones. A
 * group that matches on its own label with no matching child stands alone: its checkbox still
 * selects the whole group.
 */
function searchRows(): Row[] {
    const needle = foldSearch(trimmedQuery.value);
    return props.options.flatMap((option): Row[] => {
        const row: EntryRow = {
            kind: 'entry',
            key: option.key,
            option,
            child: false,
            tail: false,
            toggleable: false,
        };
        if (!isGroup(option)) {
            return hits(option, needle) ? [row] : [];
        }
        const children = (option.children ?? [])
            .filter((child) => hits(child, needle))
            .map((child): EntryRow => ({
                kind: 'entry',
                key: child.key,
                option: child,
                child: true,
                tail: false,
                toggleable: false,
            }));
        if (children.length === 0 && !hits(option, needle)) {
            return [];
        }
        return [row, ...children];
    });
}

const rows = computed<Row[]>(() => {
    if (searching.value) {
        return searchRows();
    }
    const { head, tail } = split.value;
    const list: Row[] = entryRows(head, false);
    if (tail.length === 0) {
        return list;
    }
    list.push({ kind: 'divider', key: '__divider__' });
    if (tailOpen.value) {
        list.push(...entryRows(tail, true));
    }
    return list;
});

// Adds and removes by value and leaves everything else where it is, so values the menu
// does not render (collapsed away, or unknown to `options`) survive a click on a visible one.
function toggle(option: FilterCheckOption): void {
    if (stateOf(option) === false) {
        const added = [...new Set(option.values)].filter((value) => !selected.value.has(value));
        emit('update:modelValue', [...props.modelValue, ...added]);
        return;
    }
    const removed = new Set(option.values);
    emit(
        'update:modelValue',
        props.modelValue.filter((value) => !removed.has(value)),
    );
}

function toggleGroup(key: string): void {
    const next = new Set(expandedGroups.value);
    if (!next.delete(key)) {
        next.add(key);
    }
    expandedGroups.value = next;
}

// In DOM order, so arrow keys walk the panel top to bottom: reset, search, entries, reveal.
function focusables(): HTMLElement[] {
    return panelFocusables(panelEl.value);
}

/**
 * Where focus belongs when the panel appears, or when whatever held it was removed: the
 * search field, else the first entry, else the first focusable control in the panel. The reset
 * button is the panel's first focusable element, so it takes the focus only when the panel holds
 * no search field and no entry; with either of those it never does.
 *
 * The last fallback is not pedantry. The panel's keyboard handlers are bound to the panel, so
 * focus on `<body>` leaves an open menu that cannot be navigated and cannot be closed with
 * Escape: a trap, reachable the moment a menu renders no entries.
 */
function focusIntoPanel(): void {
    const panel = panelEl.value;
    const target =
        panel?.querySelector<HTMLElement>('[data-filter-search]') ??
        panel?.querySelector<HTMLElement>('[data-filter-entry]') ??
        focusables()[0];
    target?.focus();
}

// The shell's engine would focus the panel's first tabbable element, which is the reset button
// whenever there is a selection. Take the focus ourselves.
function onOpenAutoFocus(event: Event): void {
    event.preventDefault();
    focusIntoPanel();
}

function moveFocus(delta: number): void {
    movePanelFocus(panelEl.value, delta);
}

watch(open, (isOpen) => {
    if (!isOpen) {
        query.value = '';
        return;
    }
    // Whatever is selected is on screen from the start, tail included. The trigger counts
    // those entries, so hiding them behind the reveal would have the menu contradict its
    // own badge. Only the initial state: unchecking the last one must not snap it shut.
    tailOpen.value ||= split.value.tail.some((option) => stateOf(option) !== false);
});

// The reset button unmounts itself the moment this lands (`v-if` on the selection it just
// emptied), taking the focus with it. Hand focus back into the panel on the next tick,
// after the parent's new modelValue has re-rendered.
function reset(): void {
    emit('update:modelValue', []);
    void nextTick(focusIntoPanel);
}
</script>

<template>
    <PopoverPanel v-model:open="open" @open-auto-focus="onOpenAutoFocus">
        <template #trigger>
            <button
                data-testid="filter-check-trigger"
                v-bind="triggerAttrs()"
                type="button"
                :class="
                    cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        // `text-primary-on-wash`, not `text-primary`: the label sits on the
                        // 10% wash right beside it, where not every area hue clears WCAG AA.
                        props.modelValue.length > 0 &&
                            'border-primary bg-primary/10 text-primary-on-wash hover:bg-primary/15 dark:bg-primary/15',
                        attrs.class as string | undefined,
                    )
                "
            >
                <span class="truncate">{{ props.triggerLabel ?? props.label }}</span>
                <span
                    v-if="selectedCount > 0"
                    data-testid="filter-check-count"
                    class="bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] leading-4 font-extrabold"
                    >{{ selectedCount }}</span
                >
                <slot name="chevron-icon"><ChevronDownIcon class="text-muted-foreground" /></slot>
            </button>
        </template>

        <template #panel>
            <div
                ref="panelEl"
                data-testid="filter-check-panel"
                class="w-72 max-w-full"
                @keydown.down.prevent="moveFocus(1)"
                @keydown.up.prevent="moveFocus(-1)"
                @keydown.tab="open = false"
            >
                <div class="flex items-center gap-2 px-2 pt-1 pb-1.5">
                    <span
                        class="text-muted-foreground text-[9.5px] font-extrabold tracking-wider uppercase"
                        >{{ props.label }}</span
                    >
                    <button
                        v-if="props.modelValue.length > 0"
                        type="button"
                        data-testid="filter-check-clear"
                        class="text-primary-on-wash hover:bg-primary/10 focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded px-1 py-0.5 text-[10.5px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                        @click="reset"
                    >
                        {{ text.reset }}
                    </button>
                </div>

                <Input
                    v-if="props.searchable"
                    v-model="query"
                    data-filter-search
                    data-testid="filter-check-search"
                    type="search"
                    :placeholder="text.placeholder"
                    :aria-label="formatLabel(contract.searchIn, { label: props.label })"
                    class="mb-1.5 h-7 px-2 text-[12.5px] md:text-[12.5px]"
                />

                <ul>
                    <template v-for="row in rows" :key="row.key">
                        <li
                            v-if="row.kind === 'divider'"
                            role="separator"
                            data-testid="filter-check-divider"
                            class="text-muted-foreground my-1.5 flex items-center gap-2 px-0.5 text-[10px] font-bold"
                        >
                            <span class="bg-border h-px flex-1" />
                            <template v-if="props.collapseLabel">
                                <span>{{ props.collapseLabel }}</span>
                                <span class="bg-border h-px flex-1" />
                            </template>
                        </li>
                        <li
                            v-else
                            :data-testid="`filter-check-row-${row.key}`"
                            :data-row="rowKinds(row)"
                            :class="
                                cn(
                                    'hover:bg-muted flex items-center gap-1.5 rounded px-2 py-1 text-[12.5px]',
                                    row.child &&
                                        'border-border ml-4.5 rounded-l-none border-l-2 pl-2',
                                    row.tail && 'text-muted-foreground',
                                )
                            "
                        >
                            <label
                                :class="
                                    cn(
                                        'flex min-w-0 cursor-pointer items-center gap-2',
                                        !(isGroup(row.option) && row.toggleable) && 'flex-1',
                                    )
                                "
                            >
                                <Checkbox
                                    class="size-4 rounded"
                                    data-filter-entry
                                    :data-testid="`filter-check-option-${row.key}`"
                                    :model-value="stateOf(row.option)"
                                    @update:model-value="toggle(row.option)"
                                />
                                <span class="min-w-0 truncate">{{ row.option.label }}</span>
                            </label>
                            <button
                                v-if="isGroup(row.option) && row.toggleable"
                                type="button"
                                :data-testid="`filter-check-group-toggle-${row.key}`"
                                :aria-expanded="expandedGroups.has(row.key)"
                                :aria-label="`${row.option.label}: ${formatCount(row.option.children?.length)} ${text.children}`"
                                class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex items-center gap-0.5 rounded px-1 text-[10.5px] outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                                @click="toggleGroup(row.key)"
                            >
                                <slot v-if="expandedGroups.has(row.key)" name="collapse-icon"
                                    ><ChevronUpIcon class="size-3"
                                /></slot>
                                <slot v-else name="expand-icon"
                                    ><ChevronDownIcon class="size-3"
                                /></slot>
                                <span
                                    >{{ formatCount(row.option.children?.length) }}
                                    {{ text.children }}</span
                                >
                            </button>
                            <span
                                v-if="row.option.count !== undefined"
                                class="text-muted-foreground ml-auto text-[10.5px] font-semibold tabular-nums"
                                >{{ formatCount(row.option.count) }}</span
                            >
                        </li>
                    </template>
                </ul>

                <p
                    v-if="searching && rows.length === 0"
                    data-testid="filter-check-empty"
                    class="text-muted-foreground px-2 py-3 text-center text-[12px]"
                >
                    {{ text.empty }}
                </p>

                <button
                    v-if="!searching && split.tail.length > 0"
                    type="button"
                    data-testid="filter-check-reveal"
                    :aria-expanded="tailOpen"
                    class="text-primary-on-wash bg-primary/10 hover:bg-primary/15 focus-visible:ring-ring focus-visible:ring-offset-background mt-1 flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    @click="tailOpen = !tailOpen"
                >
                    <slot v-if="tailOpen" name="collapse-icon"
                        ><ChevronUpIcon class="size-3.5"
                    /></slot>
                    <slot v-else name="expand-icon"><ChevronDownIcon class="size-3.5" /></slot>
                    <span>{{
                        tailOpen ? text.hide : `${text.reveal} (${formatCount(hiddenCount)})`
                    }}</span>
                </button>
            </div>
        </template>
    </PopoverPanel>
</template>
