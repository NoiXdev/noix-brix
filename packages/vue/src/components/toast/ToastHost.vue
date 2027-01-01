<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    TOAST_LABELS,
    TOAST_SUCCESS_MS,
    startToastClock,
    toast,
    toastClockLength,
    createToastFocus,
    formatLabel,
    pressToastAction,
    TOAST_ACTION_KEY,
    type ToastClock,
    type ToastHoldCause,
    type ToastItem,
    type LinkTarget,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor, type DrawnLink } from '../../lib/routerLink';
import { useToasts } from '../../toasts';
import { onBeforeUnmount, onMounted, ref, shallowReactive, useAttrs, useId, watch } from 'vue';
import { Button } from '../button';
import { CheckIcon, LoaderCircleIcon, MessageSquareIcon, TriangleAlertIcon, XIcon } from '../icon';
import { TOAST_HOST_ATTRIBUTE } from '../dialog/toastHost';
import { type ClassValue, cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
import type { ToastHostProps } from './props';

/**
 * The one toast stack of an app, top-right, newest on top. A toast closes by itself when it has
 * a clock (the rule is below), stays until closed when it has none, and nothing here takes focus.
 * The queue every caller drives is `toast` from `@noix-dev/brix-core`; this is the one component
 * that draws it.
 *
 * **THE CLOCK RULE** is core's `toastClockLength`. A toast has a clock when its own `duration` is a
 * number; or when it gave none (`undefined`), is a success or a neutral toast, carries no link, and
 * the host's `duration` is not `null`; or when it gave none and is a warning, which then takes
 * `TOAST_WARNING_MS` (ten seconds) whatever the host's `duration` is. A task never has one, and
 * gets one the moment it turns into a success, an error or a warning in place, by the same rule. So
 * by default a plain success closes after the host's `duration`, and an error and a success with a
 * link stay until closed unless the caller gave that toast a duration. A length that is not a
 * finite number above 0 (`Infinity`, `NaN`, `0`, a negative) is no clock, and a finite one is
 * capped at `TOAST_CLOCK_MAX_MS` (2^31-1 ms).
 *
 * The link is the reason the default is not simply "a success". The viewport is teleported to
 * `body`, so the link is one of the last tab stops on the page, and a six-second clock expires
 * long before a keyboard user can reach it. Pausing on focus does not help with arriving.
 *
 * `duration` is how long a host-timed success stays, in milliseconds. `null` switches that
 * default off; a toast that names its own duration keeps it either way. A change restarts the
 * clocks it set with the new length, bar and all. It is a prop, not a
 * constant, so a page that has to *look at* a toast (the playground's contrast walk reads a page
 * some 200 ms after opening it) can keep one up.
 *
 * **THE PAUSE.** The clock is core's `startToastClock`, and it keeps its remainder: held, it
 * stops where it is, and it runs on with
 * what was left, never from the full term again (a visible countdown would draw that as a jump
 * back to full). It is held while any of these holds, and runs only when none does: the pointer
 * is on the toast; focus is inside it (a keyboard user's link or close button must not expire
 * under them); and, while `pauseOnWindowBlur` is true (the default), the window has lost focus or
 * the document is hidden. One set of listeners per host (`window` `blur` and `focus`, `document`
 * `visibilitychange`), removed on unmount. Turning `pauseOnWindowBlur` off while the window holds
 * a clock lets it run on. A held toast carries `data-paused`.
 *
 * **Where the window starts.** At mount only `document.visibilityState` is read: a hidden
 * document starts away, anything else starts present, and only a `blur` makes it away after
 * that. `document.hasFocus()` is never read, because a document that has never had focus (a page
 * opened by a script, a browser pane, jsdom) reports `false`, and reading it would hold every
 * clock until a `focus` event that may never come.
 *
 * **THE BAR.** `progress` places it, once for the host, and the toast carries the mode as
 * `data-progress`:
 *
 * - `'edge'` (the default): a 3px bar along the lower edge, inside the toast's radius, on a
 *   `bg-muted` track. The toast keeps its height, so switching the bar off changes nothing.
 * - `'inline'`: a 4px rounded line on its own row under the message, on the same track; a
 *   measured task's percentage sits at its end. The toast grows by that row.
 * - `'none'`: no bar at all. The clocks run exactly as before, and a measured task's percentage
 *   is in the message line, as it is with `'edge'`.
 *
 * A toast with a clock draws a countdown, `aria-hidden`, whose position is DERIVED from the
 * clock and never left to wherever an animation happens to be. While the clock runs the fill is
 * one CSS animation (`animate-toast-countdown`, declared in `styles.css`) of the clock's full
 * length, with a negative `animation-delay` of the time already run, so it begins at
 * remainder / length. While the clock is held the fill has no animation (`animation-name: none`)
 * and an explicit `width` of remainder / length. Every start, hold, resume, restart and mode
 * switch mounts a new fill element (keyed), because only a new element restarts an animation —
 * and because a hidden document produces no frames, so a play-state change made while hidden
 * need never reach the animation, while the next element after coming back is computed afresh.
 * No timer runs per frame; the one timeout is the clock's own. Under
 * `prefers-reduced-motion: reduce` it is not drawn (`motion-reduce:hidden`). A task draws a
 * `role="progressbar"` named by its title (`aria-labelledby`), with `aria-valuenow` only when
 * measured; an indeterminate one sweeps (`animate-table-progress`) and stands still, in the middle
 * of its track, under reduced motion. The bar is never the only cue: the clock is the toast going
 * away, the percentage is in text, and the outcome replaces the task in place.
 *
 * THE ACTION (`action` in `toast.success`, `warning`, `neutral` and a task's outcome). One command,
 * "Undo" say, drawn as a small outline button at the toast's end, in place of a link where both are
 * given. Such a toast stays `TOAST_ACTION_MS` (ten seconds) unless it names a duration. A press
 * closes it; where the command returns a promise the button is busy and the clock is held until it
 * settles, and a command that fails leaves the button live and the clock running on. `actionKey`
 * (`F8`) goes to the newest one's button from anywhere and, pressed again, back; the toast says so
 * to a screen reader ("Undo: press F8."). When the toast goes while it holds the focus, the focus
 * returns to where it was.
 *
 * COLOUR. Every colour here is a role, and no `dark:` variant survives. The surface is
 * `--popover`, the role for something that floats over the page, which in dark is lighter than
 * the page, so every figure for ink in a toast is taken against the panel and not the page. The
 * tone is the 4px left edge and the glyph badge: `--success` / `--destructive` / `--primary` (a
 * task) for the edge, a 10% wash of the same role with its `-on-wash` ink for the badge. The
 * three greys became `--popover-foreground` (the title), `--muted-foreground` (the message and
 * the close control) and `--primary` (the link). A warning's edge is `--warning` and its badge a
 * 10% wash of it under `--warning-on-wash`, with a triangle; a neutral toast's edge is
 * `--muted-foreground` and its badge opaque `--muted` under `--foreground`, with a speech bubble.
 * The countdown takes its toast's tone, `--success` on a success, `--destructive` on an error that
 * was given a duration, `--warning` on a warning and `--muted-foreground` on a neutral toast; a
 * task's bar is `--primary`; all of them on a `--muted` track. Every one of these pairings
 * is an entry in `contract.json` whose `site` names this file; the figures live there.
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
 * `mergeProps` concatenates those. With no portal target (`portal-target`, or one provided) the
 * viewport is teleported to `body`, a sibling of the app root and of the dialog portals: a modal
 * dialog `aria-hidden`s everything outside itself except live regions, and an error has to be
 * announced even then. A target that holds the dialogs too keeps the stack their sibling.
 *
 * A warning and a neutral toast are polite `status` regions, like a success. A task's toast is a
 * polite `status` too, and its close control only hides it: the
 * task goes on, and its outcome arrives as a new toast.
 *
 * A task is announced when it appears (its title) and when it turns into its outcome in place
 * (the new title and kind), not on every `progress()` call. So a task's toast carries
 * `aria-atomic="false"`, and its message line and its percentage, the parts that change during
 * the run, sit in an element with `aria-live="off"`; the progressbar keeps its values for a user
 * who moves to it. A success and an error carry neither attribute. This follows the ARIA
 * definitions and was not checked with a screen reader.
 *
 * Glyphs are named slots (ADR 0013): `success-icon`, `error-icon`, `warning-icon`,
 * `neutral-icon`, `task-icon` (by default a turning circle, still under reduced motion) and
 * `close-icon`.
 *
 * @slot success-icon - - Replaces the check in a success's badge.
 * @slot error-icon - - Replaces the `!` in an error's badge.
 * @slot warning-icon - - Replaces the triangle in a warning's badge.
 * @slot neutral-icon - - Replaces the speech bubble in a neutral toast's badge.
 * @slot task-icon - - Replaces the turning circle in a task's badge.
 * @slot close-icon - - Replaces the cross in the close control.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();

const props = withDefaults(defineProps<ToastHostProps & /* @vue-ignore */ ElementPassThrough>(), {
    duration: TOAST_SUCCESS_MS,
    progress: 'edge',
    pauseOnWindowBlur: true,
    actionKey: TOAST_ACTION_KEY,
});
const portal = usePortalBinding(() => props.portalTarget);

