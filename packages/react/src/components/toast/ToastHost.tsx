import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type CSSProperties,
    type FocusEvent,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { PortalTarget } from '@noix-dev/brix-core';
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
    type ToastFocus,
    type ToastHoldCause,
    type ToastItem,
    type LinkTarget,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { nodeOr } from '../../lib/slotContent';
import { useComposedRef } from '../../lib/Slot';
import { useToasts } from '../../toasts';
import { TOAST_HOST_ATTRIBUTE } from '../dialog/toastHost';
import { Button } from '../button';
import { CheckIcon, LoaderCircleIcon, MessageSquareIcon, TriangleAlertIcon, XIcon } from '../icon';

export type ToastHostProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /**
     * How long a host-timed success stays, in milliseconds: one that names no duration of its
     * own and carries no link. `null` switches that default off; `undefined` takes
     * `TOAST_SUCCESS_MS`. A toast that names its own duration keeps it either way.
     */
    duration?: number | null;
    /** Where the bar is drawn: along the lower edge (the default), on a row of its own, or not. */
    progress?: 'edge' | 'inline' | 'none';
    /** Holds every clock while the window has lost focus or the document is hidden. */
    pauseOnWindowBlur?: boolean;
    /**
     * The key that takes the focus to the newest toast's button from anywhere on the page, and back:
     * a `KeyboardEvent.key`, pressed without modifiers. `F8` unless another is named, a function key
     * as a rule, because a letter would be taken from a text field too; `null` for none. It is taken
     * only while a toast with an `action` is up.
     */
    actionKey?: string | null;
    /** Replaces the check in a success's badge. */
    successIcon?: ReactNode;
    /** Replaces the `!` in an error's badge. */
    errorIcon?: ReactNode;
    /** Replaces the triangle in a warning's badge. */
    warningIcon?: ReactNode;
    /** Replaces the speech bubble in a neutral toast's badge. */
    neutralIcon?: ReactNode;
    /** Replaces the turning circle in a task's badge. */
    taskIcon?: ReactNode;
    /** Replaces the cross in the close control. */
    closeIcon?: ReactNode;
    /**
     * Called for a primary press without modifier keys on a toast's link with a string `to` and
     * not when the press was already cancelled, before the toast is dismissed. Cancel the event
     * and route. It overrides the application's link door. React-only.
     */
    onNavigate?: LinkNavigate;
    /**
     * Where the toast stack is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`PortalTargetProvider`), else `document.body`. A selector
     * is looked up once the tree is on the page; one that matches nothing draws nothing, with a
     * development warning. Inside a target the stacking layers rank the overlays against one another,
     * and against the rest of the page only if the target is not inside a lower stacking context; in
     * place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

/** React's focus event as the element itself heard it: what core's focus way reads of it. */
const heard = (event: FocusEvent<HTMLElement>) => ({
    target: event.target,
    currentTarget: event.currentTarget,
    relatedTarget: event.relatedTarget,
});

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

/**
 * What the markup reads of a clock, taken whenever the clock starts, holds, resumes or the bar is
 * mounted afresh: its length, whether it is held, how far it had run at that moment, and a key. A
 * new key mounts a new fill element, which is the only way to restart its animation. Present only
 * for a toast that has a clock.
 */
