<script setup lang="ts">
import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { useToasts } from '../../toasts';
import { onBeforeUnmount, resolveComponent, useAttrs, watch } from 'vue';
import { CheckIcon, XIcon } from '../icon';
import { TOAST_HOST_ATTRIBUTE } from '../dialog/toastHost';
import { type ClassValue, cn } from '../../lib/cn';

/**
 * The one toast stack of an app, top-right, newest on top. Successes close by themselves
 * (paused while the pointer is on one or focus is inside one, so a keyboard user's link or close
 * button does not expire under them); errors stay until closed. Nothing here takes focus. The queue every
 * caller drives is `toast` from `@noix-dev/brix-core`; this is the one component that draws it.
 *
 * **A success that carries a link also stays until it is closed.** See `arm` for why: the
 * viewport is teleported to `body`, so the link is one of the last tab stops on the page, and a
 * six-second clock expires long before a keyboard user can reach it. Pausing on focus does not
 * help with arriving.
 *
 * `duration` is how long a success stays, in milliseconds. `null` switches auto-dismiss off
 * (errors never had it, nor has a success with a link). It is a prop, not a constant, so a page
 * that has to *look at* a toast (the playground's contrast walk reads a page some 200 ms after
 * opening it) can keep one up.
 *
 * COLOUR. Every colour here is a role, and no `dark:` variant survives. The surface is
 * `--popover`, the role for something that floats over the page, which in dark is lighter than
 * the page, so every figure for ink in a toast is taken against the panel and not the page. The
 * tone is the 4px left edge and the glyph badge: `--success` / `--destructive` for the edge, a
 * 10% wash of the same role with its `-on-wash` ink for the badge. The three greys became
 * `--popover-foreground` (the title), `--muted-foreground` (the message and the close control) and
 * `--primary` (the link). Figures and the reasoning are in the task report for this port.
 *
 * POSITION. `top-4 right-4`, fixed, and a consumer can move it: `<ToastHost class="top-14" />`
 * clears a top bar. The root is a `Teleport`, which takes no `class` of its own, so
 * `inheritAttrs` is off and the attributes are bound on the viewport instead, the element that is
 * actually drawn. The class is merged with `cn()`, so `top-14` replaces `top-4` rather than
 * sitting beside it where the stylesheet's order would pick the winner. A move to the **opposite
 * edge** of either axis has to clear the default itself, because `top-*` and `bottom-*` are
 * different merge groups (as are `left-*` and `right-*`) and a bare `bottom-4` therefore leaves
 * the host pinned top *and* bottom, a full-height column with its toasts still at the top:
 * `<ToastHost class="top-auto bottom-4" />` is the working form. Position stays an
 * attribute: no prop, no state (ADR 0017).
 *
 * STACKING. The viewport is `z-[55]`: above `Dialog`'s panel and scrim (`z-50`), because a toast
 * has to stay reachable over a dialog, and `data-toast-host` is what `Dialog` looks for so a
 * press on a toast does not count as an outside press and throw the dialog's input away. The
 * attribute is imported from the dialog family, not retyped — and the consumer's spread sits
 * **above** it in the template rather than below, because `mergeProps` lets the later value win
 * for an ordinary attribute, so a consumer's `data-testid` or marker would otherwise displace
 * the two the dialog and the suites read. Class, style and listeners still flow either way:
 * `mergeProps` concatenates those. The viewport is teleported to
 * `body`, a sibling of the app root and of the dialog portals: a modal dialog `aria-hidden`s
 * everything outside itself except live regions, and an error has to be announced even then.
 *
 * Glyphs are named slots (ADR 0013): `success-icon`, `error-icon` and `close-icon`.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();

const props = withDefaults(defineProps<{ duration?: number | null }>(), {
    duration: TOAST_SUCCESS_MS,
});

const toasts = useToasts();
const labels = useUiLabels();
// Every app registers RouterLink globally; this package must not import vue-router itself.
const routerLink = resolveComponent('RouterLink');

const timers = new Map<number, ReturnType<typeof setTimeout>>();
// Toasts under the pointer: the list watcher must not re-arm these when the list changes.
const hovered = new Set<number>();
// Toasts with focus inside them: the same pause, for a keyboard user.
const focused = new Set<number>();
const paused = (id: number): boolean => hovered.has(id) || focused.has(id);

function disarm(id: number): void {
    const timer = timers.get(id);
    if (timer !== undefined) {
        clearTimeout(timer);
        timers.delete(id);
    }
}

/**
 * A clock runs only for a success that is still in the queue, carries **no link**, and only
 * while `duration` allows.
 *
 * The link is the reason this is not simply "a success". The viewport is teleported to `body`,
 * so a toast's link and close button are the **last** tab stops on the page and nothing moves
 * focus there. The pause-on-focus above is right, but it only helps once focus has arrived, and
 * six seconds is not enough to tab the length of a page. A link nobody can reach is not an
 * offer. So a success that carries one stays until it is dismissed — which is what an error
 * already does, so it is the family's own logic rather than a new rule, and it does not depend
 * on the application remembering to pass a `duration`.
 */
function arm(id: number): void {
    disarm(id);
    const ms = props.duration;
    if (ms === null) {
        return;
    }
    const item = toasts.value.find((entry) => entry.id === id);
    if (item === undefined || item.kind !== 'success' || item.link !== null) {
        return;
    }
    timers.set(
        id,
        setTimeout(() => {
            timers.delete(id);
            toast.dismiss(id);
        }, ms),
    );
}