const toasts = useToasts();
const labels = useFamilyLabels(TOAST_LABELS);
// The application's link door, else its registered RouterLink, else a plain anchor; this package
// must not import vue-router itself. Looked up once, and never by name when a door is given.
const linkDoor = useLinkDoor();
/** A toast's link, or `null` where none can be drawn (a route object with no door and no router). */
function toastLink(to: unknown): DrawnLink | null {
    return typeof to === 'string' || (typeof to === 'object' && to !== null)
        ? linkDoor(to as LinkTarget)
        : null;
}
const uid = useId();

const clocks = new Map<number, ToastClock>();
/**
 * What the template reads of a clock, taken whenever the clock starts, holds, resumes or the bar
 * is mounted afresh: its length, whether it is held, how far it had run at that moment, and a
 * key. A new key mounts a new fill element, which is the only way to restart its animation.
 * Present only for a toast that has a clock.
 */
interface ClockView {
    total: number;
    held: boolean;
    elapsed: number;
    key: number;
}
const shown = shallowReactive(new Map<number, ClockView>());
let nextKey = 1;
// Toasts under the pointer, and toasts with focus inside them: kept here as well as in the clock,
// so a toast that has no clock yet (a task) starts the one it turns into already held.
const hovered = new Set<number>();
const focused = new Set<number>();
// The window's two causes, kept apart because they arrive and leave on different events.
let blurred = false;
let hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';

