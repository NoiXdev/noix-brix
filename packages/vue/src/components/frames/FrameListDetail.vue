<script setup lang="ts">
/**
 * A list pane beside a detail pane (stage 10's approved page): the frame of an inbox, a queue or
 * a list of records, where choosing a row shows it beside the list and a phone shows one at a
 * time.
 *
 * **The panes** are flush, parted by a 1px `--border` rule, and each is a named `<section>`: the
 * list by `listLabel`, which it needs, and the detail by `detailLabel` while an item is `open`,
 * by the empty state's title while the built-in empty state is drawn, and otherwise by the label
 * contract's "Details", so it is a region in every state. Each pane has a head that holds still
 * (`list-head`, `detail-head`), a body that is the pane's only scroller (`list`, `detail`) and a
 * foot (`list-foot`, `detail-foot`, a composer or a count); a head or a foot whose slot renders
 * nothing draws no element. The frame draws no `main`: it sits inside the page's own. It takes
 * the height it is given (`h-full`) and the width (`w-full`, so it keeps it as a flex item too),
 * so in `FrameSidebar` it goes in a frame with `fill`; under a frame scrolled as a document it
 * takes the viewport less the bar and sticks under the bar.
 *
 * **The rows are the caller's**, and the list body clips: a full-width row in it takes the inset
 * focus ring, as the data table's activatable row does (its `ROW_FOCUS_RING`, the recipe's
 * seventh exception), because an outset ring would be cut at the pane's edge; the list body pays
 * no 4px of ring room, so any other control in it is the caller's to inset. The detail body is
 * padded past the 4px an outset ring needs, so the controls in it keep the ordinary recipe. The frame clips at its own edge (`overflow-hidden`), so an overlay
 * anchored in a pane rather than portalled is clipped.
 *
 * **The width of the list** is a named size, `listSize`: `sm` 280px, `md` 340px (the default) or
 * `lg` 400px. `resizable` draws a separator between the panes (`role="separator"`, one tab stop,
 * named "Resize the list" and valued in pixels): the pointer drags it (core's pointer engine;
 * Escape puts the width back, a double click puts back the size), ArrowLeft and ArrowRight move it
 * by 16px (with Shift 64px) in the reading direction, Home and End go to the ends; a key pressed
 * with Alt, Ctrl or Meta is left to the browser. The width is
 * `v-model:list-width`, clamped to 240-480px and to what leaves the detail 360px of the frame, and
 * written on every key and at the end of a drag; storing it is the caller's. A width the frame
 * has narrowed under is drawn clamped and not written back, and a double click writes the size
 * whenever the stored width is another, clamped or not. Without `resizable`, `listWidth` is not
 * read.
 *
 * **Below `stackBelow`** (a name of core's `BREAKPOINTS`, `md` by default) of the frame's own
 * width, a container query and not the window, the frame is one column: the list while nothing
 * is open, the detail while an item is. The pane not shown stays mounted, `invisible` and out of
 * the flow, so it keeps its scroll and its state, and it is neither read, reached by Tab nor hit
 * by a pointer; once the frame has measured itself after mount it is also `inert`, so a child the
 * caller makes `visible` cannot take focus or a press either (painting it is still the caller's
 * to avoid). The detail's head then draws a back control above the caller's row, in
 * `PageHeader`'s back look: a link to `backTo` through the application's link door, or a button
 * that emits `back` without `backTo`, and also with a `backTo` the door cannot draw a link for (a
 * route object with no way to an address), so the stacked detail always has its way out. Its words are `backLabel`, else `listLabel`. The server
 * writes one markup for every width and the browser lays it out; nothing differs at hydration.
 *
 * **Focus** moves only in a stacked frame, only when the shown pane changes, never on the first
 * render, and only while focus is in the frame or nowhere: opening an item moves it to the back
 * control, closing it moves it to the list element that last held it, else the list's current or
 * selected row, else the list pane. Narrowing to one column with an item open and focus in the
 * list, or on the page when this frame held it last, moves it to the back control; widening with
 * focus on the back control moves it to the detail pane. A move a width change makes scrolls
 * nothing, and the frame's first layout (its first width above 0) moves nothing. A wide frame with an item open draws a skip link ("Skip to
 * the details") as the list pane's first stop, visually hidden until it takes focus.
 *
 * **The empty detail**, beside a list with nothing open, is `EmptyState` at `block` with an `h2`
 * title, `emptyTitle` and `emptyText` (else the label contract's words), and the `empty` slot
 * replaces it. None is drawn while `listBusy` is set or with `emptyHidden` (an empty or failed
 * list). `listBusy` and `detailBusy` set `aria-busy` on their pane; the skeletons are the
 * caller's. `detailScrollKey` scrolls the detail body to the top when it changes.
 *
 * Exposed: `list` and `detail` (the two body elements), `focusList()` and `focusDetail()`. `class`
 * and the attributes land on the root.
 *
 * @slot list-head - - The list pane's head: a search, a filter, a count.
 * @slot list - - The list pane's body: the rows.
 * @slot list-foot - - The list pane's foot.
 * @slot detail-head - - The detail pane's head row: the item's heading and its actions.
 * @slot detail - - The detail pane's body, drawn while an item is open.
 * @slot detail-foot - - The detail pane's foot, drawn while an item is open: a composer.
 * @slot empty - - The detail while nothing is open, in place of the empty state.
 */
