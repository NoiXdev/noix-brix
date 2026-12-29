<script setup lang="ts">
import { RESULT_WINDOW_LABELS, formatLabel, splitMatches } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    computed,
    h,
    onBeforeUnmount,
    ref,
    useId,
    useTemplateRef,
    watch,
    type FunctionalComponent,
} from 'vue';
import { useListened } from '../../lib/listened';
import { DialogSurface } from '../dialog';
import { SearchIcon } from '../icon';
import { Input } from '../input';
import { Keycap } from '../keycap';
import { RecordAvatar } from '../record-avatar';
import { Spinner } from '../spinner';
import type { ResultRow } from './results';
import type { DialogPassThrough } from '../../lib/passThrough';
import type { ResultWindowProps } from './props';

/**
 * The window a product opens to search and jump: a field, grouped rows with the match
 * highlighted, an empty state, a failure state and a keyboard contract, on the published
 * `DialogSurface`. Sections arrive as a prop; a selection leaves as `select`, carrying what the
 * row opens and the row itself, and the query to run leaves as `search`. Nothing here ranks, filters, requests or
 * knows what a record is.
 *
 * - **It is a result window and not a search**, by name, because of two numbers: the product
 *   knowledge that produces a result list is 565 lines across three files in the model this
 *   replaces, and the window that displays it is 367. A family called "search" promises help with
 *   the first number and delivers help with the second.
 * - **`pending` exists because of one keystroke.** Enter while a query is still in flight must not
 *   open the row on screen from the previous answer: a fast typist would open the wrong record.
 *   The model awaits its own request, which this package cannot, because owning a request is what
 *   it must not do. So Enter is held while `pending` is true and the selection is emitted once it
 *   clears. A callback prop returning a promise was rejected: it type-checks, and it is the
 *   component reaching into the application's transport through a side door. That extends the
 *   principle of decision 0017, whose own text is about application state entering by props, to
 *   requests: the window owns none. A held Enter does not open anything if the answer failed.
 * - **`search` is the query to run**, in the shape `SearchField` has; `update:query` still fires on
 *   every change, because it is the field's model, and a caller that binds no `search` sees no
 *   difference: nothing waits for it, and Enter opens the selected row. It fires `debounce` ms
 *   (250) after the last change the person typed, with the trimmed query, and only when that
 *   query is at least `minQuery` long (1 without it, counted in code points) and is not the one
 *   last sent (an edit that changes only white space sends nothing). When the typed query becomes
 *   empty, `search('')` fires once, at once, so the caller can drop its rows. Opening the window
 *   fires nothing, whatever the query holds. A waiting search is dropped on close, on unmount, and
 *   when `query` is given a value the window did not emit while that search waited (a change from
 *   outside; a late echo of an earlier typed value is not one). **Enter while a
 *   search waits** sends that search at once and is held for its answer, by the same rule as Enter
 *   while `pending`: the row on screen belongs to the previous answer.
 * - **A held Enter opens the selected row of the answer it waited for**: when `pending` clears, or,
 *   for a caller that sets no `pending`, when other rows arrive. It is forgotten when the person
 *   types on, when the answer failed or `pending` clears over no rows, and when the window closes.
 *   A further Enter, with nothing pending, opens the row on screen. `:hold-enter="false"` holds none: Enter
 *   while a search waits only sends it, and Enter while `pending` does nothing.
 * - **Stale answers stay the caller's.** The window cannot know which answer belongs to which
 *   search, so a caller whose requests can overtake one another aborts the previous one: an
 *   `AbortController` per `search`, `pending` while it runs.
 *
 *   ```ts
 *   let running: AbortController | undefined;
 *   async function onSearch(query: string) {
 *       running?.abort();
 *       const controller = (running = new AbortController());
 *       pending.value = true;
 *       try {
 *           sections.value = await findSections(query, controller.signal);
 *           failed.value = false;
 *       } catch {
 *           if (controller.signal.aborted) return;
 *           failed.value = true;
 *       } finally {
 *           if (running === controller) pending.value = false;
 *       }
 *   }
 *   ```
 * - **The selection is remembered by what the row opens** (`ResultRow.opens`), not by its index,
 *   so a refreshed answer that still holds the target keeps it selected. Rows that open the same
 *   thing are told apart by the position the selection held: the nearest one wins. When the
 *   target is gone it falls to the first row of the first section that has rows. A section with no
 *   rows draws no heading and is skipped by the selection. Arrow keys clamp: ArrowDown on the
 *   last row and ArrowUp on the first stay put, as in `Combobox` and `SearchSelect`.
 * - **The match is highlighted from `query`, longest term first, in the label and in the
 *   secondary line.** The model matches on both and highlights only the label, so a row could match
 *   on something never shown as matching. The highlight is built from text segments rendered as
 *   nodes: there is no `v-html`, so a query containing markup is drawn as the characters typed.
 *   The mark is bold and underlined and names no colour, so it holds on the selected row's wash.
 *   Accents are folded and the start of a word is preferred, by core's `splitMatches`: `muller`
 *   marks `Müller`, and a match inside a word is marked only where the term starts none.
 * - **The expanded state is derived**, from whether there are rows to show, not hardcoded (the
 *   model's was). The field is a combobox over a listbox with grouped options.
 * - **One polite `role="status"` element changes its text**: the result count, the headings when
 *   they changed since the last answer (a scope change), the empty state, or the failure. The
 *   window renders only while it is open, so the element is inserted already holding text at open,
 *   which is announced unreliably; what a screen reader reliably gets is a CHANGE while the window
 *   stays open, such as a new count or a failure, and that is the valuable half. Two answers with
 *   the same count and the same scope announce nothing, because the text does not change. Nothing
 *   is announced while `pending`, so a stale answer is not repeated.
 * - **Choosing a row closes the window.** A selection emits `select` and `update:open` with
 *   `false` together, as Escape and an outside press already emit `update:open`, so a consumer that
 *   binds `v-model:open` is correct without handling the selection to close. The component is
 *   controlled: a consumer that wants it to stay open does not act on that event.
 * - **Row and heading ids are built from position, never from `ResultRow.id`.** An id is a
 *   consumer's string and need not be unique across sections or free of whitespace, and
 *   `aria-activedescendant` is one IDREF: a duplicate resolves to the first element and a space
 *   names none. `id` stays the render key only.
 * - **The only slot is `magnifier`**, with a drawn default (decision 0013). There is no row slot:
 *   highlighting both lines is this family's job and a row slot would hand it to the caller. What
 *   a row may add is data the window draws: a `leading` visual (an icon tile or the record avatar,
 *   both `aria-hidden`), a `trailing` word (part of the option's text, after the secondary line,
 *   never highlighted), and a section's `icon`, a 13px glyph before its heading.
 *
 * THE COMMAND PALETTE is this family, not a second one: a caller's search that jumps to records
 * and runs commands is a result window with its own sections. The empty query draws the sections
 * it is given, so a "recent" list is the caller's section like any other; nothing is stored.
 *
 * - **`minQuery`** (no default): while the trimmed query is longer than 0 and shorter than it,
 *   counted in characters (code points, so an emoji is one), the list area shows the hint
 *   (`resultWindowMinQuery`), which is also the status text, no rows are drawn and Enter opens
 *   nothing. An empty query with no rows shows the same hint, unless `pending` or `failed`
 *   says otherwise: nothing was searched for, and "No results" is only said of a query that was
 *   long enough. An empty query with rows draws
 *   them. A value that is not a positive integer is ignored.
 * - **The loading row** is drawn above the rows while `pending`: a 14px spinner and
 *   `resultWindowSearching`. The previous rows stay at full strength and Enter stays held. It is
 *   `aria-hidden` and not announced, because it would repeat on every key and the list's
 *   `aria-busy` already says it. With no rows yet (the first search) it is drawn alone: no empty
 *   line, and no list, so no `aria-busy` either, and the status keeps its last text.
 * - **A retry**: with a `retry` listener, the failure state draws a "Try again" button
 *   (`resultWindowRetry`). Its mousedown is prevented, and a press by any means puts the focus in
 *   the field before `retry` is emitted, so typing goes on there when the button is gone. The
 *   failure sentence beside it is `aria-hidden` (the status carries it) and the button is not; a
 *   search that starts after a failure clears the status (also with `failed` still set), and so
 *   does the retry itself, which says the failure again after 100ms if the caller answers with
 *   neither `pending` nor a change of `failed`, so a second failure is announced.
 * - **The chosen row** takes the listbox recipe's inset `--ring` over
 *   the `--accent` wash, which alone reads 1.09 to 1.27 against the panel.
 * - **Escape closes the window and only the window**: a window opened over a `Dialog` leaves it
 *   open, because the engine's layer stack answers the top layer only.
 * - **The shortcut is the caller's.** The family binds no global key. `ResultWindowTrigger` is the
 *   button that opens it; a caller wires Ctrl/Cmd+K themselves:
 *
 *   ```ts
 *   function onKey(event: KeyboardEvent) {
 *       if (event.key === 'k' && (event.metaKey || event.ctrlKey) && !event.repeat) {
 *           event.preventDefault();
 *           open.value = true;
 *       }
 *   }
 *   onMounted(() => window.addEventListener('keydown', onKey));
 *   onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
 *   ```
 *
 * COPY comes from the label contract (`resultWindow*`) and none of it is a prop.
 */
