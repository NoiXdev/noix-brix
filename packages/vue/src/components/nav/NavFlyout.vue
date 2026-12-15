<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { HoverCardContent, HoverCardPortal, HoverCardRoot } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { computed, inject, nextTick, onBeforeUnmount, provide, ref, useId, watch } from 'vue';
import { cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
import { NAV_CHAIN, navFlyoutRows } from './navChain';
import type { NavChainApi } from './navChain';
import { navFlyoutClass, navFlyoutTitleClass } from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH } from './navRegistry';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * One link of the chain a collapsed rail opens: the panel that holds a group's children when the
 * column has no room to hold them in place. A group inside this panel opens another of these
 * beside it, and so on without a limit, which is what makes it a cascade rather than a menu.
 *
 * It is internal to the family and not exported from the package barrel. `NavGroup` is the only
 * thing that renders it, and it is rendered only while it is open: shut, it is not here at all.
 *
 * WHAT IT IS, IN ARIA. A `group`, named by the uppercase title it draws (the record's `.ftitle`),
 * holding links. NOT a `menu` of `menuitem`s: a menu role would make every page of the
 * application a command, and `aria-current="page"` on a command is a contradiction. The trigger
 * that opens it is a disclosure (`aria-expanded`, and `aria-controls` naming this panel while it
 * stands open), which `NavGroup` writes, because `NavGroup` owns the row.
 *
 * WHAT THE ENGINE IS, AND WHY IT IS THIS ONE. `reka-ui`'s HoverCard primitives: `PopperContent`
 * under them is the one overlay engine this package already has (the shipped `PopoverPanel`
 * wraps the same positioner), and of the three families that wrap it this is the only one that
 * writes no `role` of its own and mounts no focus scope. `PopoverContent` would force
 * `role="dialog"` on every link of the chain and a `loop`ed focus scope a keyboard cannot Tab out
 * of; the `NavigationMenu` primitives carry no positioner at all, and nothing here could then
 * flip at the viewport's edge. See the task's report for the measurements.
 *
 * THE `id`, THE `role` AND THE NAME ABOVE ARE THIS FILE'S BECAUSE THE ENGINE SETS NONE OF THEM,
 * and NOT because a caller outranks it. `HoverCardContentImpl` renders
 * `mergeProps({ ...forwarded, ...$attrs }, { … })`, so a caller's attributes are the EARLIER
 * argument and the engine's own would win a collision — which is how `PopoverContent` keeps its
 * `role="dialog"` and its `id` from any caller. Nothing here collides, so do not read this as a
 * licence to override something the engine does write.
 *
 * The engine gives the position (`avoidCollisions` and `sideFlip` are its defaults, so the chain
 * turns back on itself at the edge of the window instead of running off it), the portal, and the
 * layer that answers Escape and a press outside. It does NOT give the pointer intent or the
 * arrows: `HoverCardTrigger` opens on focus and closes on blur, which would open a flyout at
 * every Tab stop and shut it the moment focus entered the panel, so there is no trigger here and
 * the row's intent is `NavGroup`'s. The grace-area hull the trigger would have brought is given
 * up with it; the two delays in `navChain.ts` stand in for it. It also does something that has
 * to be UNDONE rather than supplied: it takes the panel's rows out of the tab order. The watch
 * below puts them back and says what that does and does not buy.
 *
 * DISMISSAL IS THE CHAIN'S, NOT ONE LINK'S. Escape, a press outside, and following a link all
 * shut the whole chain from its root; the first two arrive from the engine's layer as
 * `update:open: false`. `ArrowLeft` is the other half of that rule and the only thing that shuts
 * one link: it closes this panel and returns to the row that opened it. FOCUS GOES BACK TO THE
 * ROW ONLY IF THE CHAIN HELD IT — the engine's layer answers Escape and an outside press
 * wherever the user is, and a chain the pointer opened holds no focus at all, so a dismissal
 * that always focused the trigger took the caret out of whatever was being typed in. A press on a row that
 * opened ANY link of the chain is not a dismissal at all — it is that row's own toggle, so the
 * layer is told to leave it alone, and the question is put to the chain and not to one link,
 * because the layer that answers a press is the innermost open one.
 *
 * INSIDE THE PANEL the rail is over: rows draw their labels again (`NAV_COLLAPSED` is false
 * here) at the record's base scale (`NAV_DEPTH` is 0, as a section does it), and the registry is
 * left alone, so a row in here still registers with the group that holds it and the rail's row
 * keeps naming the page it holds.
 *
 * KNOWN LIMIT: `side` is physical, as the engine's is. The chain opens to the right whatever the
 * document's direction, so a right-to-left column needs a slice of its own.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /** The group this panel belongs to: its title, and the panel's accessible name. */
        label: string;
        /** The row the panel hangs off and returns focus to. */
        reference?: HTMLElement;
        /**
         * Take focus into the panel as it appears. `ArrowRight` on the trigger asks for it; a pointer
         * never does. It is answered when the panel's own element arrives rather than after a counted
         * number of ticks, because how many ticks the engine takes is the engine's business.
         */
        enter?: boolean;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    'update:open': [boolean];
    /** True while the pointer is on the panel, false when it has left it. */
    intent: [boolean];
}>();