import {
    BREAKPOINTS,
    clampFrameListWidth,
    FRAME_LIST_SIZES,
    FRAMES_LABELS,
    frameListBounds,
    frameSeparatorDrag,
    frameSeparatorStep,
    type BreakpointName,
    type DragState,
    type FrameListSize,
    type LinkTarget,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useSlots, watch } from 'vue';
import { cn } from '../../lib/cn';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { useLinkDoor } from '../../lib/routerLink';
import { hasContent } from '../../lib/slotContent';
import EmptyState from '../empty-state/EmptyState.vue';
import {
    BACK,
    BACK_CARET,
    DETAIL_BODY,
    DETAIL_BODY_EMPTY,
    DETAIL_HEAD,
    DETAIL_HEAD_ROW,
    DETAIL_PANE,
    LIST_BODY,
    LIST_DETAIL_ROOT,
    LIST_PANE,
    LIST_PANE_RULE,
    PANE_FOOT,
    PANE_HEAD,
    SEPARATOR,
    SEPARATOR_GRIP,
    SKIP,
    STACK,
} from './listDetailClasses';

const props = withDefaults(
    defineProps<
        {
            /** An item is open: the detail is drawn, and a stacked frame shows it instead of the list. */
            open?: boolean;
            /** The list pane's accessible name. */
            listLabel: string;
            /** The detail pane's accessible name while an item is open. */
            detailLabel?: string;
            /** The list's width: 280, 340 or 400px; the start and the reset of a resizable frame. */
            listSize?: FrameListSize;
            /** Draws the separator that resizes the list. */
            resizable?: boolean;
            /** Below this width of the frame itself, one column. */
            stackBelow?: BreakpointName;
            /**
             * The back control's destination, through the link door. Without it, or when the door
             * can draw no link for it, the control is a button that emits `back`.
             */
            backTo?: LinkTarget;
            /** The back control's words; `listLabel` by default. */
            backLabel?: string;
            /** A value whose change scrolls the detail body to the top: the open item's id. */
            detailScrollKey?: unknown;
            /** The empty detail's title, in place of the label contract's. */
            emptyTitle?: string;
            /** The empty detail's text, in place of the label contract's. */
            emptyText?: string;
            /** Draws no empty detail: for an empty or a failed list. */
            emptyHidden?: boolean;
            /** The list is loading: `aria-busy` on its pane, and no empty detail. */
            listBusy?: boolean;
            /** The detail is loading: `aria-busy` on its pane. */
            detailBusy?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        open: false,
        detailLabel: undefined,
        listSize: 'md',
        resizable: false,
        stackBelow: 'md',
        backTo: undefined,
        backLabel: undefined,
        detailScrollKey: undefined,
        emptyTitle: undefined,
        emptyText: undefined,
        emptyHidden: false,
        listBusy: false,
        detailBusy: false,
    },
);

const emit = defineEmits<{
    /** The back control was pressed and there is no `backTo`. */
    back: [event: MouseEvent];
}>();

/** The list's width in pixels, with `resizable`. Written per key and at the end of a drag. */
const listWidth = defineModel<number>('listWidth');

defineSlots<{
    'list-head'?: () => unknown;
    list?: () => unknown;
    'list-foot'?: () => unknown;
    'detail-head'?: () => unknown;
    detail?: () => unknown;
    'detail-foot'?: () => unknown;
    empty?: () => unknown;
}>();