const windowHolds = (): boolean => props.pauseOnWindowBlur && (blurred || hidden);

function causesOf(id: number): ToastHoldCause[] {
    const causes: ToastHoldCause[] = [];
    if (toasts.value.some((item) => item.id === id && item.actionBusy)) {
        causes.push('busy');
    }
    if (hovered.has(id)) {
        causes.push('pointer');
    }
    if (focused.has(id)) {
        causes.push('focus');
    }
    if (windowHolds()) {
        causes.push('window');
    }

    return causes;
}

/**
 * Tells the template where a clock is. Without `fresh` nothing changes while the clock stays in
 * the state it was in, so a second cause arriving on a held clock mounts nothing new.
 */
function show(id: number, fresh = false): void {
    const clock = clocks.get(id);
    if (clock === undefined) {
        return;
    }
    if (!fresh && shown.get(id)?.held === clock.held) {
        return;
    }
    shown.set(id, {
        total: clock.total,
        held: clock.held,
        elapsed: clock.elapsed(),
        key: nextKey++,
    });
}

function hold(id: number, cause: ToastHoldCause, on: boolean): void {
    const clock = clocks.get(id);
    if (clock === undefined) {
        return;
    }
    if (on) {
        clock.hold(cause);
    } else {
        clock.release(cause);
    }
    show(id);
}

function applyWindow(): void {
    for (const id of [...clocks.keys()]) {
        hold(id, 'window', windowHolds());
    }
}

function drop(id: number): void {
    clocks.get(id)?.stop();
    clocks.delete(id);
    shown.delete(id);
}