const titleId = useId();
// The application's portal target, where one is provided; `body` otherwise, and `body` for a
// provided `null` too: the chain's panels are never drawn in place. Each panel is a link of one
// chain whose keys must reach that link only, and a panel drawn inside the row or the panel that
// opened it would hand ArrowLeft and Escape to them as well. The others are portalled away from
// one another for the same reason (`ownsTrigger` below).
const chosen = usePortalBinding();
const portal = computed(() =>
    chosen.value.disabled ? { to: undefined, disabled: false, defer: false } : chosen.value,
);
const parent = inject(NAV_CHAIN, null);

/**
 * Does focus stand inside this link, or inside any link above it? Asked upwards, as
 * `ownsTrigger` is, because a panel is portalled away from the panel whose row opened it: an
 * outer link's element contains neither the inner panel nor the inner row.
 */
function holdsFocus(): boolean {
    const active = document.activeElement;
    if (!(active instanceof Node)) return false;
    if (panelEl.value?.contains(active)) return true;
    if (props.reference?.contains(active)) return true;
    return parent?.holdsFocus() ?? false;
}

/**
 * Shut this link alone and give focus back to its trigger — BUT ONLY IF THE CHAIN WAS HOLDING
 * IT. `ArrowLeft` steps back out of a panel, so there focus is inside the chain and the row is
 * where it belongs. A chain the pointer opened holds no focus at all, and Escape and a press
 * outside arrive through the same path from the engine's layer: focusing the row then took the
 * caret out of whatever the user was actually typing in. The pointer never asked for focus, so a
 * dismissal must not hand it anywhere.
 */
function close(restore = holdsFocus()): void {
    if (restore) props.reference?.focus();
    emit('update:open', false);
}

/**
 * Shut every link, from the root down. On the root link the two are the same thing.
 *
 * The answer travels UP with the request, and that is not ceremony either: the link that is
 * dismissed is the innermost open one, which is where focus is if the chain has it at all, while
 * the row focus belongs on is the ROOT's. Asked again at the root, the question would read false
 * for a chain two links deep whose innermost panel holds the focus.
 */
function closeAll(restore = holdsFocus()): void {
    if (parent) parent.closeAll(restore);
    else close(restore);
}

/**
 * Pointer intent, told to the group that owns this link and then to every link above it. The
 * walk is not an optimisation: a nested panel is portalled away and is no descendant of the panel
 * whose row opened it, so the hand crossing between them leaves the outer one. See `navChain.ts`.
 */
function relayIntent(open: boolean): void {
    emit('intent', open);
    parent?.intent(open);
}

/**
 * Does the press belong to the chain rather than dismiss it? A row that opened a link of the chain
 * does, and so does a link inside any panel of it: the engine reads a press in an outer panel as
 * outside the inner one, and dismissing at the pointer down would take the link out of the
 * document before its click. Ask upwards.
 */
function ownsTrigger(target: Node): boolean {
    if (props.reference?.contains(target)) return true;
    const element = target instanceof Element ? target : target.parentElement;
    const link = element?.closest('a[data-slot="nav-item"]');
    if (link && panelEl.value?.contains(link)) return true;
    return parent?.ownsTrigger(target) ?? false;
}