const slots = useSlots();
const labels = useFamilyLabels(FRAMES_LABELS);
const door = useLinkDoor();
const id = useId();
const listId = `${id}-list`;
const detailId = `${id}-detail`;

const root = ref<HTMLElement | null>(null);
const listPane = ref<HTMLElement | null>(null);
const detailPane = ref<HTMLElement | null>(null);
const listBody = ref<HTMLElement | null>(null);
const detailBody = ref<HTMLElement | null>(null);
const separator = ref<HTMLElement | null>(null);

/** The frame's own width, known after mount; unknown while rendering, on a server too. */
const frameWidth = ref<number | undefined>(undefined);
const stacked = ref(false);
/** The width a drag is drawing, until it ends. */
const dragWidth = ref<number | null>(null);
let dragStart = 0;

const stack = computed(() => STACK[props.stackBelow]);
const bounds = computed(() => frameListBounds(frameWidth.value));
const sizeWidth = computed(() => FRAME_LIST_SIZES[props.listSize]);
const width = computed(() =>
    props.resizable
        ? clampFrameListWidth(
              dragWidth.value ?? listWidth.value ?? sizeWidth.value,
              frameWidth.value,
          )
        : sizeWidth.value,
);

const emptyTitleText = computed(() =>
    props.emptyTitle?.trim() ? props.emptyTitle : labels.value.frameListDetailEmptyTitle,
);
const emptyTextText = computed(() =>
    props.emptyText?.trim() ? props.emptyText : labels.value.frameListDetailEmptyText,
);
const showEmpty = computed(() => !props.open && !props.emptyHidden && !props.listBusy);
const detailName = computed(() => {
    if (props.open) {
        return props.detailLabel?.trim() ? props.detailLabel : labels.value.frameListDetailDetails;
    }
    if (showEmpty.value && !hasContent(slots.empty)) return emptyTitleText.value;
    return labels.value.frameListDetailDetails;
});

const backLink = computed(() => {
    if (props.backTo === undefined) return null;
    return door(props.backTo) ?? null;
});
const backWords = computed(() => (props.backLabel?.trim() ? props.backLabel : props.listLabel));

/** Writes a width the reader asked for; one equal to the width drawn writes nothing. */
function setWidth(next: number): void {
    if (next === width.value) return;
    listWidth.value = next;
}

function direction(): 'ltr' | 'rtl' {
    const element = root.value;
    if (element === null) return 'ltr';
    return getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr';
}

function onSeparatorKey(event: KeyboardEvent): void {
    const next = frameSeparatorStep(event, width.value, bounds.value, direction());
    if (next === null) return;
    event.preventDefault();
    setWidth(next);
}

/** Puts back the size: written whenever the stored width is another, even one drawn clamped. */
function onSeparatorDoubleClick(): void {
    if ((listWidth.value ?? sizeWidth.value) === sizeWidth.value) return;
    listWidth.value = sizeWidth.value;
}

// The engine guards the separator, not the root: the root is where a consumer's listeners land,
// and the guard's own would stand beside them there.
const drag = usePointerDrag(separator, {
    containers: () =>
        root.value === null
            ? []
            : [
                  {
                      id: 'frame',
                      element: root.value,
                      flow: 'horizontal',
                      items:
                          separator.value === null
                              ? []
                              : [{ id: 'separator', element: separator.value }],
                  },
              ],
    axis: 'x',
    reach: Number.POSITIVE_INFINITY,
    cursor: 'col-resize',
    scrollerOf: () => null,
    onChange(state: DragState, previous: DragState) {
        if (state.phase === 'dragging' && previous.phase !== 'dragging') dragStart = width.value;
        if (state.phase === 'dragging') {
            dragWidth.value = frameSeparatorDrag(
                dragStart,
                state.translate.x,
                bounds.value,
                direction(),
            );
        }
    },
    onDrop() {
        const next = dragWidth.value;
        dragWidth.value = null;
        if (next !== null) setWidth(next);
    },
    onCancel() {
        dragWidth.value = null;
    },
});
const dragging = computed(() => drag.state.value.phase === 'dragging');

function onSeparatorDown(event: PointerEvent): void {
    drag.press(event, 'separator');
}

/** The list element that last held focus, for the way back into the list. */
let lastInList: HTMLElement | null = null;
function onListFocus(event: FocusEvent): void {
    if (event.target instanceof HTMLElement) lastInList = event.target;
}

