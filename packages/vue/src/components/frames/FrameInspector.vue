<script setup lang="ts">
/**
 * A wide main region with a panel at the end edge (the owner's approved design of 2026-12-22):
 * the frame of a file table beside the chosen file's details, where the details open and close
 * and the table keeps the width. It is not `FrameListDetail` turned round: that frame leads with
 * a narrow list and shows its detail instead of the list on a phone; this one leads with the main
 * region and draws the detail as a panel over it on a phone.
 *
 * **The main region** is the default slot, the rest of the width and its own scroller, so a
 * windowed `DataTable` inside keeps its own box and a long one scrolls the region without moving
 * the panel. It has no padding: a control at its edge is the caller's to inset, as in the list
 * pane of `FrameListDetail`. The frame draws no `main`: it sits inside the page's own. It takes
 * the height it is given (`h-full`) and the width (`w-full`), so in `FrameSidebar` it goes in a
 * frame with `fill`; under a frame scrolled as a document it takes the viewport less the bar and
 * sticks under the bar.
 *
 * **The panel** is drawn while `open` (`v-model:open`, closed by default), at the end edge, flush
 * and parted from the main region by a 1px `--border` rule, on the page's ground as the list-detail
 * frame's detail pane is. It is an `aside`, a complementary region named by its title
 * (`panelTitle`, drawn as an `h2` in its head), with a close button beside the title (the label
 * contract's "Close") and the `panel-actions` slot between the two. Its body is its only scroller,
 * padded past the 4px an outset ring needs. A closed panel is not drawn: what it held is rendered
 * again when it opens. The toggle that opens it is the caller's.
 *
 * **The width of the panel** is a named size, `size`: `sm` 320px, `md` 380px (the default) or `lg`
 * 440px, drawn narrower where it would leave the main region under 360px of the frame (never
 * under 280px). `resizable` draws a separator between the two regions with `FrameListDetail`'s behaviour
 * (`role="separator"`, one tab stop, named "Resize the panel" and valued in pixels): the pointer
 * drags it (Escape puts the width back, a double click puts back the size), ArrowLeft and
 * ArrowRight move it by 16px (with Shift 64px) in the reading direction, the arrow pointing away
 * from the panel widening it, so ArrowLeft in a left-to-right page; Home and End go to the ends;
 * a key pressed with Alt, Ctrl or Meta is left to the browser. The width is `v-model:panel-width`,
 * clamped to 280-560px and to what leaves the main region 360px of the frame, and written on
 * every key and at the end of a drag; storing it is the caller's. A width the frame has narrowed
 * under is drawn clamped and not written back. Without `resizable`, `panelWidth` is not read.
 *
 * **Below `sheetBelow`** (a name of core's `BREAKPOINTS`, `md` by default) of the frame's own
 * width, measured with a `ResizeObserver` and not the window, the open panel is drawn as a sheet
 * from the end edge over the main region: `DialogSurface` with `edge="end"`, the size's width, a
 * scrim, the focus moved into it, Escape and a press on the scrim closing it (both write `open`
 * false) and the focus returned to what held it when it opened, else to the main region. Its
 * layer, its portal target (`createPortalTarget`, `providePortalTarget`) and its `--popover`
 * ground are the surface's, and it is anchored to the viewport's end edge, not to the frame's. The
 * server and the first render cannot know the width, so they draw the panel beside the main
 * region and a container query hides it below the breakpoint; the frame swaps it for the sheet
 * once it has measured itself, and nothing differs at hydration. A narrow frame that mounts with
 * the panel open shows the sheet. A frame that narrows under the breakpoint with the panel open
 * closes it (writes `open` false), so that a change of layout opens nothing modal and takes no
 * focus, unless the panel held the focus: then it becomes the sheet and carries the focus in,
 * without scrolling. A frame that widens with the sheet open draws the panel beside the main
 * region again, and focus the sheet held goes to the panel.
 *
 * **Focus** beside the main region moves only when the panel closes while it held the focus (its
 * close button, or a control of the caller's in it): it goes back to the element that held it as
 * the panel opened, else to the main region. Opening the panel beside the main region moves
 * nothing; `focusPanel()` moves it there.
 *
 * `panelId` is the panel's `id`, for the caller's toggle to name in `aria-controls`; one is made
 * up when it is not given.
 *
 * Exposed: `main` and `panel` (the main region and the panel's body, the two scrollers) and
 * `focusPanel()`. `class` and the attributes land on the root.
 *
 * @slot default - - The main region: a toolbar and a table, say.
 * @slot panel - - The panel's body: the details of what is chosen in the main region.
 * @slot panel-actions - - Controls in the panel's head, between the title and the close button.
 */
