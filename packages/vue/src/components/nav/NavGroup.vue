<script setup lang="ts">
import type { HTMLAttributes, Ref } from 'vue';
import {
    computed,
    inject,
    onBeforeUnmount,
    provide,
    ref,
    shallowReactive,
    useId,
    watch,
} from 'vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import NavFlyout from './NavFlyout.vue';
import { NAV_CHAIN, NAV_FLYOUT_CLOSE_DELAY, NAV_FLYOUT_OPEN_DELAY } from './navChain';
import {
    navChevronClass,
    navChevronShutClass,
    navHoldsClass,
    navIconClass,
    navIconCurrentClass,
    navIconRailClass,
    navIconRestClass,
    navKidsClass,
    navLabelClass,
    navRowBarlessClass,
    navRowClass,
    navRowCollapsedClass,
    navRowCurrentClass,
    navRowDepthClass,
    navRowInteractiveClass,
} from './navClasses';
import { NAV_COLLAPSED, NAV_COUNTS, NAV_DEPTH, NAV_GROUP } from './navRegistry';
import type { NavEntry, NavGroupApi } from './navRegistry';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A navigation level that holds levels: a trigger row and, beneath it, the items and groups it
 * contains. `open` is the consumer's; the group only asks for a change.
 *
 * Who owns `open` is ADR 0017.
 *
 * While shut it names the current page it holds, and is drawn as a current row while it does,
 * as the record draws it. To know that it needs its items mounted even when they are not on
 * screen, so the kids are hidden with `display: none` (`v-show`) and stay mounted: they still
 * register, and are out of the accessibility tree, the pointer's reach and the tab order.
 *
 * WHERE THE CHILDREN GO, AND WHO OWNS THE DISCLOSURE. In the open column they are drawn in place,
 * one level in, under the consumer's `open`. In a 56px rail there is no room for 22px of indent,
 * and in a 178px panel no more, so a group **in either** hands its children to a `NavFlyout`
 * beside the row instead (the record's cascade) and the group's own disclosure state is then the
 * flyout's, kept here and NOT the consumer's: a flyout that opens under the pointer must not
 * quietly expand a group the consumer believes is shut. That is the second deliberate asymmetry
 * in this family, beside the one `NavSidebar` records between its two doors, and `open` is left
 * untouched in a rail for exactly that reason.
 *
 * THE CHILDREN ARE MOUNTED IN ONE OF THE TWO PLACES, AND ALWAYS IN EXACTLY ONE, which is the
 * part worth not undoing. While the flyout is shut they sit in the hidden kids container as they
 * always have; while it is open they are in the panel. Both halves register, so the one cue a
 * 56px column has to the page the whole menu holds — the row drawn as the current row — survives
 * a shut flyout. Unmounting them with the panel would take it away. This heading read "EITHER
 * WAY" before, which was taken for "in both places": the state it has to rule out is the one
 * where they are in NEITHER, and that is what the watch on `flyout` below exists for.
 *
 * THE TRIGGER'S ATTRIBUTES DESCRIBE THE THING THAT OPENS. `aria-expanded` is the disclosure's
 * state wherever the children are, and `aria-controls` names them: the kids container in the open
 * column, and the flyout's panel in a rail — but only while that panel is rendered, because a
 * shut flyout is not in the document and an `aria-controls` pointing at nothing is worse than
 * none. An earlier revision dropped both attributes in a rail, and was right to while the kids
 * were merely hidden and nothing ever opened; it is the flyout that makes the claim true.
 *
 * The holds label resolves after the first tick. Items register while the group renders, after
 * its own trigger has been drawn, so the label follows on the next render. That is inherent to
 * registration during render and is not a bug; it is also absent from server output.
 *
 * @slot icon - - The trigger row's leading glyph. A group in a rail needs one.
 * @slot default - - The items and groups the group holds.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /** The trigger row's label, and the name the group is known by. */
        label: string;
        // ADR 0017.

        /** Whether the group is open in the column. The consumer owns it. */
        open?: boolean;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
const emit = defineEmits<{
    /** Asked for by a press on the trigger in the column; the group never sets `open` itself. */
    'update:open': [boolean];
}>();

const depth = inject(NAV_DEPTH, ref(0));
const collapsed = inject(NAV_COLLAPSED, ref(false));
const parent = inject(NAV_GROUP, null);
const chain = inject(NAV_CHAIN, null);

// A rail row flies out; so does a row already inside a flyout, which is what carries the cascade
// past its second link. Nothing else does.
const flyout = computed(() => collapsed.value || chain !== null);

// Registration order is child-setup order, not document order after a later insertion, so only
// "the first current entry" is read from it and nothing order-sensitive.
let nextId = 0;
const entries = shallowReactive(new Map<number, Ref<Readonly<NavEntry>>>());
const api: NavGroupApi = {
    register(entry) {
        const id = nextId++;
        entries.set(id, entry);
        return () => {
            entries.delete(id);
        };
    },
};
provide(NAV_GROUP, api);
provide(
    NAV_DEPTH,
    computed(() => depth.value + 1),
);

const holds = computed(() => {
    for (const entry of entries.values()) if (entry.value.current) return entry.value;
    return undefined;
});

// A nested group tells its own parent about the page it holds, so a shut ancestor can name it.
const own = computed<Readonly<NavEntry>>(() => ({
    label: holds.value?.label ?? props.label,
    current: !!holds.value,
}));
const withdraw = parent?.register(own);
onBeforeUnmount(() => withdraw?.());

/**
 * THE COUNTS INSIDE ARE ONE ENTRY OF THE COLUMN'S, held still while the rows change places. A rail
 * group's rows leave the hidden kids container the moment its flyout opens, and the panel's arrive
 * a few ticks later (its content is the engine's async component), so a sum taken in between is
 * the column's without them: a total the menu button would show and take back. The group sums its
 * own rows into one count and, from the flip of `flyoutOpen` until as many rows as before have
 * registered again, gives the column the sum from before the flip. `HANDOVER_LIMIT_MS` ends a hold
 * whose rows never come back (a slot that changed while it flew out), so it cannot stand forever.
 */
const counts = inject(NAV_COUNTS, null);
const rowCounts = shallowReactive(new Map<number, Readonly<Ref<number>>>());
let nextCount = 0;
const summed = computed(() => {
    let total = 0;
    for (const count of rowCounts.values()) total += count.value;
    return total;
});
// `arrived` counts the rows registered since the flip; the hold ends once all of them have and
// none of the ones that left is still registered.
const held = ref<{ total: number; rows: number; arrived: number } | null>(null);
let holdTimer: ReturnType<typeof setTimeout> | undefined;
function release(): void {
    if (holdTimer !== undefined) clearTimeout(holdTimer);
    holdTimer = undefined;
    held.value = null;
}
function settleHold(): void {
    const hold = held.value;
    if (hold !== null && hold.arrived >= hold.rows && rowCounts.size <= hold.rows) release();
}
const groupCount = computed(() => held.value?.total ?? summed.value);
if (counts !== null) {
    provide(NAV_COUNTS, {
        register(count) {
            const id = nextCount++;
            rowCounts.set(id, count);
            if (held.value !== null) held.value.arrived++;
            settleHold();
            return () => {
                rowCounts.delete(id);
                settleHold();
            };
        },
    });
}
const uncount = counts?.register(groupCount);
onBeforeUnmount(() => {
    release();
    uncount?.();
});

const rowEl = ref<HTMLElement>();
const flyoutOpen = ref(false);
/** How long a count hold waits for its rows before it lets the sum through as it is. */
const HANDOVER_LIMIT_MS = 1000;
// Before the render that moves the rows: the sum and the number of rows to wait for.
watch(
    flyoutOpen,
    () => {
        if (counts === null || rowCounts.size === 0) return;
        release();
        held.value = { total: summed.value, rows: rowCounts.size, arrived: 0 };
        holdTimer = setTimeout(release, HANDOVER_LIMIT_MS);
    },
    { flush: 'sync' },
);
// Whether the open now in flight is also to take focus into the panel. ArrowRight asks for that;
// a pointer never does, or a hand crossing the column would take the keyboard with it.
const enterOnOpen = ref(false);

// The group's disclosure: the flyout's state where there is one, the consumer's where there is not.
const isOpen = computed(() => (flyout.value ? flyoutOpen.value : !!props.open));

/**
 * DRAWN AS THE CURRENT ROW, which is a different question from being open and must not be read
 * off the same flag. Where the children are drawn in place, an open group must not take the
 * marking: the current row is on screen one level in and would be said twice. IN THE RAIL the
 * children are never in the column at all, so the row carries it whether its flyout stands open or
 * not — `wave-3-layout.html:999` draws exactly that, the rail row on `--sidebar-accent` while the
 * pointer is on a row of the flyout, so that ground is not a hover state. Tying this to `isOpen`
 * alone cost the rail its one cue to the page the whole menu holds for as long as the chain stood
 * open, which is also the reason the children stay mounted.
 *
 * `collapsed` AND NOT `flyout`, and the reason is no longer the one it was. It used to be that the
 * wider flag would have put a current row's bar outside a 178px panel; a panel now draws no bar at
 * all (`navRowBarlessClass`), so that cost is gone. What is left is the surface: THE COLUMN IS
 * PERSISTENT and has to say where you are at every moment, and in a rail this row is the only
 * standing that branch has in it. A row inside a PANEL is already on a transient surface, so it
 * keeps the in-place rule and steps back while its own panel is open — which walks the marking
 * down to the deepest level on screen while the column's row holds steady. It also keeps the
 * holds label, which this flag drives too, on the one state it reads well in: a label naming the
 * page behind a row you cannot see into.
 */
const holdsCurrent = computed(() => (collapsed.value || !isOpen.value) && !!holds.value);

const kidsId = useId();

/**
 * POINTER INTENT, which is the difference between a pointer that crosses the row and one that
 * stays on it. One pending timer at a time: entering the row cancels a pending close, leaving it
 * cancels a pending open, and the panel reports its own `intent` through the same two calls, so
 * the hand can travel from a 38px row to the panel beside it without the panel going out on the
 * way. A press is intent already stated and waits for nothing.
 */
let timer: ReturnType<typeof setTimeout> | undefined;
function cancel(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
}

/** State stated outright: a press, a key, or the panel saying it has been dismissed. */
function setFlyout(open: boolean, enter = false): void {
    cancel();
    enterOnOpen.value = open && enter;
    flyoutOpen.value = open;
}

/** State asked for by a pointer, which has to mean it by staying. */
function intend(open: boolean): void {
    cancel();
    if (open === flyoutOpen.value) return;
    timer = setTimeout(
        () => {
            timer = undefined;
            setFlyout(open);
        },
        open ? NAV_FLYOUT_OPEN_DELAY : NAV_FLYOUT_CLOSE_DELAY,
    );
}
onBeforeUnmount(cancel);

/**
 * THE FLYOUT'S STATE IS THE FLYOUT'S, so it goes when the flyout does. `flyout` turns false the
 * moment the column is widened — which is exactly what the `toggle` the `#top` slot is handed
 * does — and the panel is then taken out by its own `v-if` without emitting anything, so nothing
 * else in this file would clear `flyoutOpen`. Left standing it is read twice: the panel is gone
 * because `flyout` is false, and the kids container renders nothing because `v-if="!flyoutOpen"`
 * is false. The children are then in NEITHER place and the whole branch is gone from the column,
 * with the row's marking and the holds label going with their registrations — and narrowing again
 * would open a panel with no pointer and no key behind it. The pointer path heals itself when the
 * closing timer fires; the keyboard path does not, which is why this is a watch and not a delay.
 */
const flyoutRef = ref<InstanceType<typeof NavFlyout>>();
watch(flyout, (flies) => {
    if (flies) return;
    // Asked while the panel is still in the document (a pre-flush watch runs before the render
    // that removes it). A widen is not a dismissal and the dismissal's rule is the same: take
    // focus to this row only if the chain held it, so a caret in a field elsewhere stays there.
    const restore = flyoutRef.value?.chainHoldsFocus() ?? false;
    setFlyout(false);
    if (restore) rowEl.value?.focus();
});

function press(): void {
    if (flyout.value) setFlyout(!flyoutOpen.value);
    else emit('update:open', !isOpen.value);
}

/**
 * ArrowRight opens the flyout and steps into it. WHICH tick the panel is in the document by is
 * the engine's business and has changed under us once already, so the step in is not counted in
 * ticks here: `NavFlyout` is handed `enter` and takes the focus when its own panel appears.
 */
function onKeydown(event: KeyboardEvent): void {
    if (!flyout.value || event.key !== 'ArrowRight' || event.defaultPrevented) return;
    event.preventDefault();
    setFlyout(true, true);
}
</script>

<template>
    <div v-bind="$attrs" data-slot="nav-group" :class="cn('grid', props.class)">
        <button
            ref="rowEl"
            type="button"
            data-slot="nav-group-trigger"
            :aria-expanded="isOpen"
            :aria-controls="flyout && !flyoutOpen ? undefined : kidsId"
            :title="collapsed ? label : undefined"
            :class="
                cn(
                    navRowClass,
                    navRowDepthClass(depth),
                    navRowInteractiveClass,
                    holdsCurrent && navRowCurrentClass,
                    holdsCurrent && chain !== null && navRowBarlessClass,
                    collapsed && navRowCollapsedClass,
                )
            "
            @click="press()"
            @keydown="onKeydown"
            @pointerenter="flyout && intend(true)"
            @pointerleave="flyout && intend(false)"
        >
            <span
                v-if="$slots.icon"
                data-slot="nav-icon"
                :class="
                    cn(
                        navIconClass,
                        holdsCurrent ? navIconCurrentClass : navIconRestClass,
                        collapsed && navIconRailClass,
                    )
                "
            >
                <slot name="icon" />
            </span>
            <template v-if="!collapsed">
                <span :class="cn(navLabelClass, holdsCurrent && 'flex-initial')">{{ label }}</span>
                <span v-if="holdsCurrent" data-slot="nav-group-holds" :class="navHoldsClass"
                    >· {{ holds!.label }}</span
                >
                <CaretGlyph
                    direction="down"
                    data-slot="nav-group-chevron"
                    stroke-width="2.5"
                    :class="cn(navChevronClass, (flyout || !isOpen) && navChevronShutClass)"
                />
            </template>
            <span v-else class="sr-only">{{ label }}</span>
        </button>
        <NavFlyout
            v-if="flyout && flyoutOpen"
            :id="kidsId"
            ref="flyoutRef"
            :label="label"
            :reference="rowEl"
            :enter="enterOnOpen"
            @update:open="(next: boolean) => setFlyout(next)"
            @intent="intend"
        >
            <slot />
        </NavFlyout>
        <div
            v-show="isOpen && !flyout"
            :id="flyout ? undefined : kidsId"
            data-slot="nav-group-kids"
            :class="navKidsClass(depth + 1)"
        >
            <slot v-if="!flyoutOpen" />
        </div>
    </div>
</template>
