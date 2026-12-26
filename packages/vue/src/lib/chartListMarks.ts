import { BAR_CHART_WIDTH, carryEscapeGuard, chartListKey } from '@noix-dev/brix-core';
import type { ChartBox, ChartListAxis } from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Ref } from 'vue';

/** What a bar-shaped chart hands the keyboard and pointer model it shares with the others. */
export interface ChartListMarksOptions {
    /** How many marks there are. */
    count: () => number;
    /** The axis the marks are laid along: `inline` in the reading direction, or `block`. */
    axis: () => ChartListAxis;
    /** A mark's name, which the status line says as the keyboard reaches it. */
    nameOf: (index: number) => string;
    /**
     * Whether the page reads right to left. The drawing is laid out mirrored and carries
     * `direction="ltr"`, so the marks' own computed direction is always `ltr`: the frame's is read.
     */
    rtl: () => boolean;
    /** Whether a press is listened for: Enter and Space are the page's otherwise. */
    canPress: () => boolean;
    press: (index: number) => void;
    /** The marks' group, inside which an Escape that lets a mark go is hidden from what is round it. */
    group: Ref<Element | null>;
}

/**
 * The bar-shaped charts' keyboard and pointer model (stage 25c), the pie chart's: the held mark
 * (`active`) is read out, the focused one (`focused`) takes the ring, and the two are kept apart, so
 * a pointer over another mark reads that one and leaves the ring where the focus is. The marks are
 * one tab stop with a roving `tabindex`, and the keys (core's `chartListKey`) act on the focused
 * mark. Escape lets the held mark go and is hidden from a dialog or a panel round the chart (core's
 * `carryEscapeGuard`); the next one is theirs. A mark the pointer focused draws no ring until the
 * focus leaves the marks and comes back.
 */
export function useChartListMarks(options: ChartListMarksOptions) {
    const active = ref(-1);
    const focused = ref(-1);
    const released = ref(false);
    const rover = ref(0);
    const focusInside = ref(false);
    const byPointer = ref(false);
    const status = ref('');
    // Keyed by the mark's place, not collected by `v-for`, whose ref array keeps no order.
    const marks: Array<Element | null> = [];

    function markRef(element: unknown, index: number): void {
        marks[index] = (element as Element | null) ?? null;
    }

    /** The mark that takes the ring: the focused one, once a key has shown the focus. */
    const ring = computed(() => (focusInside.value && !byPointer.value ? focused.value : -1));

    function tabIndexOf(index: number): number {
        const stop = Math.max(0, Math.min(rover.value, options.count() - 1));
        return index === stop ? 0 : -1;
    }

    function hold(index: number): void {
        active.value = index;
        rover.value = index;
    }

    function onFocus(index: number): void {
        focusInside.value = true;
        focused.value = index;
        released.value = false;
        hold(index);
    }

    function onFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget as Node | null;
        if (next && (event.currentTarget as Node).contains(next)) return;
        focusInside.value = false;
        focused.value = -1;
        byPointer.value = false;
        active.value = -1;
    }

    function release(): void {
        active.value = -1;
        released.value = true;
        status.value = '';
    }

    const guard = carryEscapeGuard(
        () => options.group.value,
        () => release(),
    );
    watch(
        () => focusInside.value && active.value >= 0,
        (holding) => (holding ? guard.arm() : guard.disarm()),
    );
    onBeforeUnmount(() => guard.dispose());

    function onKeydown(event: KeyboardEvent): void {
        const from = focused.value >= 0 ? focused.value : active.value;
        const action = chartListKey(event, from, options.count(), options.axis(), options.rtl());
        if (action === null) return;
        if (action.kind === 'release') {
            if (active.value < 0) return;
            event.preventDefault();
            release();
            return;
        }
        if ((action.kind === 'press' || action.kind === 'held') && !options.canPress()) return;
        event.preventDefault();
        byPointer.value = false;
        if (action.kind === 'move') {
            released.value = false;
            hold(action.index);
            status.value = options.nameOf(action.index);
            void nextTick(() => (marks[action.index] as HTMLElement | null)?.focus());
        } else if (action.kind === 'press') {
            options.press(from);
        }
    }

    function onPointerEnter(index: number): void {
        active.value = index;
    }

    function onPointerLeave(): void {
        active.value = focusInside.value && !released.value ? focused.value : -1;
    }

    function onPointerDown(): void {
        byPointer.value = true;
    }

    function onClick(index: number): void {
        if (options.canPress()) options.press(index);
    }

    return {
        active,
        focused,
        ring,
        status,
        markRef,
        tabIndexOf,
        onFocus,
        onFocusOut,
        onKeydown,
        onPointerEnter,
        onPointerLeave,
        onPointerDown,
        onClick,
    };
}

/**
 * Whether an element reads right to left: its computed direction, or, where none is computed (a
 * document without a style engine), the nearest `dir` round it.
 */
function readsRightToLeft(element: Element): boolean {
    const direction = getComputedStyle(element).direction;
    if (direction) return direction === 'rtl';
    return element.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl';
}

/**
 * The width a bar-shaped chart is laid out at and its direction (X-10 A): `BAR_CHART_WIDTH` from
 * left to right on a server and in the first render, so a server and a client draw the same marks,
 * then the box's own width and direction once it is mounted, and its width again as it changes.
 */
export function useChartFrame(root: Ref<Element | null>) {
    const width = ref(BAR_CHART_WIDTH);
    const rtl = ref(false);
    let observer: ResizeObserver | null = null;

    function measure(): void {
        const element = root.value;
        if (!element) return;
        rtl.value = readsRightToLeft(element);
        const measured = Math.round(element.getBoundingClientRect().width);
        if (measured > 0) width.value = measured;
    }

    onMounted(() => {
        measure();
        if (typeof ResizeObserver === 'undefined' || !root.value) return;
        observer = new ResizeObserver(() => measure());
        observer.observe(root.value);
    });
    onBeforeUnmount(() => observer?.disconnect());

    return { width, rtl, measure };
}

/**
 * Where a mark's readout opens, as inline styles of the drawing's box, from the mark's box in the
 * drawing's units: 8px past the mark's right edge when it is left of the middle and past its left
 * edge otherwise, so it never covers the mark, at the mark's top. The sides are physical: the
 * layout is mirrored already. A drawing of rows (`rows`) opens it under the row, or over it for a
 * row in the lower half (`above`), from the inline start, so on a phone it stays inside the chart.
 */
export function chartReadoutAt(
    box: ChartBox,
    width: number,
    height: number,
    rows?: { rtl: boolean; above: boolean },
): Record<string, string> {
    const share = (value: number, whole = width) =>
        `${Math.round((value / whole) * 100000) / 1000}%`;
    if (rows) {
        const side: Record<string, string> = rows.rtl ? { right: '0' } : { left: '0' };
        return rows.above
            ? { ...side, bottom: `calc(${share(height - box.y, height)} + 4px)` }
            : { ...side, top: `calc(${share(box.y + box.height, height)} + 4px)` };
    }
    const middle = box.x + box.width / 2;
    const top = share(Math.max(0, box.y), height);
    return middle <= width / 2
        ? { left: `calc(${share(box.x + box.width)} + 8px)`, top }
        : { right: `calc(${share(width - box.x)} + 8px)`, top };
}