const props = withDefaults(defineProps<ResultWindowProps & /* @vue-ignore */ DialogPassThrough>(), {
    pending: false,
    failed: false,
    debounce: 250,
    holdEnter: true,
});

const emit = defineEmits<{
    /** Escape, a press outside and a chosen row all ask for `false` here. */
    (e: 'update:open', open: boolean): void;
    /** Called with the field's text after every change. */
    (e: 'update:query', query: string): void;
    /**
     * The query to run, trimmed: `debounce` ms after the last typed change, at once on Enter while
     * one waits, and `''` at once when the typed query becomes empty.
     */
    (e: 'search', query: string): void;
    /** A row was chosen, by Enter or by a press: emitted with what it opens, and the row itself. */
    (e: 'select', opens: string, row: ResultRow): void;
    /** "Try again" was pressed in the failure state. The button is drawn only with a listener. */
    (e: 'retry'): void;
}>();

defineSlots<{
    /** Replaces the drawn magnifier glyph in front of the field. */
    magnifier?: () => unknown;
}>();

const labels = useFamilyLabels(RESULT_WINDOW_LABELS);
const listened = useListened();
const fieldRef = useTemplateRef<{ $el: HTMLElement }>('field');

/**
 * How long a retry leaves the status empty before it says the failure again, when the caller
 * answered with neither `pending` nor a change of `failed`. The gap has to outlast one task: a
 * text cleared and restored in the same task is no change to a screen reader.
 */
