import { blockDocument, type BlockedDocument } from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { boundaryFor, usePortalPlace } from '../../lib/portalTarget';
import { hasContent } from '../../lib/slotContent';
import { stateToneClasses } from '../badge';
import { InfoIcon, LoaderCircleIcon, WifiOffIcon } from '../icon';
import { Spinner } from '../spinner';

export type BlockingScreenProps = Omit<ComponentProps<'div'>, 'title' | 'children'> & {
    /** The heading: "Connection lost", "Back shortly". */
    title: string;
    /** The heading's element; `h1` in the page form, `h2` in the overlay form. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** The sentence under the title. */
    message?: string;
    /** A line under the message, such as a countdown. Not announced unless `statusLive`. */
    status?: string;
    /**
     * Makes the visible `status` line a polite live region (`role="status"`), so its words are
     * said once. In the page form the hidden region is then drawn only when `announce` is given too.
     */
    statusLive?: boolean;
    /** Draws the 14px spinner before `status`, as beside "Trying again in 12 s". */
    statusSpinner?: boolean;
    /** The tile's tone, drawn when no `logo` is given. */
    tone?: 'warning' | 'neutral' | 'info';
    /**
     * A check is running. The action stays mounted (give its `Button` `loading`); without an
     * action, the 28px spinner is drawn in its place.
     */
    busy?: boolean;
    /**
     * Written into a polite status region that exists before it has text, and written again each
     * time `busy` turns on, so the same words are heard once per attempt.
     */
    announce?: string;
    /** The page form's root element. */
    as?: 'main' | 'div';
    /** `page` replaces the page; `overlay` covers it on layer 70 and holds it inert. */
    mode?: 'page' | 'overlay';
    /** False draws nothing but the status region, so an announcement outlives the screen. */
    open?: boolean;
    /** The control that acts now, such as "Try now". Kept while `busy`: give it `loading`. */
    action?: ReactNode;
    /** A logo drawn in the tile's place, above the title. */
    logo?: ReactNode;
    /**
     * An operator's note under the message, such as "Bookings made before 9:00 are safe" and a link
     * to a status page. In the overlay form it describes the panel after the message.
     */
    notice?: ReactNode;
};

const ROOT_PAGE = 'bg-background grid min-h-svh place-items-center content-center p-6 text-center';
const ROOT_OVERLAY = 'pointer-events-auto fixed inset-0 z-70 grid place-items-center p-5';
const SCRIM = 'absolute inset-0 bg-black/55 backdrop-blur-[3px]';
const CONTENT_PAGE = 'grid justify-items-center';
const CONTENT_OVERLAY =
    'bg-popover text-popover-foreground ring-foreground/10 relative grid w-[380px] max-w-full justify-items-center gap-2 rounded-2xl px-6 pt-7 pb-6 text-center shadow-xl ring-1 focus:outline-none';
const TILE = 'grid size-11 place-items-center rounded-xl [&_svg]:size-5';
const TILE_PAGE = 'mb-2';
const TILE_OVERLAY = 'mb-1';
/** The tile's tones: the semantic tones, but the quiet state's glyph is the secondary ink. */
const TILE_TONES = {
    warning: stateToneClasses.warning,
    info: stateToneClasses.info,
    neutral: 'bg-muted text-muted-foreground',
} as const;
const LOGO =
    'font-heading mb-3.5 flex items-center gap-2 text-[17px] font-extrabold [&_img]:max-h-10';
const TITLE_PAGE = 'text-foreground text-[22px] font-bold';
const TITLE_OVERLAY = 'text-[17px] font-bold';
const MESSAGE_PAGE = 'text-muted-foreground mt-1.5 max-w-[44ch] text-sm';
const MESSAGE_OVERLAY = 'text-muted-foreground max-w-[36ch] text-[13.5px]';
/**
 * The notice: the reason note's look, `--foreground` on `--muted`, start-aligned, with the
 * caller's paragraphs spaced and its links styled here, each with the recipe's ring.
 */
const NOTICE =
    'bg-muted text-foreground w-full rounded-lg px-3 py-2.5 text-start text-[13px] leading-[1.45] [&_p+p]:mt-1.5 [&_a]:text-primary-on-wash [&_a]:underline [&_a]:underline-offset-2 [&_a]:rounded-xs [&_a]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-ring [&_a:focus-visible]:ring-offset-2 [&_a:focus-visible]:ring-offset-background';