/**
 * The `holdsFocus` of every link below this one, however deep. Each link hands its own to the
 * chain above it when it appears and takes it back when it goes, so the root can answer for the
 * whole chain. Each of them asks upwards, so a link's own answer already includes this one's.
 */
const below = new Set<() => boolean>();
function adopt(holds: () => boolean): () => void {
    below.add(holds);
    const release = parent?.adopt(holds);
    return () => {
        below.delete(holds);
        release?.();
    };
}

/**
 * Does focus stand ANYWHERE in this chain — this link's panel or row, or any link below it? This
 * is the question a widen asks of the root, and it is `holdsFocus` for every link, not a second
 * predicate: a dismissal is told where focus is by the link it arrives at, a widen arrives at
 * the root and has to ask. Read before the panel is unmounted, while it is still in the document.
 */
function chainHoldsFocus(): boolean {
    return holdsFocus() || [...below].some((holds) => holds());
}
defineExpose({ chainHoldsFocus });

if (parent) {
    const release = parent.adopt(holdsFocus);
    onBeforeUnmount(release);
}

provide<NavChainApi>(NAV_CHAIN, {
    closeAll,
    intent: relayIntent,
    ownsTrigger,
    holdsFocus,
    adopt,
});
provide(NAV_COLLAPSED, ref(false));
provide(NAV_DEPTH, ref(0));

/**
 * The panel's own element, which is not this component's root: the engine wraps it in a positioner
 * and renders it behind a presence gate, so it arrives some ticks after this component does.
 * `$el` on a reka primitive reads a ref the engine writes when the element mounts, so a computed
 * over it tracks that arrival instead of guessing at when it happens.
 */
const panelRef = ref<{ $el?: unknown } | null>(null);
const panelEl = computed(() => {
    const el = panelRef.value?.$el;
    return el instanceof HTMLElement ? el : undefined;
});

watch([panelEl, () => props.enter], ([panel, enter]) => {
    if (panel && enter) navFlyoutRows(panel)[0]?.focus();
});

/**
 * THE PANEL'S DOM LISTENERS ARE BOUND HERE AND NOT IN THE TEMPLATE, and that is a measurement and
 * not a preference. A listener written on `HoverCardContent` reaches the panel as a fall-through
 * attribute through three component layers, and it was MEASURED to be dropped from the element on
 * a later patch: with two links of the chain open, closing the inner one left the outer panel's
 * element in place, its `data-slot`, `role` and classes intact, and its keydown handler gone — so
 * ArrowLeft stopped working on exactly the panel a user steps back into. Bound to the element the
 * engine hands us, the three survive every patch. `pointerDownOutside` below is a DECLARED emit of
 * `HoverCardContent`, consumed before any of that, which is why it stays in the template.
 */
useEventListener(panelEl, 'keydown', (event: KeyboardEvent) => onKeydown(event));
useEventListener(panelEl, 'pointerenter', () => relayIntent(true));
useEventListener(panelEl, 'pointerleave', () => relayIntent(false));

/**
 * THE ENGINE TAKES THIS PANEL'S ROWS OUT OF THE TAB ORDER, AND THIS PUTS THEM BACK.
 * `HoverCardContentImpl`'s `onMounted` walks every node whose `tabIndex` is 0 or more and sets
 * `tabindex="-1"` on it, unconditionally (`reka-ui@2.12.0`, `HoverCard/utils.js`): a hover card
 * is a thing you read, and the engine keeps the whole of it out of the sequence. This panel is
 * something else — the region a disclosure's `aria-controls` names, holding LINKS — and a region
 * that holds no tab stop at all is a broken keyboard contract. It is taken off this family's own
 * rows only, so nothing a consumer put in the slot is touched. A row inside a nested group's
 * hidden kids container keeps the engine's `-1`: it is `display: none` and takes no focus anyway.
 *
 * AFTER A TICK, NOT AT ONCE, AND THAT IS THE ENGINE'S BUSINESS — measured, not assumed.
 * `HoverCardContentImpl` is an async component, so whether its `onMounted` has run when this
 * panel's element arrives depends on whether that module is still being imported: cached, the
 * engine writes the attribute synchronously at mount; uncached, it writes between the element's
 * arrival and the first tick. `nextTick` is after both, so one pass there answers both orders. A
 * pass at the moment of arrival was a second path to the same outcome (removing it left both the
 * cached suite and the uncached `NavFlyout.firstopen.test.ts` green) and was deleted. A pass
 * before the engine writes passed a whole suite and failed the same run alone, which is why the
 * pass is not made at arrival.
 *
 * WHAT IT DOES NOT BUY, stated so that nobody reads more into it: the panel is portalled to the
 * end of `body` (or of the application's portal target), so tab order follows DOM order and these rows sit at the end of the document
 * rather than after the trigger. Stripping the attribute does not make the panel the NEXT tab
 * stop and is not meant to. `ArrowRight` remains the designed way in; what this restores is that
 * a row which has been reached is in the sequence, and can be left by `Tab` like any link.
 */