interface ClockView {
    total: number;
    held: boolean;
    elapsed: number;
    key: number;
}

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
 * The link is the reason the default is not simply "a success". The viewport is portalled to
 * `body`, so the link is one of the last tab stops on the page, and a six-second clock expires
 * long before a keyboard user can reach it. Pausing on focus does not help with arriving.
 *
 * `duration` is how long a host-timed success stays, in milliseconds. `null` switches that
 * default off; a toast that names its own duration keeps it either way. A change restarts the
 * clocks it set with the new length, bar and all. It is a prop, not a constant, so a page that
 * has to *look at* a toast (the playground's contrast walk reads a page some 200 ms after opening
 * it) can keep one up.
 *
 * **THE PAUSE.** The clock is core's `startToastClock`, and it keeps its remainder: held, it stops
 * where it is, and it runs on with what was left, never from the full term again (a visible
 * countdown would draw that as a jump back to full). It is held while any of these holds, and
 * runs only when none does: the pointer is on the toast; focus is inside it (a keyboard user's
 * link or close button must not expire under them); and, while `pauseOnWindowBlur` is true (the
 * default), the window has lost focus or the document is hidden. One set of listeners per host
 * (`window` `blur` and `focus`, `document` `visibilitychange`), removed on unmount; they are added
 * once and read the props of the latest render. Turning `pauseOnWindowBlur` off while the window
 * holds a clock lets it run on. A held toast carries `data-paused`.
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
 * switch mounts a new fill element (keyed), because only a new element restarts an animation, and
 * because a hidden document produces no frames, so a play-state change made while hidden need
 * never reach the animation, while the next element after coming back is computed afresh. No
 * timer runs per frame; the one timeout is the clock's own. Under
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
 * THE LINK. A toast's `to` is drawn through the application's link door (`LinkDoorProvider`): the
 * door's component, or a plain anchor whose press the door's `navigate` routes; with no door, a
 * string `to` is a plain `<a href>`, whose plain press is handed to `onNavigate` where one is
 * given (it overrides the door for a string). A route object no link can be drawn for (no door,
 * or no address) draws no link at all. The link dismisses its toast when pressed, after the
 * routing.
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
 * task's bar is `--primary`; all of them on a `--muted` track. Every one of these pairings is an
 * entry in `contract.json` whose `site` names the Vue family's file; the figures live there.
 *
 * POSITION. `top-4 right-4`, fixed, and a consumer can move it: `<ToastHost className="top-14" />`
 * clears a top bar. Attributes and `className` land on the viewport, the element that is actually
 * drawn. The class is merged with `cn()`, so `top-14` replaces `top-4` rather than sitting beside
 * it where the stylesheet's order would pick the winner. A move to the **opposite edge** of
 * either axis has to clear the default itself, because `top-*` and `bottom-*` are different merge
 * groups (as are `left-*` and `right-*`) and a bare `bottom-4` therefore leaves the host pinned
 * top *and* bottom, a full-height column with its toasts still at the top:
 * `<ToastHost className="top-auto bottom-4" />` is the working form. Position stays an
 * attribute: no prop, no state (ADR 0017).
 *
 * STACKING. The viewport is `z-[55]`: above `Dialog`'s panel and scrim (`z-50`), because a toast
 * has to stay reachable over a dialog, and `data-toast-host` is what `Dialog` looks for so a
 * press on a toast does not count as an outside press and throw the dialog's input away. The
 * attribute is imported from the dialog family, not retyped, and it is written **after** the
 * consumer's attributes, so a consumer's `data-testid` or marker cannot displace the two the
 * dialog and the suites read; an `undefined` value erases neither. The viewport is portalled to
 * `body` unless a portal target says otherwise (`portalTarget`, or one provided), a sibling of the app root and of the dialog portals: a modal dialog `aria-hidden`s
 * everything outside itself except live regions, and an error has to be announced even then.
 *
 * EVENTS stop at the viewport (`lib/portalBoundary.ts`, ADR 0024). React hands an event along
 * the component tree, so without it a press on a toast's close button or link would reach every
 * React handler above the host. A handler given to the host lands on the viewport and still runs,
 * first; the native event goes on to `document`. In place (`null`) the viewport is drawn where
 * the host is, with no boundary; whether a modal dialog's hiding of the page outside it then
 * reaches the stack has not been checked (`docs/residuals.md`).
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
 * Glyphs are node props (ADR 0013): `successIcon`, `errorIcon`, `warningIcon`, `neutralIcon`,
 * `taskIcon` (by default a turning circle, still under reduced motion) and `closeIcon`; a prop
 * that holds nothing draws the default.
 */