/** The message's measure in the page form. */
const NOTICE_PAGE = 'mt-3.5 max-w-[44ch]';
/** The panel's `gap-2` is the rest; `w-full` is the panel's inner width. */
const NOTICE_OVERLAY = 'mt-1';
const STATUS_PAGE = 'text-muted-foreground mt-3.5 text-[12.5px] tabular-nums';
const STATUS_OVERLAY = 'text-muted-foreground text-[12.5px] tabular-nums';
const STATUS_SPINNING = 'inline-flex items-center gap-2';
const ACTION_PAGE = 'mt-3.5 flex gap-2';
const ACTION_OVERLAY = 'mt-2.5 flex gap-2';
const BUSY = 'size-7 text-primary';
const STATUS_ARC = 'text-primary';

const GLYPH = { warning: WifiOffIcon, neutral: LoaderCircleIcon, info: InfoIcon } as const;

/**
 * How long the status region stays empty before an attempt's words are written again: long
 * enough for a screen reader to see two changes, not one it can merge away.
 */
const REANNOUNCE_MS = 100;

/**
 * A screen that stops the reader because the application cannot go on: the server cannot be
 * reached, or the system is in maintenance. Presentational: what it says and when it shows are
 * the caller's (`createReachability` in core is the store a "connection lost" screen is wired
 * to; the component reads none of it).
 *
 * **Two forms, one set of parts.** `mode="page"` (the default) replaces the page: a `main` (or
 * a `div`, `as`) on `--background` that fills the viewport's height and centres its content,
 * with an `h1`. It takes no layer, draws no role and manages no focus: there is nothing behind it
 * to trap. `mode="overlay"` covers a page that is still there, so the reader can see their work
 * is not gone: it is portalled to a container of its own at the end of the body, on layer 70
 * (ADR 0018, the rung for a screen that blocks the whole application), over a 55% black scrim
 * blurred 3px, darker than a dialog's 40% so it reads as a different thing over an open dialog.
 * Its panel is the dialog's panel look on `--popover`, an `alertdialog` named by the title and
 * described by the message and then the `notice` (each while it is drawn), `aria-modal`, with an
 * `h2`. The page form describes nothing.
 *
 * **The overlay takes everything** (`blockDocument` in core): the rest of the page is `inert`,
 * whatever arrives later with it; Escape is taken before a dialog or a menu under it can close; Tab
 * wraps inside the panel; there is no close button. It lifts only when the caller lifts it (`open`
 * false, or unmounting it). Focus moves to the first control of `action`, or to the panel when
 * there is none, once, when the overlay is put up, so a link in the `notice` never takes it, and on
 * lifting returns to the element that had it. Nothing the caller changes while it is up moves the
 * focus (a probe that starts and fails every few seconds would otherwise have the alertdialog read
 * again each time); only a focus that has left the panel altogether is brought back. The layer
 * takes the pointer back (`pointer-events-auto`) from a modal dialog, menu or select under it,
 * whose engine sets `pointer-events: none` on the body. The container is the portal's own, not the
 * body, because the hold stops the events inside the panel at the body's child that holds it, and
 * React listens on the portal's container: inside it, a handler given to the action still runs.
 *
 * **The parts.** A 44px tile in `tone` (`info` by default, `warning` for a lost connection,
 * `neutral` while reconnecting, its glyph in `--muted-foreground`), with its glyph standing still;
 * `logo` drawn in the tile's place, above the title (an image in it is capped at 40px high); the
 * title; `message`; `status`, a line such as "Expected back at 14:00" or "Trying again in 12 s"
 * that is not live unless `statusLive` is given, with the 14px spinner before it under
 * `statusSpinner`; and `action`. Between the message and the status, `notice` holds an operator's
 * note (paragraphs, a link to a status page) in the reason note's look, `--foreground` on
 * `--muted`, start-aligned, at the message's 44ch in the page form and the panel's inner width in
 * the overlay; its links are styled by the part, and it is not live. A `notice` of `null`,
 * `undefined`, `false`, or an empty or whitespace-only string draws no notice.
 *
 * **`busy` keeps the action mounted**: a check is running, so give the action's `Button`
 * `loading` (it stays focusable and refuses the press, which is what "cannot be pressed twice"
 * needs). Without an action, `busy` draws the 28px spinner in its place, in `--primary`.
 *
 * **What is announced.** `announce` is written into a polite `status` region that exists before
 * it has text, visually hidden: the caller passes "Reconnecting…" when a retry starts and
 * "Connected" on recovery (the `blockingReconnecting` and `blockingConnected` labels). It is drawn
 * just before the root, in both forms (in the overlay form beside the layer in the portal, outside
 * the panel), and stays there while `open` is false, so "Connected" is heard after the screen has
 * lifted. Keep the component mounted with `open` false for that. Each time `busy` turns on with
 * the words unchanged, the family empties the region and writes them again 100 ms later, so a
 * caller that keeps passing "Reconnecting…" is heard once per attempt and clears nothing itself;
 * new words are written at once.
 *
 * **`statusLive` makes the visible `status` line the live region**, for a screen whose line
 * already says what is happening ("Trying again in 12 s"): the line carries `role="status"` and
 * `aria-live="polite"`, so the caller states the words once and what is seen and what is heard
 * cannot drift apart. It is off by default, because a ticking countdown should not be read out:
 * with it, a line that changes every second is read every second, and a line whose text never
 * changes is not read on arrival (pass `announce` for that). In the page form the hidden region
 * above is then drawn only when `announce` is also given. In the overlay form it is always drawn,
 * because the hold makes everything outside the panel inert and a region that first appeared
 * after it was taken (an `announce` given later) would never be heard. A listener hears the
 * visible line whenever its text changes and `announce` as described above. The overlay's
 * `aria-describedby` still names the message and the `notice`, never the status line.
 *
 * Every other prop and `className` land on the root: the `main` in the page form, the layer in
 * the overlay form. Nothing is drawn on the server in the overlay form.
 */