/** Focus is in the frame or nowhere, so moving it steals nothing. */
function focusIsOurs(): boolean {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    return active === null || active === document.body || (root.value?.contains(active) ?? false);
}

/** A move a layout change makes scrolls nothing: the reader did not ask for it. */
const QUIET: FocusOptions = { preventScroll: true };

function focusTo(target: HTMLElement | null, options?: FocusOptions): boolean {
    if (target === null || !target.isConnected) return false;
    target.focus(options);
    return document.activeElement === target;
}

function focusListWith(options?: FocusOptions): void {
    const pane = listPane.value;
    if (pane === null) return;
    if (lastInList !== null && pane.contains(lastInList) && focusTo(lastInList, options)) return;
    const current = pane.querySelector<HTMLElement>(
        '[data-slot="frame-pane-body"] :is([aria-current]:not([aria-current="false"]), [aria-selected="true"])',
    );
    if (current && focusTo(current, options)) return;
    focusTo(pane, options);
}

function focusList(): void {
    focusListWith();
}

function focusDetail(): void {
    focusTo(detailPane.value);
}

/**
 * The last element to take focus on the page was in this frame. Focus on the page then fell
 * from the frame (a row the swap hid), so a layout change may put it back; otherwise focus on
 * the page is the reader's, and a resize leaves it there.
 */
let focusedHere = false;
function onDocumentFocus(event: FocusEvent): void {
    focusedHere = event.target instanceof Node && (root.value?.contains(event.target) ?? false);
}

function onSkip(event: MouseEvent): void {
    event.preventDefault();
    focusDetail();
}

const BACK_SELECTOR = '[data-slot="frame-list-detail-back"]';

async function focusBack(options?: FocusOptions): Promise<void> {
    await nextTick();
    // Queried, so that a link door's component that keeps its element to itself is found too.
    focusTo(detailPane.value?.querySelector<HTMLElement>(BACK_SELECTOR) ?? null, options);
}

// After the update, as the React frame reads it (a layout effect): a focused element the update
// removed counts as nowhere, in both packages.
watch(
    () => props.open,
    async (open) => {
        if (!stacked.value || !focusIsOurs()) return;
        if (open) {
            await focusBack();
        } else {
            focusList();
        }
    },
    { flush: 'post' },
);

watch(
    () => props.detailScrollKey,
    () => {
        if (detailBody.value !== null) detailBody.value.scrollTop = 0;
    },
);

let observer: ResizeObserver | null = null;
let measured = false;
function measure(): void {
    const element = root.value;
    if (element === null) return;
    // The content box, which is what the container query reads: a caller's padding or border on
    // the root is not the frame's width.
    const style = getComputedStyle(element);
    const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const next = element.clientWidth - padding;
    frameWidth.value = next > 0 ? next : undefined;
    const was = stacked.value;
    stacked.value = next > 0 && next < BREAKPOINTS[props.stackBelow];
    // A frame not laid out (in a hidden ancestor) has no width to change from or to.
    if (next <= 0) return;
    // The first layout is not a change: it moves nothing.
    const first = !measured;
    measured = true;
    if (first || was === stacked.value) return;
    const active = document.activeElement;
    // Focus on the page counts as the frame's only when the frame held it last.
    const fell = (active === null || active === document.body) && focusedHere;
    if (stacked.value && props.open) {
        // The list is about to be hidden under the focus it holds.
        if (fell || (active !== null && listPane.value?.contains(active))) void focusBack(QUIET);
    } else if (stacked.value && !props.open) {
        // The detail (an empty state the caller drew, say) is about to be hidden under it.
        if (active !== null && detailPane.value?.contains(active)) {
            void nextTick(() => focusListWith(QUIET));
        }
    } else if (!stacked.value && active !== null && active.matches(BACK_SELECTOR)) {
        // The back control is drawn only stacked: focus on it would fall to the page.
        void nextTick(() => focusTo(detailPane.value, QUIET));
    }
}
onMounted(() => {
    document.addEventListener('focusin', onDocumentFocus, true);
    measure();
    if (typeof ResizeObserver !== 'undefined' && root.value !== null) {
        observer = new ResizeObserver(measure);
        observer.observe(root.value);
    }
});
watch(() => props.stackBelow, measure);
onBeforeUnmount(() => {
    document.removeEventListener('focusin', onDocumentFocus, true);
    observer?.disconnect();
    observer = null;
});

