import { carryEscapeGuard, onNextKeydown } from '@noix-dev/brix-core';
import { heatmapReadoutPlace } from './heatmapPlace';
import type { ChartMarkAction, ChartMarkKeyEvent } from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';

/** What the two heatmaps hand the keyboard and the pointer model they share. */
export interface HeatmapMarksOptions {
    /** How many cells there are. */
    count: ComputedRef<number>;
    /** The cell that takes the tab stop before any has been reached. */
    initial: ComputedRef<number>;
    /** The grid's keys (core's `heatmapKeyAction` or `calendarHeatmapKeyAction`). */
    keyAction: (event: ChartMarkKeyEvent, from: number, rtl: boolean) => ChartMarkAction | null;
    /** A cell's name, which the status line says as the keyboard reaches it. */
    nameOf: (index: number) => string;
    /** Whether a press is listened for: Enter and Space are the page's otherwise. */
    canPress: () => boolean;
    press: (index: number) => void;
    /** The grid, inside which an Escape that lets a cell go is hidden from what is round it. */
    grid: Ref<Element | null>;
    /** The card box the readout is drawn in, outside the scroller that would clip it. */
    box: Ref<Element | null>;
    /** The drawing's scroller: the readout follows the held cell as it scrolls. */
    scroller: Ref<Element | null>;
}

/**
 * The heatmaps' keyboard and pointer model, the pie chart's: the held cell (`active`) is read out,
 * the focused one (`focused`) takes the ring, and the two are kept apart, so a pointer over another
 * cell reads that one and leaves the ring where the focus is. The grid is one tab stop with a
 * roving `tabindex`; the keys act on the focused cell. Escape lets the held cell go and is hidden
 * from a dialog or a panel round the chart (core's `carryEscapeGuard`), and the next one is theirs.
 * A cell the pointer focused draws no ring until the focus leaves the grid and comes back.
 */
export function useHeatmapMarks(options: HeatmapMarksOptions) {
    const active = ref(-1);
    const focused = ref(-1);
    const released = ref(false);
    const rover = ref(-1);
    const focusInside = ref(false);
    const byPointer = ref(false);
    const status = ref('');
    // Keyed by the cell's place, not collected by `v-for`, whose ref array keeps no order.
    const marks: Array<SVGElement | null> = [];

    function markRef(element: unknown, index: number): void {
        marks[index] = (element as SVGElement | null) ?? null;
    }

    const stop = computed(() => {
        const count = options.count.value;
        if (count === 0) return -1;
        const at = rover.value >= 0 ? rover.value : options.initial.value;
        return Math.max(0, Math.min(count - 1, at));
    });

    /** The cell that takes the ring: the focused one, once a key has shown the focus. */
    const ring = computed(() => (focusInside.value && !byPointer.value ? focused.value : -1));

    function tabIndexOf(index: number): number {
        return index === stop.value ? 0 : -1;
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
        () => options.grid.value,
        () => release(),
    );
    watch(
        () => focusInside.value && active.value >= 0,
        (holding) => (holding ? guard.arm() : guard.disarm()),
    );
    onBeforeUnmount(() => guard.dispose());

    function onKeydown(event: KeyboardEvent): void {
        const from = focused.value >= 0 ? focused.value : active.value;
        const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl';
        const action = options.keyAction(event, from, rtl);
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
            // The focus may scroll the cell into view, so the readout is placed after it.
            void nextTick(() => {
                (marks[action.index] as HTMLElement | null)?.focus();
                place();
            });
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

    let disarmKey = (): void => {};
    /** A pointer going down hides the ring until the next key, a Tab back in included. */
    function onPointerDown(): void {
        byPointer.value = true;
        disarmKey();
        disarmKey = onNextKeydown(() => {
            byPointer.value = false;
        });
    }
    onBeforeUnmount(() => disarmKey());

    function onClick(index: number): void {
        if (options.canPress()) options.press(index);
    }

    // The readout is placed beside the held cell once it is drawn, from the screen's rects, and
    // again as the drawing scrolls or the window changes size; it is hidden while its cell is
    // scrolled out of view.
    const readoutStyle = ref<Record<string, string>>({});
    function place(): void {
        const cell = marks[active.value];
        const box = options.box.value;
        readoutStyle.value =
            cell && box ? heatmapReadoutPlace(cell, box, options.scroller.value) : {};
    }
    function follow(): void {
        if (active.value >= 0) place();
    }
    watch(active, place, { flush: 'post' });
    watch(
        options.scroller,
        (scroller, _, onCleanup) => {
            if (!scroller) return;
            scroller.addEventListener('scroll', follow, { passive: true });
            onCleanup(() => scroller.removeEventListener('scroll', follow));
        },
        { flush: 'post' },
    );
    onMounted(() => window.addEventListener('resize', follow));
    onBeforeUnmount(() => window.removeEventListener('resize', follow));

    return {
        active,
        focused,
        ring,
        status,
        stop,
        readoutStyle,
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