export function BlockingScreen({
    title,
    titleAs,
    message,
    status,
    statusLive = false,
    statusSpinner = false,
    tone = 'info',
    busy = false,
    announce,
    as = 'main',
    mode = 'page',
    open = true,
    action,
    logo,
    notice,
    className,
    ...rest
}: BlockingScreenProps) {
    const overlay = mode === 'overlay';
    const titleId = useId();
    const messageId = useId();
    const noticeId = useId();
    const panel = useRef<HTMLDivElement | null>(null);
    const hold = useRef<BlockedDocument | null>(null);
    const liveRegion = useRef<HTMLSpanElement | null>(null);
    const actionBox = useRef<HTMLDivElement | null>(null);
    // Where the overlay goes: the body, the application's portal target, or in place.
    const place = usePortalPlace();
    const inPlace = place.kind === 'in-place';
    const container = place.kind === 'target' ? place.container : null;
    // The portal's own container, made once and put into the body (or the portal target) only
    // while the overlay form is drawn there; on the server there is none.
    const [host] = useState(() =>
        typeof document === 'undefined' ? null : document.createElement('div'),
    );
    const into = place.kind === 'body' ? (host ? document.body : null) : container;
    useLayoutEffect(() => {
        if (!overlay || !host || !into) return;
        into.append(host);
        return () => host.remove();
    }, [overlay, host, into]);

    const holding = overlay && open && (inPlace || (host !== null && into !== null));
    useLayoutEffect(() => {
        if (!holding || !panel.current) return;
        // On the body the hold is the body's other children, as it always was; inside a target or
        // in place it is every sibling of the layer and of its ancestors (core's `blockDocument`).
        const at =
            place.kind === 'body'
                ? undefined
                : inPlace
                  ? panel.current.closest<HTMLElement>('[data-slot="blocking-screen"]')
                  : host;
        const keep = inPlace && liveRegion.current ? [liveRegion.current] : [];
        // The opening focus is the action's first control, or the panel: never a notice link.
        const blocked = blockDocument(panel.current, keep, at ?? undefined, actionBox.current);
        hold.current = blocked;
        return () => {
            blocked.release();
            hold.current = null;
        };
        // The hold is taken once per drawing; `place` moves only with `holding`'s inputs.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [holding]);
    // Nothing a probe changes moves the focus; only a focus that left the panel (the caller took
    // its control away) is brought back, and never while the focus is still inside.
    useEffect(() => {
        const active = document.activeElement;
        if (
            hold.current &&
            panel.current &&
            !(active instanceof Node && panel.current.contains(active))
        ) {
            hold.current.focusInside();
        }
    }, [busy, status, title]);

    // An attempt starting under the same words empties the region for a moment, so they are
    // heard again; new words cancel that and are written at once.
    const [muted, setMuted] = useState(false);
    const last = useRef({ busy, announce });
    const rewrite = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => {
        const was = last.current;
        last.current = { busy, announce };
        if (announce !== was.announce) {
            clearTimeout(rewrite.current);
            setMuted(false);
            return;
        }
        if (busy && !was.busy && announce) {
            clearTimeout(rewrite.current);
            setMuted(true);
            rewrite.current = setTimeout(() => setMuted(false), REANNOUNCE_MS);
        }
    }, [busy, announce]);
    useEffect(() => () => clearTimeout(rewrite.current), []);

    const Root = overlay ? 'div' : as;
    const Title = titleAs ?? (overlay ? 'h2' : 'h1');
    const Glyph = GLYPH[tone];
    const hasNotice = hasContent(notice);
    // The overlay is described by the message and then the notice, each while it is drawn.
    const describedBy = overlay
        ? [message && messageId, hasNotice && noticeId].filter(Boolean).join(' ') || undefined
        : undefined;
    const live =
        !overlay && statusLive && !announce ? null : (
            <span
                ref={liveRegion}
                data-slot="blocking-screen-announce"
                role="status"
                aria-live="polite"
                className="sr-only"
            >
                {muted ? '' : announce}
            </span>
        );

    const screen = open ? (
        <Root
            {...rest}
            {...(overlay ? boundaryFor(place, rest) : {})}
            data-slot="blocking-screen"
            data-mode={mode}
            className={cn(overlay ? ROOT_OVERLAY : ROOT_PAGE, className)}
        >
            {overlay ? (
                <div data-slot="blocking-screen-scrim" className={SCRIM} aria-hidden="true" />
            ) : null}
            <div
                ref={panel}
                data-slot="blocking-screen-content"
                role={overlay ? 'alertdialog' : undefined}
                aria-modal={overlay ? 'true' : undefined}
                aria-labelledby={overlay ? titleId : undefined}
                aria-describedby={describedBy}
                tabIndex={overlay ? -1 : undefined}
                className={overlay ? CONTENT_OVERLAY : CONTENT_PAGE}
            >
                {hasContent(logo) ? (
                    <div
                        data-slot="blocking-screen-logo"
                        className={cn(!overlay && 'text-foreground', LOGO)}
                    >
                        {logo}
                    </div>
                ) : (
                    <span
                        data-slot="blocking-screen-tile"
                        className={cn(TILE, overlay ? TILE_OVERLAY : TILE_PAGE, TILE_TONES[tone])}
                    >
                        <Glyph />
                    </span>
                )}
                <Title
                    id={titleId}
                    data-slot="blocking-screen-title"
                    className={overlay ? TITLE_OVERLAY : TITLE_PAGE}
                >
                    {title}
                </Title>
                {message ? (
                    <p
                        id={messageId}
                        data-slot="blocking-screen-message"
                        className={overlay ? MESSAGE_OVERLAY : MESSAGE_PAGE}
                    >
                        {message}
                    </p>
                ) : null}
                {hasNotice ? (
                    <div
                        id={noticeId}
                        data-slot="blocking-screen-notice"
                        className={cn(NOTICE, overlay ? NOTICE_OVERLAY : NOTICE_PAGE)}
                    >
                        {notice}
                    </div>
                ) : null}
                {status ? (
                    <p
                        data-slot="blocking-screen-status"
                        role={statusLive ? 'status' : undefined}
                        aria-live={statusLive ? 'polite' : undefined}
                        className={cn(
                            overlay ? STATUS_OVERLAY : STATUS_PAGE,
                            statusSpinner && STATUS_SPINNING,
                        )}
                    >
                        {statusSpinner ? <Spinner size="sm" className={STATUS_ARC} /> : null}
                        {status}
                    </p>
                ) : null}
                {busy || hasContent(action) ? (
                    <div
                        ref={actionBox}
                        data-slot="blocking-screen-action"
                        className={overlay ? ACTION_OVERLAY : ACTION_PAGE}
                    >
                        {hasContent(action) ? action : <Spinner className={BUSY} />}
                    </div>
                ) : null}
            </div>
        </Root>
    ) : null;

    if (!overlay || inPlace) {
        return (
            <>
                {live}
                {screen}
            </>
        );
    }
    if (!host) return null;
    return createPortal(
        <>
            {live}
            {screen}
        </>,
        host,
    );
}