function freeTabStops(panel: HTMLElement): void {
    for (const row of navFlyoutRows(panel)) row.removeAttribute('tabindex');
}

watch(panelEl, (panel) => {
    if (!panel) return;
    void nextTick(() => {
        if (panelEl.value === panel) freeTabStops(panel);
    });
});

/**
 * FOLLOWING A LINK CLOSES THE WHOLE CHAIN. A press on a row that has children opens that row's
 * own panel instead and is not this, which is why only a link counts. The two ways a user follows
 * one — a press, and `Enter` with the link focused — are the same `click` to an anchor, so one
 * listener answers both.
 *
 * It is deferred by a microtask, and that is not ceremony. Removing an anchor from the document
 * part-way through its own click can keep the browser from following it at all, and the chain
 * closing unmounts the very anchor that was pressed. A microtask runs after the event's activation
 * behaviour, so the navigation is under way before the panel goes. jsdom follows no link, so the
 * suite can measure the closing but not this ordering; it is stated here instead of asserted.
 */
useEventListener(panelEl, 'click', (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('a[data-slot="nav-item"]')) queueMicrotask(closeAll);
});

/**
 * The arrows that move inside one panel, and the one that steps back out of it. Down and up
 * clamp at the ends, as a listbox does; they never step into another link of the chain, because
 * a nested panel is portalled away and is not inside this element to be found.
 */
function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    if (event.key === 'ArrowLeft') {
        event.preventDefault();
        close();
        return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const rows = navFlyoutRows(panelEl.value);
    if (rows.length === 0) return;
    event.preventDefault();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const last = rows.length - 1;
    const next =
        event.key === 'ArrowDown'
            ? at < 0
                ? 0
                : Math.min(at + 1, last)
            : at < 0
              ? last
              : Math.max(at - 1, 0);
    rows[next]?.focus();
}

/** A press on a row that opened a link of this chain belongs to that row, not to a dismissal. */
function onPointerDownOutside(event: CustomEvent<{ originalEvent: PointerEvent }>): void {
    const target = event.detail.originalEvent.target;
    if (target instanceof Node && ownsTrigger(target)) event.preventDefault();
}
</script>

<template>
    <HoverCardRoot
        :open="true"
        @update:open="
            (next: boolean) => {
                if (!next) closeAll();
            }
        "
    >
        <HoverCardPortal v-bind="portal">
            <!-- @vue-ignore: the engine's content declares no `role`; it falls through to the
                 panel's element, so a strict template check is told to accept it here. -->
            <HoverCardContent
                ref="panelRef"
                v-bind="$attrs"
                data-slot="nav-flyout"
                role="group"
                :aria-labelledby="titleId"
                :reference="reference"
                side="right"
                align="start"
                :side-offset="4"
                :collision-padding="8"
                :class="cn(navFlyoutClass, props.class)"
                @pointer-down-outside="onPointerDownOutside"
            >
                <div :id="titleId" data-slot="nav-flyout-title" :class="navFlyoutTitleClass">
                    {{ label }}
                </div>
                <slot />
            </HoverCardContent>
        </HoverCardPortal>
    </HoverCardRoot>
</template>