function enter(id: number): void {
    hovered.add(id);
    disarm(id);
}

function leave(id: number): void {
    hovered.delete(id);
    if (!paused(id)) {
        arm(id);
    }
}

function focusIn(id: number): void {
    focused.add(id);
    disarm(id);
}

/**
 * Focus moving between the toast's own controls is not leaving it.
 *
 * **No test pins this guard, and that is deliberate: it cannot be observed through the clock.**
 * Measured in jsdom, moving focus from one control inside a toast to another:
 *
 * ```
 * focusout target=slot-button  related=close  insideRoot=true
 * focusin  target=close        related=slot-button
 * ```
 *
 * The two events land in the same task. Without the guard the `focusout` arms a timer and the
 * `focusin` a line later calls `disarm`, so no time passes between them and the toast's life is
 * identical either way — a link-free success with a focusable `success-icon` slot, two controls
 * and real `.focus()` moves stays up for `TOAST_SUCCESS_MS * 3` with the guard **and** with it
 * deleted. A case written against that sequence is a case that cannot fail, and this suite had
 * one until it was measured.
 *
 * The guard stays because the handler's own contract is worth stating in code — a `focusout`
 * into my own subtree is not a departure — and because the day a control inside a toast is
 * removed while focused, or a consumer's slot focuses something asynchronously, the two events
 * stop being adjacent. Do not read the absence of a test as permission to delete it; read this.
 */
function focusOut(id: number, event: FocusEvent): void {
    const to = event.relatedTarget;
    if (to instanceof Node && (event.currentTarget as Node | null)?.contains(to)) {
        return;
    }
    focused.delete(id);
    if (!paused(id)) {
        arm(id);
    }
}

function sync(): void {
    const live = new Set(toasts.value.map((item) => item.id));
    for (const id of [...timers.keys()]) {
        if (!live.has(id)) {
            disarm(id);
        }
    }
    for (const id of [...hovered, ...focused]) {
        if (!live.has(id)) {
            hovered.delete(id);
            focused.delete(id);
        }
    }
    for (const item of toasts.value) {
        if (item.kind === 'success' && !timers.has(item.id) && !paused(item.id)) {
            arm(item.id);
        }
    }
}

watch(toasts, sync, { immediate: true });
// A clock already running was set with the old duration; every one starts over with the new.
watch(
    () => props.duration,
    () => {
        for (const id of [...timers.keys()]) {
            disarm(id);
        }
        sync();
    },
);

onBeforeUnmount(() => {
    for (const id of [...timers.keys()]) {
        disarm(id);
    }
});
</script>

<template>
    <Teleport to="body">
        <div
            v-if="toasts.length > 0"
            v-bind="{ ...attrs, class: undefined }"
            data-testid="toast-host"
            :[TOAST_HOST_ATTRIBUTE]="''"
            :class="
                cn(
                    'pointer-events-none fixed top-4 right-4 z-[55] flex w-[20.6rem] max-w-[calc(100vw-2rem)] flex-col gap-2',
                    attrs.class as ClassValue,
                )
            "
        >
            <div
                v-for="item in toasts"
                :key="item.id"
                :data-testid="`toast-${item.kind}`"
                :data-toast-id="item.id"
                :role="item.kind === 'error' ? 'alert' : 'status'"
                :aria-live="item.kind === 'error' ? 'assertive' : 'polite'"
                class="border-border bg-popover text-popover-foreground pointer-events-auto flex gap-2.5 rounded-xl border border-l-4 px-3 py-2.5 text-[12.5px] shadow-2xl"
                :class="item.kind === 'error' ? 'border-l-destructive' : 'border-l-success'"
                @mouseenter="item.kind === 'success' && enter(item.id)"
                @mouseleave="item.kind === 'success' && leave(item.id)"
                @focusin="item.kind === 'success' && focusIn(item.id)"
                @focusout="item.kind === 'success' && focusOut(item.id, $event)"
            >
                <span
                    aria-hidden="true"
                    class="grid size-5 flex-none place-items-center rounded-full text-xs font-extrabold"
                    :class="
                        item.kind === 'error'
                            ? 'bg-destructive/10 text-destructive-on-wash'
                            : 'bg-success/10 text-success-on-wash'
                    "
                >
                    <slot v-if="item.kind === 'error'" name="error-icon">!</slot>
                    <slot v-else name="success-icon"
                        ><CheckIcon class="size-3" stroke-width="3"
                    /></slot>
                </span>
                <div class="min-w-0 flex-1">
                    <b data-testid="toast-title" class="block font-semibold">{{ item.title }}</b>
                    <span
                        v-if="item.kind === 'error' || item.message"
                        data-testid="toast-message"
                        class="text-muted-foreground block text-xs"
                        >{{ item.message ?? labels.writeError }}</span
                    >
                    <component
                        :is="routerLink"
                        v-if="item.link"
                        :to="item.link.to"
                        data-testid="toast-link"
                        class="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                        @click="toast.dismiss(item.id)"
                        >{{ item.link.label ?? labels.toastOpen }}</component
                    >
                </div>
                <button
                    type="button"
                    data-testid="toast-close"
                    :aria-label="labels.dismiss"
                    class="text-muted-foreground hover:text-popover-foreground focus-visible:ring-ring focus-visible:ring-offset-background grid size-5 flex-none cursor-pointer place-items-center self-start rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    @click="toast.dismiss(item.id)"
                >
                    <slot name="close-icon"><XIcon class="size-3.5" /></slot>
                </button>
            </div>
        </div>
    </Teleport>
</template>