export function ToastHost({
    duration = TOAST_SUCCESS_MS,
    progress = 'edge',
    pauseOnWindowBlur = true,
    actionKey = TOAST_ACTION_KEY,
    successIcon,
    errorIcon,
    warningIcon,
    neutralIcon,
    taskIcon,
    closeIcon,
    onNavigate,
    className,
    portalTarget,
    ref,
    ...rest
}: ToastHostProps) {
    const toasts = useToasts();
    const place = usePortalPlace(portalTarget);
    const labels = useFamilyLabels(TOAST_LABELS);
    const linkDoor = useLinkDoor();
    /** A toast's link, or `null` where none can be drawn (a route object with no door). */
    const toastLink = (to: unknown): DrawnLink | null =>
        typeof to === 'string' || (typeof to === 'object' && to !== null)
            ? linkDoor(to as LinkTarget, { onNavigate, addressOnly: true })
            : null;
    const uid = useId();

    // The newest `pauseOnWindowBlur`, for the window listeners, which are added once and outlive
    // a render. Written in the first layout effect, so every effect below and every handler after
    // a commit reads this render's.
    const latestPause = useRef(pauseOnWindowBlur);
    useLayoutEffect(() => {
        latestPause.current = pauseOnWindowBlur;
    });

    const clocks = useRef(new Map<number, ToastClock>());
    // Where each clock is, as the logic below keeps it, and the copy the markup reads: the
    // markup never reads a ref, so every change is published as a new map.
    const shown = useRef(new Map<number, ClockView>());
    const [views, setViews] = useState<ReadonlyMap<number, ClockView>>(() => new Map());
    const publish = (): void => setViews(new Map(shown.current));
    const nextKey = useRef(1);
    // Toasts under the pointer, and toasts with focus inside them: kept here as well as in the
    // clock, so a toast that has no clock yet (a task) starts the one it turns into already held.
    const hovered = useRef(new Set<number>());
    const focused = useRef(new Set<number>());
    // The window's two causes, kept apart because they arrive and leave on different events.
    const blurred = useRef(false);
    const hidden = useRef<boolean | null>(null);
    if (hidden.current === null) {
        hidden.current = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    }

    const windowHolds = (): boolean =>
        latestPause.current && (blurred.current || hidden.current === true);

    const busy = useRef(new Set<number>());

    function causesOf(id: number): ToastHoldCause[] {
        const causes: ToastHoldCause[] = [];
        if (busy.current.has(id)) {
            causes.push('busy');
        }
        if (hovered.current.has(id)) {
            causes.push('pointer');
        }
        if (focused.current.has(id)) {
            causes.push('focus');
        }
        if (windowHolds()) {
            causes.push('window');
        }

        return causes;
    }

    /**
     * Tells the markup where a clock is. Without `fresh` nothing changes while the clock stays in
     * the state it was in, so a second cause arriving on a held clock mounts nothing new.
     */
    function show(id: number, fresh = false): void {
        const clock = clocks.current.get(id);
        if (clock === undefined) {
            return;
        }
        if (!fresh && shown.current.get(id)?.held === clock.held) {
            return;
        }
        shown.current.set(id, {
            total: clock.total,
            held: clock.held,
            elapsed: clock.elapsed(),
            key: nextKey.current++,
        });
        publish();
    }

    function hold(id: number, cause: ToastHoldCause, on: boolean): void {
        const clock = clocks.current.get(id);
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
        for (const id of [...clocks.current.keys()]) {
            hold(id, 'window', windowHolds());
        }
    }

    function drop(id: number): void {
        clocks.current.get(id)?.stop();
        clocks.current.delete(id);
        if (shown.current.delete(id)) {
            publish();
        }
    }

    function start(id: number, ms: number): void {
        clocks.current.set(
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

    function sync(queue: readonly ToastItem[], hostDuration: number | null): void {
        const live = new Map(queue.map((item) => [item.id, item]));
        for (const [id, clock] of [...clocks.current]) {
            const item = live.get(id);
            if (item === undefined || toastClockLength(item, hostDuration) !== clock.total) {
                drop(id);
            }
        }
        for (const id of [...hovered.current, ...focused.current]) {
            if (!live.has(id)) {
                hovered.current.delete(id);
                focused.current.delete(id);
            }
        }
        busy.current = new Set(queue.filter((item) => item.actionBusy).map((item) => item.id));
        for (const item of queue) {
            const ms = toastClockLength(item, hostDuration);
            hold(item.id, 'busy', item.actionBusy === true);
            if (ms !== null && !clocks.current.has(item.id)) {
                start(item.id, ms);
            }
        }
    }

    // Every clock goes with the host. Declared before the sync below, so under StrictMode's
    // mount, unmount and mount the clocks are gone before the second sync starts them again.
    useLayoutEffect(() => {
        const running = clocks.current;
        const views = shown.current;
        return () => {
            for (const clock of running.values()) {
                clock.stop();
            }
            running.clear();
            views.clear();
        };
    }, []);

    // The way to a toast's button and back. Connected once; the key is this render's.
    const viewportEl = useRef<HTMLDivElement | null>(null);
    const viewportRef = useComposedRef(ref, viewportEl);
    const latestKey = useRef(actionKey);
    useLayoutEffect(() => {
        latestKey.current = actionKey;
    });
    const way = useRef<ToastFocus | null>(null);
    useEffect(() => {
        const focus = createToastFocus({
            root: () => viewportEl.current,
            key: () => latestKey.current,
        });
        way.current = focus;
        const stop = focus.connect();
        return () => {
            stop();
            way.current = null;
        };
    }, []);
    useLayoutEffect(() => way.current?.redrawn(), [toasts]);
    /** What a screen reader hears of a toast's action, after its words. */
    const actionHint = (action: string): string =>
        actionKey === null
            ? formatLabel(labels.toastActionAvailable, { action })
            : formatLabel(labels.toastActionKey, { action, key: actionKey });

    // A clock the host's duration set was set with the old value; each of those starts over with
    // the new one, and so does its bar. A toast that named its own duration keeps its clock. A
    // layout effect, so a toast is never painted without the bar its clock draws.
    const syncedDuration = useRef(duration);
    useLayoutEffect(() => {
        if (syncedDuration.current !== duration) {
            syncedDuration.current = duration;
            for (const item of toasts) {
                if (item.duration === undefined) {
                    drop(item.id);
                }
            }
        }
        sync(toasts, duration);
        // `drop` and `sync` read refs only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [toasts, duration]);

    const appliedPause = useRef(pauseOnWindowBlur);
    useLayoutEffect(() => {
        if (appliedPause.current !== pauseOnWindowBlur) {
            appliedPause.current = pauseOnWindowBlur;
            applyWindow();
        }
        // `applyWindow` reads refs only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pauseOnWindowBlur]);

    // A bar mounted by a mode switch starts where its clock is now, not where it was last shown.
    const drawnMode = useRef(progress);
    useLayoutEffect(() => {
        if (drawnMode.current !== progress) {
            drawnMode.current = progress;
            for (const id of [...clocks.current.keys()]) {
                show(id, true);
            }
        }
        // `show` reads refs and a state setter only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [progress]);

    // The handlers apply at once, so a clock is held in the same task the window went away in.
    useEffect(() => {
        function onWindowBlur(): void {
            blurred.current = true;
            applyWindow();
        }
        function onWindowFocus(): void {
            blurred.current = false;
            applyWindow();
        }
        function onVisibility(): void {
            hidden.current = document.visibilityState === 'hidden';
            applyWindow();
        }
        window.addEventListener('blur', onWindowBlur);
        window.addEventListener('focus', onWindowFocus);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            window.removeEventListener('blur', onWindowBlur);
            window.removeEventListener('focus', onWindowFocus);
            document.removeEventListener('visibilitychange', onVisibility);
        };
        // `applyWindow` reads refs only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function enter(id: number): void {
        hovered.current.add(id);
        hold(id, 'pointer', true);
    }

    function leave(id: number): void {
        hovered.current.delete(id);
        hold(id, 'pointer', false);
    }

    function focusIn(id: number): void {
        focused.current.add(id);
        hold(id, 'focus', true);
    }

    /**
     * Focus moving between the toast's own controls is not leaving it: a `focusout` into my own
     * subtree is not a departure. As in the Vue family no case pins this guard, because the two
     * events land in the same task and the clock cannot tell the difference; it states the
     * handler's contract and does not depend on the events staying adjacent.
     */
    function focusOut(id: number, event: FocusEvent<HTMLElement>): void {
        const to = event.relatedTarget;
        if (to instanceof Node && event.currentTarget.contains(to)) {
            return;
        }
        focused.current.delete(id);
        hold(id, 'focus', false);
    }

    const titleId = (id: number): string => `${uid}-toast-${id}-title`;
    /** A task's measured progress as a whole percentage, or `null` while it is indeterminate. */
    const percent = (item: ToastItem): number | null =>
        item.kind === 'task' && item.progress !== null ? Math.round(item.progress * 100) : null;
    /**
     * The fill's inline style. Running: the full length, started `elapsed` ms in, so it begins at
     * remainder / length. Held: no animation, frozen at remainder / length.
     */
    function countdownStyle(view: ClockView): CSSProperties {
        return view.held
            ? {
                  animationName: 'none',
                  width: `${((view.total - view.elapsed) / view.total) * 100}%`,
              }
            : {
                  animationDuration: `${view.total}ms`,
                  animationDelay: `${-view.elapsed}ms`,
              };
    }

    if (toasts.length === 0) {
        return null;
    }

    const viewport = (
        <div
            {...rest}
            {...boundaryFor(place, rest)}
            ref={viewportRef}
            data-testid="toast-host"
            {...{ [TOAST_HOST_ATTRIBUTE]: '' }}
            className={cn(
                'pointer-events-none fixed top-4 right-4 z-[55] flex w-[20.6rem] max-w-[calc(100vw-2rem)] flex-col gap-2',
                className,
            )}
        >
            {toasts.map((item) => {
                const view = views.get(item.id);
                const measured = percent(item);
                // The countdown's snapshot, when this toast has a clock and the mode draws a bar.
                const countdown = progress !== 'none' ? view : undefined;

                return (
                    <div
                        key={item.id}
                        data-testid={`toast-${item.kind}`}
                        data-toast-id={item.id}
                        data-progress={progress}
                        data-paused={view?.held ? '' : undefined}
                        role={item.kind === 'error' ? 'alert' : 'status'}
                        aria-live={item.kind === 'error' ? 'assertive' : 'polite'}
                        aria-atomic={item.kind === 'task' ? 'false' : undefined}
                        className={cn(
                            'border-border bg-popover text-popover-foreground pointer-events-auto relative flex gap-2.5 overflow-hidden rounded-xl border border-l-4 px-3 py-2.5 text-[12.5px] shadow-2xl',
                            EDGE[item.kind],
                        )}
                        onMouseEnter={() => enter(item.id)}
                        onMouseLeave={() => leave(item.id)}
                        onFocus={(event) => {
                            focusIn(item.id);
                            way.current?.entered(heard(event));
                        }}
                        onBlur={(event) => {
                            focusOut(item.id, event);
                            way.current?.left(heard(event));
                        }}
                    >
                        <span
                            aria-hidden="true"
                            className={cn(
                                'grid size-5 flex-none place-items-center rounded-full text-xs font-extrabold',
                                BADGE[item.kind],
                            )}
                        >
                            {item.kind === 'error'
                                ? nodeOr(errorIcon, '!')
                                : item.kind === 'warning'
                                  ? nodeOr(
                                        warningIcon,
                                        <TriangleAlertIcon className="size-3" strokeWidth={2.6} />,
                                    )
                                  : item.kind === 'neutral'
                                    ? nodeOr(
                                          neutralIcon,
                                          <MessageSquareIcon
                                              className="size-3"
                                              strokeWidth={2.6}
                                          />,
                                      )
                                    : item.kind === 'task'
                                      ? nodeOr(
                                            taskIcon,
                                            <LoaderCircleIcon
                                                className="size-3 animate-spin motion-reduce:animate-none"
                                                strokeWidth={3}
                                            />,
                                        )
                                      : nodeOr(
                                            successIcon,
                                            <CheckIcon className="size-3" strokeWidth={3} />,
                                        )}
                        </span>
                        <div className="min-w-0 flex-1">
                            <b
                                id={titleId(item.id)}
                                data-testid="toast-title"
                                className="block font-semibold"
                            >
                                {item.title}
                            </b>
                            {(item.kind === 'error' && item.message !== '') ||
                            item.message ||
                            (measured !== null && progress !== 'inline') ? (
                                <span
                                    data-testid="toast-message"
                                    aria-live={item.kind === 'task' ? 'off' : undefined}
                                    className="text-muted-foreground block text-xs"
                                >
                                    {item.kind === 'error'
                                        ? (item.message ?? labels.writeError)
                                        : item.message}
                                    {measured !== null && progress !== 'inline' ? (
                                        <>
                                            {item.message ? ' ' : null}
                                            <span
                                                data-testid="toast-percent"
                                                className="font-semibold tabular-nums"
                                            >
                                                {measured}%
                                            </span>
                                        </>
                                    ) : null}
                                </span>
                            ) : null}
                            {progress === 'inline' && item.kind === 'task' ? (
                                <div className="mt-1.5 flex items-center gap-2">
                                    <span
                                        data-slot="toast-progress"
                                        role="progressbar"
                                        aria-labelledby={titleId(item.id)}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={measured ?? undefined}
                                        className="bg-muted relative h-1 flex-1 overflow-hidden rounded-full"
                                    >
                                        {item.progress === null ? (
                                            <span
                                                key="sweep"
                                                className="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 rounded-full motion-reduce:translate-x-full motion-reduce:animate-none"
                                            />
                                        ) : (
                                            <span
                                                key="measured"
                                                className="bg-primary block h-full rounded-full"
                                                style={{ width: `${measured}%` }}
                                            />
                                        )}
                                    </span>
                                    {measured !== null ? (
                                        <span
                                            data-testid="toast-percent"
                                            aria-live="off"
                                            className="text-muted-foreground text-xs font-semibold tabular-nums"
                                        >
                                            {measured}%
                                        </span>
                                    ) : null}
                                </div>
                            ) : progress === 'inline' && countdown ? (
                                <div className="mt-1.5 flex items-center gap-2 motion-reduce:hidden">
                                    <span
                                        data-slot="toast-progress"
                                        aria-hidden="true"
                                        className="bg-muted relative h-1 flex-1 overflow-hidden rounded-full motion-reduce:hidden"
                                    >
                                        <span
                                            key={countdown.key}
                                            className={cn(
                                                'animate-toast-countdown block h-full rounded-full',
                                                COUNTDOWN[item.kind],
                                            )}
                                            style={countdownStyle(countdown)}
                                        />
                                    </span>
                                </div>
                            ) : null}
                            {item.action ? (
                                <span data-slot="toast-action-hint" className="sr-only">
                                    {actionHint(item.action.label)}
                                </span>
                            ) : null}
                            {item.link && !item.action && toastLink(item.link.to) !== null
                                ? (() => {
                                      const link = toastLink(item.link.to)!;
                                      const Link = link.as;
                                      return (
                                          <Link
                                              {...link.props}
                                              data-testid="toast-link"
                                              className="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                                              onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                                                  link.follow(event);
                                                  toast.dismiss(item.id);
                                              }}
                                          >
                                              {item.link.label ?? labels.toastOpen}
                                          </Link>
                                      );
                                  })()
                                : null}
                        </div>
                        {item.action ? (
                            <span data-slot="toast-action" className="flex-none self-center">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    data-testid="toast-action"
                                    loading={item.actionBusy}
                                    onClick={() => pressToastAction(item.id)}
                                >
                                    {item.action.label}
                                </Button>
                            </span>
                        ) : null}
                        <button
                            type="button"
                            data-testid="toast-close"
                            aria-label={labels.dismiss}
                            className="text-muted-foreground hover:text-popover-foreground focus-visible:ring-ring focus-visible:ring-offset-background grid size-5 flex-none cursor-pointer place-items-center self-start rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            onClick={() => toast.dismiss(item.id)}
                        >
                            {nodeOr(closeIcon, <XIcon className="size-3.5" />)}
                        </button>
                        {progress === 'edge' && item.kind === 'task' ? (
                            <span
                                data-slot="toast-progress"
                                role="progressbar"
                                aria-labelledby={titleId(item.id)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={measured ?? undefined}
                                className="bg-muted absolute inset-x-0 bottom-0 h-[3px] overflow-hidden"
                            >
                                {item.progress === null ? (
                                    <span
                                        key="sweep"
                                        className="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 motion-reduce:translate-x-full motion-reduce:animate-none"
                                    />
                                ) : (
                                    <span
                                        key="measured"
                                        className="bg-primary block h-full"
                                        style={{ width: `${measured}%` }}
                                    />
                                )}
                            </span>
                        ) : progress === 'edge' && countdown ? (
                            <span
                                data-slot="toast-progress"
                                aria-hidden="true"
                                className="bg-muted absolute inset-x-0 bottom-0 h-[3px] motion-reduce:hidden"
                            >
                                <span
                                    key={countdown.key}
                                    className={cn(
                                        'animate-toast-countdown block h-full',
                                        COUNTDOWN[item.kind],
                                    )}
                                    style={countdownStyle(countdown)}
                                />
                            </span>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );

    return drawPortal(place, viewport, (container) =>
        createPortal(viewport, container ?? document.body),
    );
}
