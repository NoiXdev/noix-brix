import {
    useEffect,
    useRef,
    type ComponentPropsWithRef,
    type FocusEvent,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { nodeOr } from '../../lib/slotContent';
import { useToasts } from '../../toasts';
import { TOAST_HOST_ATTRIBUTE } from '../dialog/toastHost';
import { CheckIcon, XIcon } from '../icon';

export type ToastHostProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /**
     * How long a success stays, in milliseconds. `null` switches auto-dismiss off; `undefined`
     * takes `TOAST_SUCCESS_MS`. Errors never had a clock, nor has a success with a link.
     */
    duration?: number | null;
    /** Replaces the check in a success's badge. */
    successIcon?: ReactNode;
    /** Replaces the `!` in an error's badge. */
    errorIcon?: ReactNode;
    /** Replaces the cross in the close control. */
    closeIcon?: ReactNode;
};

/**
 * The one toast stack of an app, top-right, newest on top. Successes close by themselves
 * (paused while the pointer is on one or focus is inside one, so a keyboard user's link or close
 * button does not expire under them); errors stay until closed. Nothing here takes focus. The queue every
 * caller drives is `toast` from `@noix-dev/brix-core`; this is the one component that draws it.
 *
 * **A success that carries a link also stays until it is closed.** See `arm` for why: the
 * viewport is portalled to `body`, so the link is one of the last tab stops on the page, and a
 * six-second clock expires long before a keyboard user can reach it. Pausing on focus does not
 * help with arriving.
 *
 * `duration` is how long a success stays, in milliseconds. `null` switches auto-dismiss off
 * (errors never had it, nor has a success with a link). It is a prop, not a constant, so a page
 * that has to *look at* a toast (the playground's contrast walk reads a page some 200 ms after
 * opening it) can keep one up.
 *
 * THE LINK. A string `to` is drawn as a plain `<a href>`: this package knows no router, where the
 * Vue family hands the link to the application's global `RouterLink`. Any other `to` has no address
 * here, so its anchor is drawn with its label and no `href` at all. Following a link is a full
 * navigation, and the anchor dismisses its toast when pressed.
 *
 * COLOUR. Every colour here is a role, and no `dark:` variant survives. The surface is
 * `--popover`, the role for something that floats over the page, which in dark is lighter than
 * the page, so every figure for ink in a toast is taken against the panel and not the page. The
 * tone is the 4px left edge and the glyph badge: `--success` / `--destructive` for the edge, a
 * 10% wash of the same role with its `-on-wash` ink for the badge. The three greys became
 * `--popover-foreground` (the title), `--muted-foreground` (the message and the close control) and
 * `--primary` (the link).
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
 * `body`, a sibling of the app root and of the dialog portals: a modal dialog `aria-hidden`s
 * everything outside itself except live regions, and an error has to be announced even then.
 *
 * EVENTS stop at the viewport (`lib/portalBoundary.ts`, ADR 0024). React hands an event along
 * the component tree, so without it a press on a toast's close button or link would reach every
 * React handler above the host. A handler given to the host lands on the viewport and still runs,
 * first; the native event goes on to `document`.
 *
 * Glyphs are node props (ADR 0013): `successIcon`, `errorIcon` and `closeIcon`; a prop that holds
 * nothing draws the default.
 */