function start(id: number, ms: number): void {
    clocks.set(
        id,
        startToastClock(
            ms,
            () => {
                drop(id);
                toast.dismiss(id);
            },
            causesOf(id),
        ),
    );
    show(id, true);
}

function enter(id: number): void {
    hovered.add(id);
    hold(id, 'pointer', true);
}

function leave(id: number): void {
    hovered.delete(id);
    hold(id, 'pointer', false);
}

function focusIn(id: number, event: FocusEvent): void {
    way.entered(event);
    focused.add(id);
    hold(id, 'focus', true);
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
 * The two events land in the same task. Without the guard the `focusout` runs the clock and the
 * `focusin` a line later holds it again, so no time passes between them and the toast's life is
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
    way.left(event);
    const to = event.relatedTarget;
    if (to instanceof Node && (event.currentTarget as Node | null)?.contains(to)) {
        return;
    }
    focused.delete(id);
    hold(id, 'focus', false);
}

function sync(): void {
    const live = new Map(toasts.value.map((item) => [item.id, item]));
    for (const [id, clock] of [...clocks]) {
        const item = live.get(id);
        if (item === undefined || toastClockLength(item, props.duration) !== clock.total) {
            drop(id);
        }
    }
    for (const id of [...hovered, ...focused]) {
        if (!live.has(id)) {
            hovered.delete(id);
            focused.delete(id);
        }
    }
    for (const item of toasts.value) {
        const ms = toastClockLength(item, props.duration);
        hold(item.id, 'busy', item.actionBusy === true);
        if (ms !== null && !clocks.has(item.id)) {
            start(item.id, ms);
        }
    }
}

watch(toasts, sync, { immediate: true });
// A clock the host's duration set was set with the old value; each of those starts over with the
// new one, and so does its bar. A toast that named its own duration keeps its clock.
watch(
    () => props.duration,
    () => {
        for (const item of toasts.value) {
            if (item.duration === undefined) {
                drop(item.id);
            }
        }
        sync();
    },
);
watch(() => props.pauseOnWindowBlur, applyWindow);
// A bar mounted by a mode switch starts where its clock is now, not where it was last shown.
watch(
    () => props.progress,
    () => {
        for (const id of [...clocks.keys()]) {
            show(id, true);
        }
    },
);

// The way to a toast's button and back.
const viewport = ref<HTMLElement | null>(null);
const way = createToastFocus({ root: () => viewport.value, key: () => props.actionKey });
let leaveWay = (): void => {};
watch(toasts, way.redrawn, { flush: 'post' });
/** What a screen reader hears of a toast's action, after its words. */
function actionHint(action: string): string {
    return props.actionKey === null
        ? formatLabel(labels.value.toastActionAvailable, { action })
        : formatLabel(labels.value.toastActionKey, { action, key: props.actionKey });
}

// The handlers apply at once rather than through a watcher, so a clock is held in the same task
// the window went away in.
function onWindowBlur(): void {
    blurred = true;
    applyWindow();
}

function onWindowFocus(): void {
    blurred = false;
    applyWindow();
}

function onVisibility(): void {
    hidden = document.visibilityState === 'hidden';
    applyWindow();
}

onMounted(() => {
    leaveWay = way.connect();
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibility);
});

onBeforeUnmount(() => {
    leaveWay();
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('focus', onWindowFocus);
    document.removeEventListener('visibilitychange', onVisibility);
    for (const id of [...clocks.keys()]) {
        drop(id);
    }
});

const titleId = (id: number): string => `${uid}-toast-${id}-title`;
/** A task's measured progress as a whole percentage, or `null` while it is indeterminate. */
const percent = (item: ToastItem): number | null =>
    item.kind === 'task' && item.progress !== null ? Math.round(item.progress * 100) : null;