defineExpose({ list: listBody, detail: detailBody, focusList, focusDetail });
</script>

<template>
    <div
        ref="root"
        data-slot="frame-list-detail"
        :class="cn(LIST_DETAIL_ROOT, props.class)"
        :style="{ '--frame-list-width': `${width}px` }"
    >
        <section
            :id="listId"
            ref="listPane"
            data-slot="frame-list"
            tabindex="-1"
            :aria-label="listLabel"
            :aria-busy="listBusy ? 'true' : undefined"
            :inert="stacked && open ? true : undefined"
            :class="cn(LIST_PANE, !resizable && LIST_PANE_RULE, open ? stack.hidden : stack.alone)"
            @focusin="onListFocus"
        >
            <a
                v-if="open"
                data-slot="frame-list-detail-skip"
                :href="`#${detailId}`"
                :class="cn(SKIP, stack.wide)"
                @click="onSkip"
                >{{ labels.frameListDetailSkip }}</a
            >
            <div
                v-if="hasContent(slots['list-head'])"
                data-slot="frame-pane-head"
                :class="PANE_HEAD"
            >
                <slot name="list-head" />
            </div>
            <div ref="listBody" data-slot="frame-pane-body" :class="LIST_BODY">
                <slot name="list" />
            </div>
            <div
                v-if="hasContent(slots['list-foot'])"
                data-slot="frame-pane-foot"
                :class="PANE_FOOT"
            >
                <slot name="list-foot" />
            </div>
        </section>
        <div
            v-if="resizable"
            ref="separator"
            data-slot="frame-list-detail-separator"
            role="separator"
            tabindex="0"
            aria-orientation="vertical"
            :aria-label="labels.frameListDetailResize"
            :aria-controls="listId"
            :aria-valuenow="width"
            :aria-valuemin="bounds.min"
            :aria-valuemax="bounds.max"
            :data-dragging="dragging ? '' : undefined"
            :class="cn(SEPARATOR, stack.wide)"
            @keydown="onSeparatorKey"
            @pointerdown="onSeparatorDown"
            @dblclick="onSeparatorDoubleClick"
        >
            <span :class="SEPARATOR_GRIP" />
        </div>
        <section
            :id="detailId"
            ref="detailPane"
            data-slot="frame-detail"
            tabindex="-1"
            :aria-label="detailName"
            :aria-busy="detailBusy ? 'true' : undefined"
            :inert="stacked && !open ? true : undefined"
            :class="cn(DETAIL_PANE, !open && stack.hidden)"
        >
            <template v-if="open">
                <div
                    data-slot="frame-pane-head"
                    :class="cn(DETAIL_HEAD, !hasContent(slots['detail-head']) && stack.stacked)"
                >
                    <component
                        :is="backLink.is"
                        v-if="backLink"
                        v-bind="{ ...backLink.bind, ...backLink.on }"
                        data-slot="frame-list-detail-back"
                        :class="cn(BACK, stack.stacked)"
                        ><CaretGlyph direction="left" :class="BACK_CARET" />{{
                            backWords
                        }}</component
                    >
                    <button
                        v-else
                        type="button"
                        data-slot="frame-list-detail-back"
                        :class="cn(BACK, stack.stacked)"
                        @click="emit('back', $event)"
                    >
                        <CaretGlyph direction="left" :class="BACK_CARET" />{{ backWords }}
                    </button>
                    <div v-if="hasContent(slots['detail-head'])" :class="DETAIL_HEAD_ROW">
                        <slot name="detail-head" />
                    </div>
                </div>
                <div ref="detailBody" data-slot="frame-pane-body" :class="DETAIL_BODY">
                    <slot name="detail" />
                </div>
                <div
                    v-if="hasContent(slots['detail-foot'])"
                    data-slot="frame-pane-foot"
                    :class="PANE_FOOT"
                >
                    <slot name="detail-foot" />
                </div>
            </template>
            <div v-else ref="detailBody" data-slot="frame-pane-body" :class="DETAIL_BODY_EMPTY">
                <template v-if="showEmpty">
                    <slot name="empty">
                        <EmptyState
                            size="block"
                            title-as="h2"
                            :title="emptyTitleText"
                            :description="emptyTextText"
                        />
                    </slot>
                </template>
            </div>
        </section>
    </div>
</template>
