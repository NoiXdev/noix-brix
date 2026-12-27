import {
    TREE_NAV_TYPEAHEAD_MS,
    carryEscapeGuard,
    onNextKeydown,
    shareKeyAction,
    treeNavTypeAhead,
} from '@noix-dev/brix-core';
import type { ShareMark } from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';

/** One mark as the keys and the status line see it. */
export interface ShareMarkView extends ShareMark {
    key: string;
    /** The mark's own name, what type-ahead reads. */
    label: string;
    /** Its whole name, what the status line says. */
    name: string;
}

/** What the family gives the marks' keyboard. */
/** A level the keys or a press ask to be drawn: the shown path it draws, and the mark to focus. */
export interface ShareLevel {
    /** The mark to focus there, by key; `null` for the first. */
    key: string | null;
    /** The shown path once it is drawn, the ids below the root. */
    path: string[];
}

export interface ShareMarksOptions {
    marks: ComputedRef<ShareMarkView[]>;
    /** The shown path, the ids below the root. */
    path: ComputedRef<string[]>;
    /** The shown level is not the root, so ArrowLeft from its own marks goes up. */
    canUp: ComputedRef<boolean>;
    /** Whether a press of a leaf is listened for. */
    pressListened: () => boolean;
    /** Show what the mark holds; return the level asked for, or `null` when it holds nothing. */
    into: (index: number) => ShareLevel | null;
    /** Go up a level; return the level asked for. */
    up: () => ShareLevel | null;
    press: (index: number) => void;
    /** Words said before a mark's name once a new level is drawn: after going into one, and up. */
    level: () => string;
    upWords: () => string;
}

/**
 * The marks' roving tab stop and keys for the treemap and the sunburst, the pie's model (25a):
 * the held mark (lifted into the readout) apart from the focused one (ringed), the keys acting on
 * the focused one, Escape hidden from a dialog around the chart while a mark is held, and a polite
 * status line. The tree view's keys are core's `shareKeyAction`, with type-ahead over the names.
 */