const RETRY_RESAY_MS = 100;
let resay: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(resay));

/**
 * The retry, by pointer or by key: the status is cleared, the focus goes back to the field, then
 * the caller retries. A caller that answers with neither `pending` nor a change of `failed` (it
 * failed again at once, or holds `failed` while it asks) has the failure said again after
 * `RETRY_RESAY_MS`, so a retry is never silent.
 */
function onRetry(): void {
    announcement.value = '';
    fieldRef.value?.$el.focus({ preventScroll: true });
    emit('retry');
    clearTimeout(resay);
    resay = setTimeout(() => {
        if (props.failed && !props.pending && !tooShort.value && announcement.value === '') {
            announcement.value = labels.value.resultWindowFailed;
        }
    }, RETRY_RESAY_MS);
}
const uid = useId();

/** The minimum, when it is a positive integer; anything else is ignored. */
const minimum = computed(() =>
    Number.isInteger(props.minQuery) && (props.minQuery ?? 0) > 0 ? props.minQuery! : null,
);
/** Under the minimum: something typed, and less than the caller searches for. */
const tooShort = computed(() => {
    // Code points, not UTF-16 units: an emoji is one character, as the hint says.
    const length = [...props.query.trim()].length;
    return minimum.value !== null && length > 0 && length < minimum.value;
});
/** Nothing typed and nothing to show for it: no search ran, so the hint and not "No results". */
const idle = computed(
    () => minimum.value !== null && props.query.trim() === '' && total.value === 0,
);
const hint = computed(() =>
    formatLabel(labels.value.resultWindowMinQuery, { count: minimum.value ?? 0 }),
);
const listId = `${uid}-list`;
// Built from position, never from a consumer string (see the docblock).
const rowId = (sectionIndex: number, rowIndex: number): string =>
    `${uid}-row-${sectionIndex}-${rowIndex}`;