import {
    BREAKPOINTS,
    clampFrameInspectorWidth,
    FRAME_INSPECTOR_SIZES,
    FRAMES_LABELS,
    frameInspectorBounds,
    frameSeparatorDrag,
    frameSeparatorStep,
    type BreakpointName,
    type DragState,
    type FrameInspectorSize,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useSlots, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import DialogSurface from '../dialog/DialogSurface.vue';
import { XIcon } from '../icon';
import {
    INSPECTOR_CLOSE,
    INSPECTOR_MAIN,
    INSPECTOR_PANEL,
    INSPECTOR_PANEL_RULE,
    INSPECTOR_ROOT,
    INSPECTOR_SHEET,
    INSPECTOR_SHEET_WIDTH,
    INSPECTOR_TITLE,
    INSPECTOR_WIDE,
} from './inspectorClasses';
import { DETAIL_BODY, PANE_HEAD, SEPARATOR, SEPARATOR_GRIP } from './listDetailClasses';

const props = withDefaults(
    defineProps<
        {
            /** The panel's title, drawn in its head; it names the panel's region and its sheet. */
            panelTitle: string;
            /** The panel's width: 320, 380 or 440px; the start and the reset of a resizable frame. */
            size?: FrameInspectorSize;
            /** Draws the separator that resizes the panel. */
            resizable?: boolean;
            /** Below this width of the frame itself, the panel is a sheet over the main region. */
            sheetBelow?: BreakpointName;
            /** The panel's `id`, for a toggle's `aria-controls`. Made up when not given. */
            panelId?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { size: 'md', resizable: false, sheetBelow: 'md' },
);

// Not named `open`: the list-detail frame's template reads its `open` prop as a condition, and a
// constant of that name in this directory would be read in its place by the parity check.
/** Whether the panel is open. Closed by default. */
const shown = defineModel<boolean>('open', { default: false });

/** The panel's width in pixels, with `resizable`. Written per key and at the end of a drag. */
const panelWidth = defineModel<number>('panelWidth');

defineSlots<{
    default?: () => unknown;
    panel?: () => unknown;
    'panel-actions'?: () => unknown;
}>();

const slots = useSlots();
const labels = useFamilyLabels(FRAMES_LABELS);
const id = useId();
const panelId = computed(() => props.panelId ?? `${id}-panel`);
const titleId = `${id}-title`;

const root = ref<HTMLElement | null>(null);
const main = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const panelBody = ref<HTMLElement | null>(null);
const separator = ref<HTMLElement | null>(null);

/** The frame's own width, known after mount; unknown while rendering, on a server too. */
const frameWidth = ref<number | undefined>(undefined);
/** The panel is drawn as a sheet: set only once the frame has measured itself narrow. */
const sheet = ref(false);
/** The width a drag is drawing, until it ends. */
const dragWidth = ref<number | null>(null);
let dragStart = 0;

const bounds = computed(() => frameInspectorBounds(frameWidth.value));
const sizeWidth = computed(() => FRAME_INSPECTOR_SIZES[props.size]);
const width = computed(() =>
    props.resizable
        ? clampFrameInspectorWidth(
              dragWidth.value ?? panelWidth.value ?? sizeWidth.value,
              frameWidth.value,
          )
        : clampFrameInspectorWidth(sizeWidth.value, frameWidth.value),
);

/** Writes a width the reader asked for; one equal to the width drawn writes nothing. */
function setWidth(next: number): void {
    if (next === width.value) return;
    panelWidth.value = next;
}

function direction(): 'ltr' | 'rtl' {
    const element = root.value;
    if (element === null) return 'ltr';
    return getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr';
}

function onSeparatorKey(event: KeyboardEvent): void {
    const next = frameSeparatorStep(event, width.value, bounds.value, direction(), 'end');
    if (next === null) return;
    event.preventDefault();
    setWidth(next);
}

/** Puts back the size: written whenever the stored width is another, even one drawn clamped. */
function onSeparatorDoubleClick(): void {
    if ((panelWidth.value ?? sizeWidth.value) === sizeWidth.value) return;
    panelWidth.value = sizeWidth.value;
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
                'end',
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

function close(): void {
    shown.value = false;
}

/** A move a layout change makes scrolls nothing: the reader did not ask for it. */
const QUIET: FocusOptions = { preventScroll: true };

function focusTo(target: HTMLElement | null, options?: FocusOptions): boolean {
    if (target === null || !target.isConnected) return false;
    target.focus(options);
    return document.activeElement === target;
}

function focusPanel(): void {
    focusTo(panel.value);
}

/**
 * The element that held the focus as the panel opened beside the main region, for the way back.
 * Read in the same flush as the change, before anything moves the focus.
 */
let openedFrom: HTMLElement | null = null;
/** The last element to take focus on the page was in the panel. */
let focusedInPanel = false;
function onDocumentFocus(event: FocusEvent): void {
    focusedInPanel = event.target instanceof Node && (panel.value?.contains(event.target) ?? false);
}

watch(
    shown,
    (now) => {
        if (!now || typeof document === 'undefined') return;
        const active = document.activeElement;
        openedFrom = active instanceof HTMLElement && active !== document.body ? active : null;
    },
    { flush: 'sync' },
);

// After the update, as the React frame reads it (a layout effect): the panel has gone, and focus
// it held has fallen to the page. A sheet returns the focus itself.
watch(
    shown,
    (now) => {
        if (now) return;
        // The sheet's own close reads the opener (`onSheetCloseFocus`), after this.
        if (sheet.value || typeof document === 'undefined') return;
        const from = openedFrom;
        openedFrom = null;
        const active = document.activeElement;
        if (!((active === null || active === document.body) && focusedInPanel)) return;
        focusedInPanel = false;
        // The opener, unless it went with the panel (a control of the caller's in it).
        if (from !== null && focusTo(from)) return;
        focusTo(main.value);
    },
    { flush: 'post' },
);

/** The sheet a narrowing makes takes the focus the panel held, without scrolling. */
let carryIn = false;
/** The panel a widening draws takes the focus the sheet held. */
let carryOut = false;
let measured = false;

/** The element holding the focus is in the sheet. */
function focusInSheet(): boolean {
    const active = document.activeElement;
    const sheetPanel = panelBody.value?.closest('[role="dialog"]') ?? null;
    return active !== null && sheetPanel !== null && sheetPanel.contains(active);
}

let observer: ResizeObserver | null = null;
function measure(): void {
    const element = root.value;
    if (element === null) return;
    // The content box at its fractional width, as the container query reads it: a caller's
    // padding and border on the root are not the frame's width, and a rounded width would leave
    // a half-pixel band where the query hides the panel and no sheet is drawn.
    const style = getComputedStyle(element);
    const edges = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
    const inset = edges.reduce((sum, edge) => sum + (parseFloat(style[edge]) || 0), 0);
    const next = element.getBoundingClientRect().width - inset;
    frameWidth.value = next > 0 ? next : undefined;
    // A frame not laid out (in a hidden ancestor, or under a test's DOM) is never a sheet.
    const narrow = next > 0 && next < BREAKPOINTS[props.sheetBelow];
    const first = !measured;
    measured = true;
    if (narrow === sheet.value) return;
    if (narrow) {
        carryOut = false;
        const active = document.activeElement;
        if (shown.value && !first) {
            if (active !== null && (panel.value?.contains(active) ?? false)) {
                carryIn = true;
            } else {
                // A layout change opens nothing modal: the panel closes, and the focus stays.
                openedFrom = null;
                focusedInPanel = false;
                shown.value = false;
            }
        }
    } else {
        carryOut = shown.value && focusInSheet();
    }
    sheet.value = narrow;
}

// The panel a widening drew takes the focus the sheet held, once it is in the document.
watch(
    sheet,
    (now) => {
        if (now || !carryOut) return;
        focusTo(panel.value, QUIET);
    },
    { flush: 'post' },
);
onMounted(() => {
    document.addEventListener('focusin', onDocumentFocus, true);
    measure();
    if (typeof ResizeObserver !== 'undefined' && root.value !== null) {
        observer = new ResizeObserver(measure);
        observer.observe(root.value);
    }
});
watch(() => props.sheetBelow, measure);
onBeforeUnmount(() => {
    document.removeEventListener('focusin', onDocumentFocus, true);
    observer?.disconnect();
    observer = null;
});

/** The sheet asks to open or close: a dismissal (Escape, the scrim) writes `false`. */
function onSheetOpen(value: boolean): void {
    if (shown.value !== value) shown.value = value;
}

/** A sheet a narrowing made from the panel that held the focus takes it without scrolling. */
function onSheetOpenFocus(event: Event): void {
    if (!carryIn) return;
    carryIn = false;
    event.preventDefault();
    if (event.target instanceof HTMLElement) focusTo(event.target, QUIET);
}

/**
 * Where the focus goes as the sheet closes: the opener the frame recorded, else the main region.
 * The surface's own return knows only what held the focus as the sheet opened, which is nothing
 * when a narrow frame mounts with the panel open, and the page when the panel beside the main
 * region held it and the frame narrowed. A focus the reader has already moved elsewhere stays.
 */
function onSheetCloseFocus(event: Event): void {
    // A widening: the panel beside the main region takes the focus, and keeps the opener.
    if (carryOut) {
        carryOut = false;
        event.preventDefault();
        void nextTick(() => focusTo(panel.value, QUIET));
        return;
    }
    const from = openedFrom;
    openedFrom = null;
    const content = event.target;
    const active = document.activeElement;
    const inSheet = (node: Node | null) =>
        content instanceof Node && node !== null && content.contains(node);
    if (active !== null && active !== document.body && !inSheet(active)) return;
    event.preventDefault();
    if (from !== null && !inSheet(from) && focusTo(from)) return;
    focusTo(main.value);
}

defineExpose({ main, panel: panelBody, focusPanel });
</script>

<template>
    <div
        ref="root"
        data-slot="frame-inspector"
        :class="cn(INSPECTOR_ROOT, props.class)"
        :style="{ '--frame-inspector-width': `${width}px` }"
    >
        <div ref="main" data-slot="frame-inspector-main" tabindex="-1" :class="INSPECTOR_MAIN">
            <slot />
        </div>
        <div
            v-if="resizable && shown && !sheet"
            ref="separator"
            data-slot="frame-inspector-separator"
            role="separator"
            tabindex="0"
            aria-orientation="vertical"
            :aria-label="labels.frameInspectorResize"
            :aria-controls="panelId"
            :aria-valuenow="width"
            :aria-valuemin="bounds.min"
            :aria-valuemax="bounds.max"
            :data-dragging="dragging ? '' : undefined"
            :class="cn(SEPARATOR, INSPECTOR_WIDE[sheetBelow])"
            @keydown="onSeparatorKey"
            @pointerdown="onSeparatorDown"
            @dblclick="onSeparatorDoubleClick"
        >
            <span :class="SEPARATOR_GRIP" />
        </div>
        <aside
            v-if="shown && !sheet"
            :id="panelId"
            ref="panel"
            data-slot="frame-inspector-panel"
            tabindex="-1"
            :aria-labelledby="titleId"
            :class="
                cn(INSPECTOR_PANEL, !resizable && INSPECTOR_PANEL_RULE, INSPECTOR_WIDE[sheetBelow])
            "
        >
            <div data-slot="frame-pane-head" :class="PANE_HEAD">
                <h2 :id="titleId" :class="INSPECTOR_TITLE">{{ panelTitle }}</h2>
                <slot v-if="hasContent(slots['panel-actions'])" name="panel-actions" />
                <Button
                    variant="ghost"
                    size="icon-sm"
                    :class="INSPECTOR_CLOSE"
                    :aria-label="labels.close"
                    @click="close"
                >
                    <XIcon />
                </Button>
            </div>
            <div ref="panelBody" data-slot="frame-pane-body" :class="DETAIL_BODY">
                <slot name="panel" />
            </div>
        </aside>
        <DialogSurface
            v-if="sheet"
            :open="shown"
            edge="end"
            :label="panelTitle"
            :described="false"
            data-slot="frame-inspector-sheet"
            :class="cn(INSPECTOR_SHEET, INSPECTOR_SHEET_WIDTH[size])"
            @update:open="onSheetOpen"
            @open-auto-focus="onSheetOpenFocus"
            @close-auto-focus="onSheetCloseFocus"
        >
            <div data-slot="frame-pane-head" :class="PANE_HEAD">
                <h2 :class="INSPECTOR_TITLE" aria-hidden="true">{{ panelTitle }}</h2>
                <slot v-if="hasContent(slots['panel-actions'])" name="panel-actions" />
                <Button
                    variant="ghost"
                    size="icon-sm"
                    :class="INSPECTOR_CLOSE"
                    :aria-label="labels.close"
                    @click="close"
                >
                    <XIcon />
                </Button>
            </div>
            <div ref="panelBody" data-slot="frame-pane-body" :class="DETAIL_BODY">
                <slot name="panel" />
            </div>
        </DialogSurface>
    </div>
</template>