export function useShareMarks(options: ShareMarksOptions) {
    const active = ref(-1);
    const focused = ref(-1);
    const released = ref(false);
    const rover = ref(0);
    const focusInside = ref(false);
    const byPointer = ref(false);
    let disarmKey = (): void => {};
    /** A pointer going down hides the ring until the next key, a Tab back in included. */
    function onPointerDown(): void {
        byPointer.value = true;
        disarmKey();
        disarmKey = onNextKeydown(() => {
            byPointer.value = false;
        });
    }
    const status = ref('');
    const groupEl: Ref<SVGGElement | null> = ref(null);
    const els: Array<SVGElement | null> = [];
    let prefix = '';
    let prefixTimer: ReturnType<typeof setTimeout> | undefined;

    function markRef(element: unknown, index: number): void {
        els[index] = (element as SVGElement | null) ?? null;
    }

    const stop = computed(() => Math.max(0, Math.min(rover.value, options.marks.value.length - 1)));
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
        // Focus taken to another control outside the chart ends a waiting request; a mark that is
        // removed with the old level hands the focus to nobody, and keeps it.
        if (next && !chartRoot()?.contains(next)) drop();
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
        () => groupEl.value,
        () => release(),
    );
    watch(
        () => focusInside.value && active.value >= 0,
        (holding) => (holding ? guard.arm() : guard.disarm()),
    );
    interface Pending {
        key: string | null;
        said: () => string;
        focus: boolean;
        /** Say only these words, and hold and focus nothing. */
        only: boolean;
        /** The path the request waits for, and the one it was made on. */
        expect: string;
        from: string;
    }
    let pending: Pending | null = null;
    const pathKey = (path: readonly string[]): string => path.join('\u0000');
    // Any key or press after the request is the user's next act, and the request goes stale.
    const dropOnAct = (): void => drop();
    function drop(): void {
        if (pending === null) return;
        pending = null;
        document.removeEventListener('keydown', dropOnAct, true);
        document.removeEventListener('pointerdown', dropOnAct, true);
    }
    onBeforeUnmount(() => {
        guard.dispose();
        clearTimeout(prefixTimer);
        drop();
        disarmKey();
    });

    /** The chart's own box, which the focus has to be in (or nowhere) for a request to take it. */
    function chartRoot(): Element | null {
        return (
            groupEl.value?.closest('[data-slot="treemap-chart"], [data-slot="sunburst-chart"]') ??
            null
        );
    }

    function apply(asked: Pending, marks: ShareMarkView[]): void {
        drop();
        const now = document.activeElement;
        const root = chartRoot();
        // A focus the user has put somewhere else is theirs: the request says nothing and takes
        // nothing.
        if (now && now !== document.body && !root?.contains(now)) return;
        if (asked.only) {
            status.value = asked.said();
            return;
        }
        const index = Math.max(
            0,
            marks.findIndex((mark) => mark.key === asked.key),
        );
        const words = asked.said();
        hold(index);
        status.value = words ? `${words}. ${marks[index]!.name}` : marks[index]!.name;
        if (asked.focus) els[index]?.focus();
    }

    /**
     * Moves the tab stop to the mark `level.key` (the first mark for `null`) once `level.path` is
     * the shown path, says it after `said`, and focuses it. A controlled `path` draws the level when
     * the caller writes it back, so this waits for it. The request is dropped when the shown path
     * becomes another, when the focus leaves the chart for another control, and on the next key or
     * press anywhere; and it takes the focus only from inside the chart, or from nowhere.
     */
    function focusKey(
        level: ShareLevel | null,
        said: () => string,
        focus: boolean,
        only = false,
    ): void {
        drop();
        if (level === null) return;
        const asked: Pending = {
            key: level.key,
            said,
            focus,
            only,
            expect: pathKey(level.path),
            from: pathKey(options.path.value),
        };
        if (asked.expect === asked.from) {
            void nextTick(() => apply(asked, options.marks.value));
            return;
        }
        pending = asked;
        document.addEventListener('keydown', dropOnAct, true);
        document.addEventListener('pointerdown', dropOnAct, true);
    }

    /** Says `words` once `path` is drawn, on the same terms as `focusKey`, and moves nothing. */
    function sayLevel(path: string[], words: () => string): void {
        focusKey({ key: null, path }, words, false, true);
    }

    watch(
        () => [pathKey(options.path.value), options.marks.value] as const,
        ([path, marks]) => {
            const asked = pending;
            if (asked === null) return;
            if (path === asked.expect) {
                if (marks.length > 0) apply(asked, marks);
            } else if (path !== asked.from) drop();
        },
        { flush: 'post' },
    );

    function move(index: number): void {
        released.value = false;
        hold(index);
        status.value = options.marks.value[index]!.name;
        void nextTick(() => els[index]?.focus());
    }

    function typeAhead(event: KeyboardEvent): boolean {
        const typed = event.key;
        if (typed.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) return false;
        if (typed === ' ' && prefix === '') return false;
        const from = focused.value >= 0 ? focused.value : active.value;
        prefix += typed;
        clearTimeout(prefixTimer);
        prefixTimer = setTimeout(() => (prefix = ''), TREE_NAV_TYPEAHEAD_MS);
        const index = treeNavTypeAhead(
            options.marks.value.map((mark) => mark.label),
            from,
            prefix,
        );
        event.preventDefault();
        if (index >= 0) move(index);
        return true;
    }

    function onKeydown(event: KeyboardEvent): void {
        if (typeAhead(event)) return;
        const from = focused.value >= 0 ? focused.value : active.value;
        const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl';
        const action = shareKeyAction(event, from, options.marks.value, rtl, options.canUp.value);
        if (action === null) return;
        if (action.kind === 'release') {
            if (active.value < 0) return;
            event.preventDefault();
            release();
            return;
        }
        // Enter and Space on a leaf press nothing where no press is listened for: the page's.
        if (action.kind === 'press' && !options.pressListened()) return;
        event.preventDefault();
        byPointer.value = false;
        if (action.kind === 'move') move(action.index);
        else if (action.kind === 'press') options.press(from);
        else if (action.kind === 'into') focusKey(options.into(action.index), options.level, true);
        else if (action.kind === 'up') focusKey(options.up(), options.upWords, true);
    }

    function onPointerEnter(index: number): void {
        active.value = index;
    }

    function onPointerLeave(): void {
        active.value = focusInside.value && !released.value ? focused.value : -1;
    }

    /** The focused mark, which takes the ring, for the keyboard's focus only. */
    const ringIndex = computed(() => (focusInside.value && !byPointer.value ? focused.value : -1));

    return {
        active,
        focused,
        byPointer,
        status,
        groupEl,
        markRef,
        tabIndexOf,
        ringIndex,
        focusKey,
        sayLevel,
        onFocus,
        onFocusOut,
        onKeydown,
        onPointerDown,
        onPointerEnter,
        onPointerLeave,
    };
}