const headingId = (sectionIndex: number): string => `${uid}-heading-${sectionIndex}`;

/** Only the sections with rows: an empty one has no heading and no place in the selection. */
const visible = computed(() =>
    tooShort.value ? [] : props.sections.filter((section) => section.rows.length > 0),
);
const flat = computed(() => visible.value.flatMap((section) => section.rows));
/** Where each flat row sits: its section and its position inside it, for ids. */
const places = computed(() =>
    visible.value.flatMap((section, sectionIndex) =>
        section.rows.map((_, rowIndex) => ({ sectionIndex, rowIndex })),
    ),
);
/** The flat index of each visible section's first row, so a row in the template can name its own. */
const starts = computed(() => {
    let next = 0;
    return visible.value.map((section) => {
        const start = next;
        next += section.rows.length;
        return start;
    });
});
function flatIndex(sectionIndex: number, rowIndex: number): number {
    return (starts.value[sectionIndex] ?? 0) + rowIndex;
}
function idAt(index: number): string | undefined {
    const place = places.value[index];
    return place === undefined ? undefined : rowId(place.sectionIndex, place.rowIndex);
}
const total = computed(() => flat.value.length);
const expanded = computed(() => total.value > 0 && !props.failed);

const remembered = ref<string | null>(null);
/** The flat position the remembered row held: it picks between rows that open the same thing. */
const rememberedAt = ref(0);
const currentIndex = computed<number>(() => {
    let best = -1;
    flat.value.forEach((row, index) => {
        if (
            row.opens === remembered.value &&
            (best === -1 ||
                Math.abs(index - rememberedAt.value) < Math.abs(best - rememberedAt.value))
        ) {
            best = index;
        }
    });
    return best === -1 && flat.value.length > 0 ? 0 : best;
});
const current = computed<ResultRow | null>(() => flat.value[currentIndex.value] ?? null);
// Settle the memory on what is actually selected, so a target that returns later does not pull
// the selection back from where the fallback put it. An empty answer keeps the memory.
watch(
    [current, currentIndex],
    ([row, index]) => {
        if (row !== null) {
            remembered.value = row.opens;
            rememberedAt.value = index;
        }
    },
    { immediate: true },
);

function select(index: number): void {
    const row = flat.value[index];
    if (row !== undefined) {
        remembered.value = row.opens;
        rememberedAt.value = index;
    }
}

function move(step: 1 | -1): void {
    const count = flat.value.length;
    if (count === 0) {
        return;
    }
    const next = Math.min(Math.max(Math.max(currentIndex.value, 0) + step, 0), count - 1);
    select(next);
    const id = idAt(next);
    if (id !== undefined) {
        // Focus stays in the field, so nothing else scrolls the row into view.
        document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
    }
}

const enterHeld = ref(false);
/** Which rows are drawn, by content: a caller's fresh array with the same rows is no answer. */
const answer = computed(() => JSON.stringify(flat.value.map((row) => [row.id, row.opens])));

function choose(): void {
    enterHeld.value = false;
    if (current.value !== null) {
        emit('select', current.value.opens, current.value);
        emit('update:open', false);
    }
}

/** A pointer choice: the same emission as Enter, for the row under the pointer. */
function choosePointed(index: number): void {
    select(index);
    choose();
}

