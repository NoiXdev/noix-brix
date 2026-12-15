<script setup lang="ts" generic="S extends number = PageSize">
import {
    PAGINATION_LABELS,
    asPageSize,
    formatLabel,
    PAGE_SIZE_OPTIONS,
    pageButtons as pagePlaces,
    type PageSize,
    SHOW_ALL_LIMIT,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { computed, type FunctionalComponent, h, nextTick, ref, watch } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { ConfirmDialog } from '../confirm-dialog';
import { ChevronDownIcon } from '../icon';
import {
    MenuContent,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
} from '../menu';

/**
 * The strip under a list: which entries are on screen, an optional switch for how many there
 * are per page, and the two arrows. It only reports what a reader asked for (`update:page`,
 * `update:perPage`); fetching, and holding the page, are the parent's.
 *
 * AT ITS EDGES it says nothing false, and each of these is asserted rather than assumed:
 *   - **no entries** reads as page 1 of 1 with "0 entries" and both arrows disabled (a parent
 *     that has not heard from the server yet passes `lastPage: 0`, which is the same case);
 *   - **exactly one page** keeps its whole range and has nowhere to go;
 *   - **a page past the last one** (a filter narrowed the result while the parent still held
 *     page 7 of what is now 2) is shown as the last page, with that page's range, and the
 *     arrows step from the page it shows. When the inputs change while the pager is on screen
 *     and the result is not empty, it also asks the parent for that page, once
 *     (`update:page`). It never emits on mount, because a parent that has not heard from the
 *     server yet passes a placeholder `lastPage` beside a page restored from the address; and
 *     never for `total: 0`, which cannot be told from "not loaded yet".
 *     **It announces the clamp only when the inputs agree with each other**
 *     (`lastPage === ceil(total / perPage)`). A parent that writes `total` a tick before
 *     `lastPage` passes through a contradictory state, and acting on it would overwrite a
 *     restored page; the check is what makes that harmless, so it is not redundant. A parent
 *     whose `lastPage` legitimately differs from the arithmetic never hears the clamp. A parent that clamps
 *     its own page makes the shown page equal the held one, so nothing loops.
 *
 * THE SIZE SWITCH is a dropdown of radio rows, composed from the `../menu` family
 * (the first consumer of `MenuRadioItem`, and of its `indicator-icon` slot). It opens above
 * its button, aligned to its start, and is `min-w-40` rather than the menu's 256px default: a
 * short list of short numbers. "Show all" sits below a separator and does not take effect on
 * its own: it asks first through `ConfirmDialog` (the load is five hundred rows), and the
 * switch keeps showing the previous size until the answer is yes. What the switch shows is
 * always what the list is really using (`perPage`, `showAll`), never the last thing picked, so
 * a reload that failed does not leave the pager claiming a size the list does not have.
 *
 * KEYBOARD. The button opens the menu with ArrowDown, Enter or Space; arrows move between rows
 * and stop at the ends (the menu is a listbox shape, not a wrapping radio group); **only
 * Enter, Space or a click chooses**, so walking the rows commits nothing; Escape closes it and
 * focus returns to the button. `Pagination.test.ts` drives those rather than assuming them.
 *
 * AND IT DIVERGES on one thing the split button and row actions state the opposite of in their
 * own docblocks: this menu is `:modal="false"`, the only one in `packages/vue/src`. A modal menu
 * locks the body (`overflow: hidden`, `pointer-events: none`) and marks everything outside the
 * panel `aria-hidden`, so Tab is held inside it. This one does none of that: the page behind
 * the panel stays live, announced and tabbable, and **Tab leaves the menu** rather than cycling
 * inside it.
 *
 * Why it is `false` is not recorded anywhere, here or in the port it came from, and nothing
 * depends on it: making the menu modal fails exactly one case in `Pagination.test.ts` and that
 * is the case written to pin this paragraph. So this is a divergence described rather than
 * justified — the prop is a decision still open, not a constraint. Whoever closes it should
 * know that the case which reads like its guard, the pointer-events one under "show all", is
 * about the **dialog**'s lock and stays green either way.
 *
 * COLOUR. Nothing here names a ramp rung. The arrows and the size button are `Button`'s
 * `outline` variant, so their focus ring, disabled fade and hover are the recipe's own. The
 * menu is `--popover` (see `menu/menuClasses.ts`).
 *
 * COPY comes from the label contract: `pagerRange`, `pagerEmpty`, `pagerPerPage`,
 * `pagerPerPageName`, `pagerShowAll*`, `pagerPage`, `pagerPrevious` and `pagerNext`.
 * `pageLabel` replaces the position text with a function when a sentence needs more than a
 * template.
 *
 * GLYPHS are named slots (ADR 0013): `trigger-icon` on the size button, `previous-icon` and
 * `next-icon` on the arrows. The arrows default to the characters ‹ and ›, which are text, not
 * an SVG, and are hidden from assistive technology: the buttons are named by `aria-label`.
 *
 * YOUR OWN SIZES. `pageSizes` replaces the offered list: positive integers only, each once, in the
 * order given, with "Show all" below its separator as always (an empty list offers only that). On
 * every path the button shows the real `perPage` even when it is not in the list, and then no
 * row is ticked; a pick is reported as the size given. The component is generic over the sizes, so
 * the size event carries the caller's own type. Without `pageSizes` the list is
 * `PAGE_SIZE_OPTIONS` and every type is as before.
 *
 * `rangeLabel` replaces the range text in every state: it is called with the shown range and the
 * total, and with `(0, 0, 0)` for an empty list.
 *
 * PAGE BUTTONS (`pageButtons`). The page text between the arrows becomes a row of numbered
 * page buttons, the pager's own `xs` outline buttons, in seven places at most (`pageButtons` in
 * core: the first, the last, the current page and one on each side, an ellipsis for two or more
 * pages left out, the five first or last near an end). The arrows and the row are a `nav` named
 * by `pagerPages`; each button is named by `pagerPageButton`. The current page carries
 * `aria-current="page"`, stays focusable, and is drawn with the chosen edge (`--primary`, a 1px
 * border and a 1px inset ring) at weight 700; a press on it asks for nothing, a press on another
 * page asks for it (`update:page`) once. The ellipses are `aria-hidden`. After a press the focus
 * stays on the pressed number once the row re-renders, and is put back there if it fell to the
 * document; a press the parent does not answer by the next task is forgotten, so a later change
 * of page never pulls the focus to it. The pager's root is then a size container: below
 * `PAGE_ROW_MIN` (30rem) the row folds to the page text, the same words as without the prop but
 * between the arrows, inside the `nav`, and in `--foreground` rather than the strip's muted ink.
 * The 30rem is read off the whole pager (the range, the size switch and the row), and a size
 * container has no width of its own, so a pager with the prop needs a parent that gives it one:
 * as a flex item beside other content it shrinks to nothing and stays folded.
 *
 * Test ids are fixed (`page-range`, `page-prev`, `page-next`, `page-size-select`,
 * `page-size-option-{size|all}`, `page-limit-hint`, `page-show-all-dialog`), because the family
 * is one fixed shape; `data-testid` and `class` given to `Pagination` itself reach its root.
 */
const props = withDefaults(
    defineProps<
        {
            /**
             * The page the list holds, counted from 1; a page past the last one is shown as the last.
             */
            currentPage: number;
            /** The number of the last page; `0` before anything has loaded reads as page 1 of 1. */
            lastPage: number;
            /** How many entries the whole list has, across every page. */
            total: number;
            /** How many entries one page holds. */
            perPage: number;
            /** Replaces the position text; receives the shown page and the clamped last page. */
            pageLabel?: (current: number, last: number) => string;
            /** Shows the page-size switch; list views opt in. */
            pageSizeSwitch?: boolean;
            /** True while the list shows all entries (up to the cap): the switch reads "All". */
            showAll?: boolean;
            /**
             * The sizes the switch offers, in order; positive integers only, each once. Defaults to
             * `PAGE_SIZE_OPTIONS`.
             */
            pageSizes?: readonly S[];
            /**
             * Replaces the range text: receives the first and the last entry shown and the total, and
             * `(0, 0, 0)` for an empty list.
             */
            rangeLabel?: (from: number, to: number, total: number) => string;
            /** Replaces the page text with a row of numbered page buttons, folded on a narrow pager. */
            pageButtons?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        pageButtons: false,
        pageLabel: undefined,
        pageSizeSwitch: false,
        showAll: false,
        pageSizes: undefined,
        rangeLabel: undefined,
    },
);

const emit = defineEmits<{
    /**
     * The page a reader asked for; or, when there are entries, the inputs agree and the held
     * page is out of range, the nearest page there is (never on mount).
     */
    (e: 'update:page', page: number): void;
    /**
     * The page size a reader chose. The list resets to page 1 itself; the pager never also emits
     * `update:page`.
     */
    (e: 'update:perPage', choice: S | 'all'): void;
}>();

defineSlots<{
    /** The glyph on the size button. Defaults to the package's own chevron. */
    'trigger-icon'?: () => unknown;
    /** The glyph on the previous-page arrow. Defaults to the character ‹. */
    'previous-icon'?: () => unknown;
    /** The glyph on the next-page arrow. Defaults to the character ›. */
    'next-icon'?: () => unknown;
}>();

const labels = useFamilyLabels(PAGINATION_LABELS);

/** There is always a last page, even for an empty result: "page 1 of 1", never "0 / 0". */
const last = computed(() => Math.max(1, props.lastPage));
/** The page shown: never below the first, never past the last, whatever the parent holds. */
const current = computed(() => Math.min(Math.max(1, props.currentPage), last.value));

/**
 * Whether the four inputs describe one result: `lastPage` is what `total` and `perPage` work
 * out to. A store that writes them one at a time passes through states that contradict each
 * other (312 entries at 25 a page, one page), and a clamp decided on those would overwrite a
 * page restored from the address with 1. A page size of 0 divides to Infinity and agrees with
 * nothing, which is deliberate: silent. A parent whose `lastPage` legitimately differs from
 * the arithmetic (a server-capped count) is silent too, which is the behaviour of a pager that
 * never emitted.
 */
const agree = computed(() => props.lastPage === Math.ceil(props.total / props.perPage));

// Ask the parent for the page this pager shows when a change of inputs left them apart. Not
// immediate (no emit on mount), and not for an empty total (see the docblock).
watch(
    () => [props.currentPage, props.lastPage, props.total, props.perPage],
    () => {
        if (props.total > 0 && agree.value && current.value !== props.currentPage) {
            emit('update:page', current.value);
        }
    },
);

const isFirst = computed(() => current.value <= 1);
const isLast = computed(() => current.value >= last.value);

const pageText = computed(() =>
    props.pageLabel !== undefined
        ? props.pageLabel(current.value, last.value)
        : formatLabel(labels.value.pagerPage, { current: current.value, last: last.value }),
);

const rangeText = computed(() => {
    if (props.total === 0) {
        return props.rangeLabel !== undefined ? props.rangeLabel(0, 0, 0) : labels.value.pagerEmpty;
    }
    const from = (current.value - 1) * props.perPage + 1;
    const to = Math.min(current.value * props.perPage, props.total);
    if (props.rangeLabel !== undefined) {
        return props.rangeLabel(from, to, props.total);
    }

    return formatLabel(labels.value.pagerRange, { from, to, total: props.total });
});

const showLimitHint = computed(() => props.showAll && props.total > SHOW_ALL_LIMIT);

/**
 * The sizes on offer: the caller's, as positive integers each once in the order given, or the
 * package's list.
 */
const offered = computed<readonly number[]>(() => {
    if (props.pageSizes === undefined) {
        return PAGE_SIZE_OPTIONS;
    }
    const out: number[] = [];
    for (const size of props.pageSizes) {
        if (Number.isInteger(size) && size > 0 && !out.includes(size)) {
            out.push(size);
        }
    }
    return out;
});

/**
 * The size the switch names: the real `perPage`, offered or not. A size outside the list ticks no
 * row, so every listed size, the default one included, can be picked from it. A `perPage` that is
 * no size at all (0, negative, `NaN`, a fraction: a list whose meta has not arrived) reads as the
 * default size, as every such value always has.
 */
const shownSize = computed<number>(() =>
    Number.isInteger(props.perPage) && props.perPage > 0
        ? props.perPage
        : asPageSize(props.perPage),
);

/** Always what the list is really using (the props), never the last thing picked. */
const selected = computed<string>(() => (props.showAll ? 'all' : String(shownSize.value)));

const selectedLabel = computed(() =>
    props.showAll
        ? labels.value.pagerShowAllActive
        : formatLabel(labels.value.pagerPerPage, { size: shownSize.value }),
);

const confirmOpen = ref(false);

/** Runs on an explicit pick only (click, or Enter/Space on a row), never on arrow keys. */
function pick(value: string): void {
    if (value === selected.value) {
        return;
    }
    if (value === 'all') {
        // The choice only counts once confirmed; until then the previous size stays shown.
        confirmOpen.value = true;

        return;
    }
    // An offered size is reported as given; the package's own list keeps its coercion.
    emit(
        'update:perPage',
        props.pageSizes !== undefined ? (Number(value) as S) : (asPageSize(Number(value)) as S),
    );
}

// PAGE BUTTONS. The container width below which the row folds to the page text is
// `PAGE_ROW_MIN`, 30rem: written into the two class strings, because Tailwind compiles only a
// class it can read whole. The current page's edge is the chosen edge of a choice card: a 1px
// `--primary` border (restated for dark, where the outline variant's `dark:border-input` would
// win) and a 1px inset ring, 2px in all, with no shift of layout.
const PAGE_ROW = 'hidden items-center gap-1 @min-[30rem]:flex';
const PAGE_FOLD = 'text-foreground px-1 @min-[30rem]:hidden';
const PAGE_BUTTON = 'text-foreground min-w-6 px-1.5 tabular-nums';
const PAGE_CURRENT = 'border-primary dark:border-primary inset-ring-1 inset-ring-primary font-bold';
const PAGE_GAP = 'text-muted-foreground inline-grid min-w-4 place-items-center';

const places = computed(() => (props.pageButtons ? pagePlaces(current.value, last.value) : []));

function pageName(page: number): string {
    return formatLabel(labels.value.pagerPageButton, { page });
}

const rootEl = ref<HTMLElement | null>(null);
// The number last pressed, kept until the row has re-rendered with it.
let pressed: number | null = null;

function goTo(page: number): void {
    if (page === current.value) {
        return;
    }
    pressed = page;
    emit('update:page', page);
    // A parent that answers changes the page before the next task; one that declines leaves the
    // press here, where a later change of page would act on it.
    setTimeout(() => {
        if (pressed === page) {
            pressed = null;
        }
    }, 0);
}

// The focus stays on the pressed number: the row is keyed by page, so the button is kept, and
// if the focus fell to the document meanwhile it is put back on that number, or the nearest one.
watch(current, async () => {
    const want = pressed;
    pressed = null;
    if (want === null) {
        return;
    }
    await nextTick();
    const active = document.activeElement;
    if (active !== null && active !== document.body) {
        return;
    }
    const buttons = Array.from(rootEl.value?.querySelectorAll<HTMLElement>('[data-page]') ?? []);
    const nearest = buttons.reduce<HTMLElement | undefined>((best, el) => {
        const d = Math.abs(Number(el.dataset.page) - want);
        return best === undefined || d < Math.abs(Number(best.dataset.page) - want) ? el : best;
    }, undefined);
    nearest?.focus();
});

// The arrows and the row of a pager with page buttons sit in one `nav`; without them the arrows
// are drawn where they always were.
const PagesFrame: FunctionalComponent<{ on: boolean; label: string }> = (frame, { slots }) =>
    frame.on
        ? h(
              'nav',
              { 'aria-label': frame.label, class: 'ml-auto flex items-center gap-1' },
              slots.default?.(),
          )
        : slots.default?.();
PagesFrame.props = ['on', 'label'];

function confirmShowAll(): void {
    confirmOpen.value = false;
    emit('update:perPage', 'all');
}
</script>

<template>
    <div
        ref="rootEl"
        data-slot="pagination"
        :class="
            cn(
                'text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs',
                pageButtons && '@container',
            )
        "
    >
        <p
            v-if="showLimitHint"
            data-testid="page-limit-hint"
            class="border-border bg-muted/40 rounded-md border px-2 py-1"
        >
            {{ labels.pagerShowAllHint }}
        </p>
        <div class="flex items-center gap-2.5">
            <span data-testid="page-range">{{ rangeText }}</span>
            <MenuRoot v-if="pageSizeSwitch" :modal="false">
                <MenuTrigger as-child>
                    <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        data-testid="page-size-select"
                        :aria-label="`${labels.pagerPerPageName}: ${selectedLabel}`"
                        :data-value="selected"
                        class="text-foreground"
                    >
                        {{ selectedLabel }}
                        <slot name="trigger-icon">
                            <ChevronDownIcon class="size-3" />
                        </slot>
                    </Button>
                </MenuTrigger>
                <MenuContent align="start" side="top" class="min-w-40">
                    <!-- The group's model only draws the tick from the props; choosing is each
                         row's `select`, so a pick is reported and never applied here. -->
                    <MenuRadioGroup :model-value="selected">
                        <MenuRadioItem
                            v-for="size in offered"
                            :key="size"
                            :value="String(size)"
                            :data-testid="`page-size-option-${size}`"
                            @select="pick(String(size))"
                        >
                            {{ formatLabel(labels.pagerPerPage, { size }) }}
                        </MenuRadioItem>
                        <MenuSeparator v-if="offered.length > 0" />
                        <MenuRadioItem
                            value="all"
                            data-testid="page-size-option-all"
                            @select="pick('all')"
                        >
                            {{ labels.pagerShowAll }}
                        </MenuRadioItem>
                    </MenuRadioGroup>
                </MenuContent>
            </MenuRoot>
            <PagesFrame :on="pageButtons" :label="labels.pagerPages">
                <span v-if="!pageButtons" class="ml-auto">{{ pageText }}</span>
                <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    data-testid="page-prev"
                    :aria-label="labels.pagerPrevious"
                    :disabled="isFirst"
                    class="text-foreground"
                    @click="emit('update:page', current - 1)"
                >
                    <slot name="previous-icon"><span aria-hidden="true">‹</span></slot>
                </Button>
                <template v-if="pageButtons">
                    <span data-slot="pagination-fold" :class="PAGE_FOLD">{{ pageText }}</span>
                    <span data-slot="pagination-pages" :class="PAGE_ROW">
                        <template
                            v-for="place in places"
                            :key="place.kind === 'page' ? place.page : place.key"
                        >
                            <Button
                                v-if="place.kind === 'page'"
                                type="button"
                                variant="outline"
                                size="xs"
                                :data-page="place.page"
                                :aria-label="pageName(place.page)"
                                :aria-current="place.page === current ? 'page' : undefined"
                                :class="cn(PAGE_BUTTON, place.page === current && PAGE_CURRENT)"
                                @click="goTo(place.page)"
                            >
                                {{ place.page }}
                            </Button>
                            <span v-else aria-hidden="true" :class="PAGE_GAP">…</span>
                        </template>
                    </span>
                </template>
                <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    data-testid="page-next"
                    :aria-label="labels.pagerNext"
                    :disabled="isLast"
                    class="text-foreground"
                    @click="emit('update:page', current + 1)"
                >
                    <slot name="next-icon"><span aria-hidden="true">›</span></slot>
                </Button>
            </PagesFrame>
        </div>
        <ConfirmDialog
            v-if="pageSizeSwitch"
            v-model:open="confirmOpen"
            data-testid="page-show-all-dialog"
            :title="labels.pagerShowAllTitle"
            :description="labels.pagerShowAllText"
            :confirm-label="labels.pagerShowAllConfirm"
            :cancel-label="labels.pagerShowAllCancel"
            @confirm="confirmShowAll"
        />
    </div>
</template>