export function ToastHost({
    duration = TOAST_SUCCESS_MS,
    successIcon,
    errorIcon,
    closeIcon,
    className,
    ...rest
}: ToastHostProps) {
    const toasts = useToasts();
    const labels = useUiLabels();

    // The newest queue and duration, for the handlers and timers that outlive a render.
    const latest = useRef({ toasts, duration });
    useEffect(() => {
        latest.current = { toasts, duration };
    });

    const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
    // Toasts under the pointer: a list change must not re-arm these.
    const hovered = useRef(new Set<number>());
    // Toasts with focus inside them: the same pause, for a keyboard user.
    const focused = useRef(new Set<number>());
    const paused = (id: number): boolean => hovered.current.has(id) || focused.current.has(id);

    function disarm(id: number): void {
        const timer = timers.current.get(id);
        if (timer !== undefined) {
            clearTimeout(timer);
            timers.current.delete(id);
        }
    }

    /**
     * A clock runs only for a success that is still in the queue, carries **no link**, and only
     * while `duration` allows.
     *
     * The link is the reason this is not simply "a success". The viewport is portalled to `body`,
     * so a toast's link and close button are the **last** tab stops on the page and nothing moves
     * focus there. The pause-on-focus is right, but it only helps once focus has arrived, and six
     * seconds is not enough to tab the length of a page. A link nobody can reach is not an offer.
     * So a success that carries one stays until it is dismissed, which is what an error already
     * does, and it does not depend on the application remembering to pass a `duration`.
     */
    function arm(id: number, ms: number | null, queue: readonly (typeof toasts)[number][]): void {
        disarm(id);
        if (ms === null) {
            return;
        }
        const item = queue.find((entry) => entry.id === id);
        if (item === undefined || item.kind !== 'success' || item.link !== null) {
            return;
        }
        timers.current.set(
            id,
            setTimeout(() => {
                timers.current.delete(id);
                toast.dismiss(id);
            }, ms),
        );
    }

    const armNow = (id: number): void => arm(id, latest.current.duration, latest.current.toasts);

    // A clock already running was set with the old duration; every one starts over with the new.
    // Declared before the sync below, so on a change the clocks are gone before it re-arms.
    useEffect(() => {
        const running = timers.current;
        for (const id of [...running.keys()]) {
            disarm(id);
        }
        // `disarm` only reads refs; the unmount cleanup below owns the final sweep.
    }, [duration]);

    useEffect(() => {
        const live = new Set(toasts.map((item) => item.id));
        for (const id of [...timers.current.keys()]) {
            if (!live.has(id)) {
                disarm(id);
            }
        }
        for (const id of [...hovered.current, ...focused.current]) {
            if (!live.has(id)) {
                hovered.current.delete(id);
                focused.current.delete(id);
            }
        }
        for (const item of toasts) {
            if (item.kind === 'success' && !timers.current.has(item.id) && !paused(item.id)) {
                arm(item.id, duration, toasts);
            }
        }
        // `arm`, `disarm` and `paused` read refs only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [toasts, duration]);

    useEffect(() => {
        const running = timers.current;
        return () => {
            for (const timer of running.values()) {
                clearTimeout(timer);
            }
            running.clear();
        };
    }, []);

    function enter(id: number): void {
        hovered.current.add(id);
        disarm(id);
    }

    function leave(id: number): void {
        hovered.current.delete(id);
        if (!paused(id)) {
            armNow(id);
        }
    }

    function focusIn(id: number): void {
        focused.current.add(id);
        disarm(id);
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
        if (!paused(id)) {
            armNow(id);
        }
    }

    if (toasts.length === 0) {
        return null;
    }

    return createPortal(
        <div
            {...rest}
            {...portalBoundaryProps(rest)}
            data-testid="toast-host"
            {...{ [TOAST_HOST_ATTRIBUTE]: '' }}
            className={cn(
                'pointer-events-none fixed top-4 right-4 z-[55] flex w-[20.6rem] max-w-[calc(100vw-2rem)] flex-col gap-2',
                className,
            )}
        >
            {toasts.map((item) => {
                const isError = item.kind === 'error';
                const clocked = !isError;

                return (
                    <div
                        key={item.id}
                        data-testid={`toast-${item.kind}`}
                        data-toast-id={item.id}
                        role={isError ? 'alert' : 'status'}
                        aria-live={isError ? 'assertive' : 'polite'}
                        className={cn(
                            'border-border bg-popover text-popover-foreground pointer-events-auto flex gap-2.5 rounded-xl border border-l-4 px-3 py-2.5 text-[12.5px] shadow-2xl',
                            isError ? 'border-l-destructive' : 'border-l-success',
                        )}
                        onMouseEnter={clocked ? () => enter(item.id) : undefined}
                        onMouseLeave={clocked ? () => leave(item.id) : undefined}
                        onFocus={clocked ? () => focusIn(item.id) : undefined}
                        onBlur={clocked ? (event) => focusOut(item.id, event) : undefined}
                    >
                        <span
                            aria-hidden="true"
                            className={cn(
                                'grid size-5 flex-none place-items-center rounded-full text-xs font-extrabold',
                                isError
                                    ? 'bg-destructive/10 text-destructive-on-wash'
                                    : 'bg-success/10 text-success-on-wash',
                            )}
                        >
                            {isError
                                ? nodeOr(errorIcon, '!')
                                : nodeOr(
                                      successIcon,
                                      <CheckIcon className="size-3" strokeWidth={3} />,
                                  )}
                        </span>
                        <div className="min-w-0 flex-1">
                            <b data-testid="toast-title" className="block font-semibold">
                                {item.title}
                            </b>
                            {isError || item.message ? (
                                <span
                                    data-testid="toast-message"
                                    className="text-muted-foreground block text-xs"
                                >
                                    {item.message ?? labels.writeError}
                                </span>
                            ) : null}
                            {item.link ? (
                                <a
                                    href={
                                        typeof item.link.to === 'string' ? item.link.to : undefined
                                    }
                                    data-testid="toast-link"
                                    className="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2"
                                    onClick={() => toast.dismiss(item.id)}
                                >
                                    {item.link.label ?? labels.toastOpen}
                                </a>
                            ) : null}
                        </div>
                        <button
                            type="button"
                            data-testid="toast-close"
                            aria-label={labels.dismiss}
                            className="text-muted-foreground hover:text-popover-foreground focus-visible:ring-ring focus-visible:ring-offset-background grid size-5 flex-none cursor-pointer place-items-center self-start rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            onClick={() => toast.dismiss(item.id)}
                        >
                            {nodeOr(closeIcon, <XIcon className="size-3.5" />)}
                        </button>
                    </div>
                );
            })}
        </div>,
        document.body,
    );
}