function onKeydown(event: KeyboardEvent): void {
    // Enter that commits an IME composition belongs to the composition, not to the list.
    if (event.isComposing) {
        return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
        event.preventDefault();
        if (waiting !== null && listened('onSearch')) {
            // The row on screen belongs to the previous answer: send the search, and hold.
            enterHeld.value = props.holdEnter;
            searchNow(waiting);
        } else if (props.pending) {
            enterHeld.value = props.holdEnter;
        } else if (!(event.repeat && enterHeld.value)) {
            // A key kept down is still the Enter that is held.
            choose();
        }
    }
}

watch([() => props.pending, () => props.failed, answer], ([pending, failed], [wasPending]) => {
    if (pending || !enterHeld.value) {
        return;
    }
    if (failed) {
        enterHeld.value = false;
    } else if (wasPending || total.value > 0) {
        // `pending` cleared, or other rows came without it. Rows that only went away are a
        // caller clearing the list before its answer, so the Enter stays held.
        enterHeld.value = false;
        choose();
    }
});

watch(
    () => props.open,
    (open) => {
        if (!open) {
            enterHeld.value = false;
            lastScope = null;
            cancelSearch();
            emittedWhileWaiting.clear();
            lastSearched = null;
        }
    },
);

const scope = computed(() => visible.value.map((section) => section.heading).join(', '));
let lastScope: string | null = null;
const announcement = ref('');

watch(
    [tooShort, idle, hint, () => props.failed, () => props.pending, total, scope],
    () => {
        if (tooShort.value) {
            announcement.value = hint.value;
        } else if (props.pending) {
            // A search after a failure clears it, `failed` still set or not, so the same sentence
            // is announced again if the search fails too; any other text is kept, so a stale
            // answer is not repeated.
            if (announcement.value === labels.value.resultWindowFailed) announcement.value = '';
            return;
        } else if (props.failed) {
            announcement.value = labels.value.resultWindowFailed;
        } else if (total.value === 0) {
            announcement.value = idle.value ? hint.value : labels.value.resultWindowEmpty;
        } else {
            const count = formatLabel(labels.value.resultWindowCount, { count: total.value });
            announcement.value =
                lastScope !== null && lastScope !== scope.value
                    ? `${count}. ${formatLabel(labels.value.resultWindowScope, { scope: scope.value })}`
                    : count;
            lastScope = scope.value;
        }
    },
    { immediate: true },
);

/** A row with a visual lays out in a line; a plain row keeps the shipped column. */
const hasVisual = (row: ResultRow): boolean => row.leading !== undefined || !!row.trailing;
/** The text column of a row with a visual; a plain row has none, so its markup is as shipped. */
const TEXT_COLUMN = { class: 'flex min-w-0 flex-1 flex-col' };
const TextColumn: FunctionalComponent<{ wrap: boolean }> = (column, { slots }) =>
    column.wrap ? h('span', TEXT_COLUMN, slots.default?.()) : slots.default?.();

/** The search waiting for the debounce, and its timer; `null` while none waits. */
let waiting: string | null = null;
let searchTimer: ReturnType<typeof setTimeout> | undefined;
/**
 * Every query the window emitted since the waiting search began, to tell a late echo of any of
 * them from a change from outside: a caller that answers `update:query` asynchronously can echo
 * an older value after a newer one was typed.
 */
const emittedWhileWaiting = new Set<string>();
/** The query of the last `search`, so an edit that only adds white space sends nothing again. */
let lastSearched: string | null = null;
/** The query the field holds, typed or from outside, to see the field become empty. */
let lastQuery = props.query;

function cancelSearch(): void {
    clearTimeout(searchTimer);
    searchTimer = undefined;
    waiting = null;
}
onBeforeUnmount(cancelSearch);

function searchNow(query: string): void {
    cancelSearch();
    lastSearched = query;
    emit('search', query);
}

// A query from outside (the caller reset or rewrote it) drops a waiting search and schedules none.
watch(
    () => props.query,
    (query) => {
        lastQuery = query;
        if (!emittedWhileWaiting.has(query)) {
            cancelSearch();
            emittedWhileWaiting.clear();
            lastSearched = null;
        }
    },
);