/** The 4px start edge, in the toast's tone. */
const EDGE: Record<ToastItem['kind'], string> = {
    success: 'border-l-success',
    error: 'border-l-destructive',
    task: 'border-l-primary',
    warning: 'border-l-warning',
    neutral: 'border-l-muted-foreground',
};
/** The glyph badge: a 10% wash of the tone under its on-wash ink; the neutral badge is opaque. */
const BADGE: Record<ToastItem['kind'], string> = {
    success: 'bg-success/10 text-success-on-wash',
    error: 'bg-destructive/10 text-destructive-on-wash',
    task: 'bg-primary/10 text-primary-on-wash',
    warning: 'bg-warning/10 text-warning-on-wash',
    neutral: 'bg-muted text-foreground',
};
/** The countdown's fill, in the toast's tone. A task draws its own bar and never a countdown. */
const COUNTDOWN: Record<ToastItem['kind'], string> = {
    success: 'bg-success',
    error: 'bg-destructive',
    task: 'bg-primary',
    warning: 'bg-warning',
    neutral: 'bg-muted-foreground',
};
const countdown = (item: ToastItem): boolean => props.progress !== 'none' && shown.has(item.id);
/**
 * The fill's inline style. Running: the full length, started `elapsed` ms in, so it begins at
 * remainder / length. Held: no animation, frozen at remainder / length.
 */
function countdownStyle(id: number): Record<string, string> {
    const clock = shown.get(id);
    if (clock === undefined) {
        return {};
    }

    return clock.held
        ? {
              animationName: 'none',
              width: `${((clock.total - clock.elapsed) / clock.total) * 100}%`,
          }
        : {
              animationDuration: `${clock.total}ms`,
              animationDelay: `${-clock.elapsed}ms`,
          };
}
</script>