function onInput(value: string | number): void {
    const query = String(value);
    const wasEmpty = lastQuery.trim() === '';
    // Typing on takes a held Enter back: it asked for the answer to another query.
    enterHeld.value = false;
    // A new wait starts from what is emitted now; while one waits, every value is kept.
    if (waiting === null) emittedWhileWaiting.clear();
    emittedWhileWaiting.add(query);
    lastQuery = query;
    emit('update:query', query);
    const trimmed = query.trim();
    if (trimmed === '') {
        if (wasEmpty) cancelSearch();
        else searchNow('');
        return;
    }
    // Counted as `minQuery` counts: code points. A caller that binds no `search` is given no
    // waiting search, so its Enter opens the selected row as it always did. And the query last
    // sent is not sent again for an edit that changed only white space.
    if (
        [...trimmed].length < (minimum.value ?? 1) ||
        !listened('onSearch') ||
        trimmed === lastSearched
    ) {
        cancelSearch();
        return;
    }
    cancelSearch();
    waiting = trimmed;
    searchTimer = setTimeout(() => searchNow(trimmed), props.debounce);
}
</script>

<template>
    <DialogSurface
        :open="open"
        :label="labels.resultWindowName"
        :described="false"
        class="flex flex-col overflow-hidden p-0"
        @update:open="emit('update:open', $event)"
    >
        <div class="border-border flex items-center gap-2 border-b px-3 py-2">
            <span data-testid="result-magnifier" class="text-muted-foreground inline-flex shrink-0">
                <slot name="magnifier"><SearchIcon class="size-4" /></slot>
            </span>
            <Input
                ref="field"
                :model-value="query"
                role="combobox"
                autocomplete="off"
                :placeholder="labels.resultWindowPlaceholder"
                :aria-label="labels.resultWindowField"
                :aria-expanded="expanded ? 'true' : 'false'"
                :aria-controls="expanded ? listId : undefined"
                :aria-activedescendant="expanded ? idAt(currentIndex) : undefined"
                aria-autocomplete="list"
                aria-haspopup="listbox"
                @update:model-value="onInput"
                @keydown="onKeydown"
            />
        </div>

        <p role="status" aria-live="polite" data-testid="result-status" class="sr-only">
            {{ announcement }}
        </p>

        <div
            v-if="pending && !tooShort && !failed"
            data-testid="result-loading"
            aria-hidden="true"
            class="text-muted-foreground flex items-center gap-2 px-3 pt-1.5 pb-2 text-xs"
        >
            <Spinner size="sm" class="text-primary" />
            {{ labels.resultWindowSearching }}
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto">
            <p
                v-if="tooShort || (idle && !pending && !failed)"
                data-testid="result-min-query"
                aria-hidden="true"
                class="text-muted-foreground px-4 py-6 text-center text-sm"
            >
                {{ hint }}
            </p>
            <p
                v-else-if="failed && listened('onRetry')"
                data-testid="result-failed"
                class="text-destructive px-4 py-6 text-center text-sm"
            >
                <span aria-hidden="true">{{ labels.resultWindowFailed }}</span>
                <button
                    type="button"
                    data-slot="result-retry"
                    class="text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background ms-1.5 rounded underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                    @mousedown.prevent
                    @click="onRetry"
                >
                    {{ labels.resultWindowRetry }}
                </button>
            </p>
            <p
                v-else-if="failed"
                data-testid="result-failed"
                aria-hidden="true"
                class="text-destructive px-4 py-6 text-center text-sm"
            >
                {{ labels.resultWindowFailed }}
            </p>
            <p
                v-else-if="total === 0 && !pending"
                data-testid="result-empty"
                aria-hidden="true"
                class="text-muted-foreground px-4 py-6 text-center text-sm"
            >
                {{ labels.resultWindowEmpty }}
            </p>
            <div
                v-else-if="total > 0"
                :id="listId"
                role="listbox"
                :aria-label="labels.resultWindowField"
                :aria-busy="pending ? 'true' : undefined"
                class="p-1"
            >
                <div
                    v-for="(section, sectionIndex) in visible"
                    :key="section.key"
                    role="group"
                    :aria-labelledby="headingId(sectionIndex)"
                >
                    <div
                        :id="headingId(sectionIndex)"
                        data-slot="result-heading"
                        :class="[
                            'text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold',
                            section.icon ? 'flex items-center gap-1.5' : '',
                        ]"
                    >
                        <span v-if="section.icon" aria-hidden="true" class="inline-flex shrink-0"
                            ><component :is="section.icon" class="size-[13px]" /></span
                        >{{ section.heading }}
                    </div>
                    <div
                        v-for="(row, rowIndex) in section.rows"
                        :id="rowId(sectionIndex, rowIndex)"
                        :key="row.id"
                        role="option"
                        data-slot="result-row"
                        :aria-selected="
                            flatIndex(sectionIndex, rowIndex) === currentIndex ? 'true' : 'false'
                        "
                        :class="[
                            'flex min-w-0 cursor-pointer rounded-md px-3 py-1.5 text-sm',
                            hasVisual(row) ? 'items-center gap-2.5' : 'flex-col',
                            flatIndex(sectionIndex, rowIndex) === currentIndex
                                ? 'bg-accent text-accent-foreground ring-ring ring-2 ring-inset'
                                : 'text-popover-foreground',
                        ]"
                        @pointermove="select(flatIndex(sectionIndex, rowIndex))"
                        @click="choosePointed(flatIndex(sectionIndex, rowIndex))"
                    >
                        <RecordAvatar
                            v-if="row.leading?.kind === 'avatar'"
                            :initials="row.leading.initials"
                            :src="row.leading.src"
                            aria-hidden="true"
                            class="size-7"
                        />
                        <span
                            v-else-if="row.leading?.kind === 'icon'"
                            data-slot="result-leading"
                            aria-hidden="true"
                            class="bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-[15px]"
                        >
                            <component :is="row.leading.icon" />
                        </span>
                        <TextColumn :wrap="hasVisual(row)">
                            <span data-slot="result-label" class="truncate">
                                <template
                                    v-for="(part, index) in splitMatches(row.label, query)"
                                    :key="index"
                                >
                                    <mark
                                        v-if="part.match"
                                        class="bg-transparent font-bold text-inherit underline"
                                        >{{ part.text }}</mark><template v-else>{{
                                        part.text
                                    }}</template>
                                </template>
                            </span>
                            <span
                                v-if="row.secondary"
                                data-slot="result-secondary"
                                :class="[
                                    'truncate text-xs',
                                    flatIndex(sectionIndex, rowIndex) === currentIndex
                                        ? 'text-accent-foreground'
                                        : 'text-muted-foreground',
                                ]"
                            >
                                <template
                                    v-for="(part, index) in splitMatches(row.secondary, query)"
                                    :key="index"
                                >
                                    <mark
                                        v-if="part.match"
                                        class="bg-transparent font-bold text-inherit underline"
                                        >{{ part.text }}</mark><template v-else>{{
                                        part.text
                                    }}</template>
                                </template>
                            </span>
                        </TextColumn>
                        <span
                            v-if="row.trailing"
                            data-slot="result-trailing"
                            :class="[
                                'ms-auto text-[11px]',
                                flatIndex(sectionIndex, rowIndex) === currentIndex
                                    ? 'text-accent-foreground'
                                    : 'text-muted-foreground',
                            ]"
                        >
                            {{ row.trailing }}
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <div
            data-testid="result-hints"
            class="border-border text-muted-foreground flex items-center gap-4 border-t px-3 py-2 text-xs"
        >
            <span class="inline-flex items-center gap-1.5">
                <Keycap :keys="['↑']" />
                <Keycap :keys="['↓']" />
                {{ labels.resultWindowHintMove }}
            </span>
            <span class="inline-flex items-center gap-1.5">
                <Keycap :keys="['↵']" />
                {{ labels.resultWindowHintOpen }}
            </span>
            <span class="inline-flex items-center gap-1.5">
                <Keycap :keys="['Esc']" />
                {{ labels.resultWindowHintClose }}
            </span>
        </div>
    </DialogSurface>
</template>