<template>
    <Teleport :to="portal.to ?? 'body'" :disabled="portal.disabled" :defer="portal.defer">
        <div
            v-if="toasts.length > 0"
            ref="viewport"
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
                :data-progress="progress"
                :data-paused="shown.get(item.id)?.held ? '' : undefined"
                :role="item.kind === 'error' ? 'alert' : 'status'"
                :aria-live="item.kind === 'error' ? 'assertive' : 'polite'"
                :aria-atomic="item.kind === 'task' ? 'false' : undefined"
                class="border-border bg-popover text-popover-foreground pointer-events-auto relative flex gap-2.5 overflow-hidden rounded-xl border border-l-4 px-3 py-2.5 text-[12.5px] shadow-2xl"
                :class="EDGE[item.kind]"
                @mouseenter="enter(item.id)"
                @mouseleave="leave(item.id)"
                @focusin="focusIn(item.id, $event)"
                @focusout="focusOut(item.id, $event)"
            >
                <span
                    aria-hidden="true"
                    class="grid size-5 flex-none place-items-center rounded-full text-xs font-extrabold"
                    :class="BADGE[item.kind]"
                >
                    <slot v-if="item.kind === 'error'" name="error-icon">!</slot>
                    <slot v-else-if="item.kind === 'warning'" name="warning-icon"
                        ><TriangleAlertIcon class="size-3" stroke-width="2.6"
                    /></slot>
                    <slot v-else-if="item.kind === 'neutral'" name="neutral-icon"
                        ><MessageSquareIcon class="size-3" stroke-width="2.6"
                    /></slot>
                    <slot v-else-if="item.kind === 'task'" name="task-icon"
                        ><LoaderCircleIcon
                            class="size-3 animate-spin motion-reduce:animate-none"
                            stroke-width="3"
                    /></slot>
                    <slot v-else name="success-icon"
                        ><CheckIcon class="size-3" stroke-width="3"
                    /></slot>
                </span>
                <div class="min-w-0 flex-1">
                    <b
                        :id="titleId(item.id)"
                        data-testid="toast-title"
                        class="block font-semibold"
                        >{{ item.title }}</b
                    >
                    <span
                        v-if="
                            (item.kind === 'error' && item.message !== '') ||
                            item.message ||
                            (percent(item) !== null && progress !== 'inline')
                        "
                        data-testid="toast-message"
                        :aria-live="item.kind === 'task' ? 'off' : undefined"
                        class="text-muted-foreground block text-xs"
                        >{{
                            item.kind === 'error'
                                ? (item.message ?? labels.writeError)
                                : item.message
                        }}<template v-if="percent(item) !== null && progress !== 'inline'"
                            >{{ item.message ? ' ' : ''
                            }}<span data-testid="toast-percent" class="font-semibold tabular-nums"
                                >{{ percent(item) }}%</span
                            ></template
                        ></span
                    >
                    <div
                        v-if="progress === 'inline' && item.kind === 'task'"
                        class="mt-1.5 flex items-center gap-2"
                    >
                        <span
                            data-slot="toast-progress"
                            role="progressbar"
                            :aria-labelledby="titleId(item.id)"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            :aria-valuenow="percent(item) ?? undefined"
                            class="bg-muted relative h-1 flex-1 overflow-hidden rounded-full"
                        >
                            <span
                                v-if="item.progress === null"
                                class="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 rounded-full motion-reduce:translate-x-full motion-reduce:animate-none"
                            />
                            <span
                                v-else
                                class="bg-primary block h-full rounded-full"
                                :style="{ width: `${percent(item)}%` }"
                            />
                        </span>
                        <span
                            v-if="percent(item) !== null"
                            data-testid="toast-percent"
                            aria-live="off"
                            class="text-muted-foreground text-xs font-semibold tabular-nums"
                            >{{ percent(item) }}%</span
                        >
                    </div>
                    <div
                        v-else-if="progress === 'inline' && countdown(item)"
                        class="mt-1.5 flex items-center gap-2 motion-reduce:hidden"
                    >
                        <span
                            data-slot="toast-progress"
                            aria-hidden="true"
                            class="bg-muted relative h-1 flex-1 overflow-hidden rounded-full motion-reduce:hidden"
                        >
                            <span
                                :key="shown.get(item.id)?.key"
                                class="animate-toast-countdown block h-full rounded-full"
                                :class="COUNTDOWN[item.kind]"
                                :style="countdownStyle(item.id)"
                            />
                        </span>
                    </div>
                    <span v-if="item.action" data-slot="toast-action-hint" class="sr-only">{{
                        actionHint(item.action.label)
                    }}</span>
                    <component
                        :is="toastLink(item.link.to)!.is"
                        v-else-if="item.link && toastLink(item.link.to)"
                        v-bind="{
                            ...toastLink(item.link.to)!.bind,
                            ...toastLink(item.link.to)!.on,
                        }"
                        data-testid="toast-link"
                        class="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                        @click="toast.dismiss(item.id)"
                        >{{ item.link.label ?? labels.toastOpen }}</component
                    >
                </div>
                <span v-if="item.action" data-slot="toast-action" class="flex-none self-center">
                    <Button
                        variant="outline"
                        size="sm"
                        data-testid="toast-action"
                        :loading="item.actionBusy"
                        @click="pressToastAction(item.id)"
                        >{{ item.action.label }}</Button
                    >
                </span>
                <button
                    type="button"
                    data-testid="toast-close"
                    :aria-label="labels.dismiss"
                    class="text-muted-foreground hover:text-popover-foreground focus-visible:ring-ring focus-visible:ring-offset-background grid size-5 flex-none cursor-pointer place-items-center self-start rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    @click="toast.dismiss(item.id)"
                >
                    <slot name="close-icon"><XIcon class="size-3.5" /></slot>
                </button>
                <span
                    v-if="progress === 'edge' && item.kind === 'task'"
                    data-slot="toast-progress"
                    role="progressbar"
                    :aria-labelledby="titleId(item.id)"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    :aria-valuenow="percent(item) ?? undefined"
                    class="bg-muted absolute inset-x-0 bottom-0 h-[3px] overflow-hidden"
                >
                    <span
                        v-if="item.progress === null"
                        class="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 motion-reduce:translate-x-full motion-reduce:animate-none"
                    />
                    <span
                        v-else
                        class="bg-primary block h-full"
                        :style="{ width: `${percent(item)}%` }"
                    />
                </span>
                <span
                    v-else-if="progress === 'edge' && countdown(item)"
                    data-slot="toast-progress"
                    aria-hidden="true"
                    class="bg-muted absolute inset-x-0 bottom-0 h-[3px] motion-reduce:hidden"
                >
                    <span
                        :key="shown.get(item.id)?.key"
                        class="animate-toast-countdown block h-full"
                        :class="COUNTDOWN[item.kind]"
                        :style="countdownStyle(item.id)"
                    />
                </span>
            </div>
        </div>
    </Teleport>
</template>
