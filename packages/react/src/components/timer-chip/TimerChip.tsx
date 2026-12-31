import {
    TIMER_CHIP_LABELS,
    formatLabel,
    formatTimerElapsed,
    timerElapsedMs,
    type LinkTarget,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type {
    ComponentPropsWithRef,
    ElementType,
    KeyboardEvent,
    MouseEvent,
    PointerEvent,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useComposedRef } from '../../lib/Slot';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import { refuseKey, refusePointer, refusePress } from '../button/busy';
import { PauseIcon, PlayIcon, SquareIcon } from '../icon';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import { timerControlOf, timerSuccessor, trackPointer } from './focusHandoff';
import type { PointerTracker, TimerControl } from './focusHandoff';
import type { TimerChipState } from './types';

export type TimerChipProps = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onStart' | 'onPause' | 'onResume' | 'onStop'
> & {
    /** What the timer is doing. The caller owns it. Default `idle`. */
    state?: TimerChipState;
    /** When the current running span began, as a `Date` or epoch milliseconds. */
    startedAt?: Date | number;
    /** Milliseconds from earlier running spans. Default 0. */
    elapsed?: number;
    /** What is tracked, in the chip, in its name and in its controls' names: "Job #1042". */
    label?: string;
    /** Makes the label a link to this destination, a path or a route object. */
    to?: LinkTarget;
    /**
     * Called for a primary press without modifier keys on the label link with a string `to` that
     * has no `target` other than `_self`, and not when the press was cancelled. Cancel the event
     * and route. It overrides the application's link door for the label. React-only.
     */
    onNavigate?: LinkNavigate;
    /** `seconds` prints `h:mm:ss`, `minutes` prints `h:mm`. Default `seconds`. */
    precision?: 'seconds' | 'minutes';
    /**
     * Whether a stop is under way: turned on with the request and off with its answer. The stop
     * button draws a spinner and refuses further presses, pause and resume wait, the clock keeps
     * running and the status region says "Stopping…". Keep it on until the new `state` is there:
     * turned off first, the chip reads it as a stop that failed. It does nothing while idle.
     */
    stopping?: boolean;
    /**
     * What stopping does, in one short sentence: "Logs the time on the job". It is the second line
     * of the stop button's tooltip and the button's description. A tap opens no tooltip on stop,
     * so a consequence that has to be seen before the press belongs in a confirm dialog.
     */
    stopHint?: string;
    /** The start button was pressed (the chip is idle). The button is drawn only with this. */
    onStart?: () => void;
    /** The pause button was pressed (the chip is running). The button is drawn only with this. */
    onPause?: () => void;
    /** The resume button was pressed (the chip is paused). The button is drawn only with this. */
    onResume?: () => void;
    /** The stop button was pressed (running or paused). The button is drawn only with this. */
    onStop?: () => void;
};

/** The plain name of a control; `…For` beside it is the one that takes the label. */
type ControlLabel = 'timerChipPause' | 'timerChipResume' | 'timerChipStop';

const ROOT = 'inline-flex max-w-full';
const CHIP =
    'inline-flex h-[26px] max-w-full items-center gap-1.5 rounded-md border text-xs leading-4 tabular-nums';
const RESTING = 'border-border bg-muted/40 text-muted-foreground';
const START =
    'ps-[7px] pe-[9px] border-border bg-background font-medium text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const TIME = 'font-semibold';
const DOT = 'size-[7px] shrink-0 rounded-full bg-info motion-safe:animate-pulse';
const LABEL = 'max-w-[16ch] truncate rounded-[3px] text-inherit';
const LINK =
    'underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const LABEL_FOCUS =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const CONTROLS = 'inline-flex gap-px';
const CONTROL =
    'grid size-5 place-items-center rounded-sm bg-transparent text-current hover:bg-foreground/10 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50';
const CONTROL_BUSY = 'cursor-progress hover:bg-transparent';
// Refused while stopping. The fade is on the glyph, never on the button, whose ring it would halve.
const CONTROL_REFUSED = 'cursor-not-allowed hover:bg-transparent';
const GLYPH_REFUSED = 'opacity-50';
const ICON = 'size-3';
// The words never wrap; in a narrow box the label gives way. Not on the chip, whose tooltips would
// inherit it when they are drawn in place.
const WORD = 'whitespace-nowrap';
const STOPPING_WORD = 'hidden motion-reduce:inline';
const PAUSED_WORD_STOPPING = 'motion-reduce:hidden';
const TIP_NAME = 'block font-bold';
const TIP_HINT = 'block font-normal';

/**
 * The busy button's guard for a click and a middle click: a refused press ends at the button, ahead
 * of every handler on it. Keys and the pointer going down are refused below, once they are tracked.
 */
const GUARD = {
    onClickCapture: refusePress,
    onAuxClickCapture: refusePress,
};

/**
 * A control inside its tooltip. The tooltip opens on its focus only when no pointer is behind it;
 * a prevented default is what the library reads as a veto. The tooltip adds its own id to the `aria-describedby` of its
 * trigger while it is open; the button leaves that out, because the tooltip repeats the button's
 * name and the hint, and writes the hint's own hidden element instead.
 */
function ControlButton({
    describedBy,
    refused,
    busy = false,
    pointer,
    ...given
}: ComponentPropsWithRef<'button'> & {
    pointer: PointerTracker;
    describedBy?: string;
    refused: boolean;
    busy?: boolean;
}) {
    return (
        <button
            {...given}
            type="button"
            aria-describedby={describedBy}
            aria-disabled={refused || undefined}
            aria-busy={busy || undefined}
            {...(refused ? GUARD : {})}
            onPointerDownCapture={(event: PointerEvent) => {
                pointer.down();
                if (refused) refusePointer(event);
            }}
            onMouseDownCapture={pointer.down}
            onKeyDownCapture={(event: KeyboardEvent) => {
                pointer.key();
                if (refused) refuseKey(event);
            }}
            onFocus={(event) => {
                if (pointer.focused()) event.preventDefault();
                given.onFocus?.(event);
            }}
        />
    );
}

/**
 * A chip with a running clock for a piece of work, and pause and stop. It is the session
 * family's idle-timer chip's sibling and shares its look and nothing else: that one counts down
 * to a sign-out from a monitor, this one counts up from a start time the caller owns. State,
 * start time and earlier time all enter by props and leave by callbacks; the chip never changes
 * `state` itself, so the time survives a reload and a second tab.
 *
 * CLOCK. While `state` is `running` and the tab is visible, a one-second interval re-reads
 * `Date.now()`. The shown time is always `timerElapsedMs` over that reading (timestamps, never
 * counted ticks), so a throttled or sleeping tab cannot make it drift. The interval stops while
 * the tab is hidden, on leaving `running` and on unmount, and the effect that owns it cleans up
 * after itself, so StrictMode's second run leaves exactly one. On return the chip shows the true
 * time at once.
 *
 * STATES. Running is the info tone: a pulsing dot (still under reduced motion), the time, the
 * label and the controls. Paused is the resting ground: a pause glyph in place of the dot, the
 * time, the word "Paused", the label and the controls. Idle is the start button. A control is
 * drawn only when its callback is given: `onPause` while running, `onResume` while paused,
 * `onStop` while running or paused, `onStart` while idle; idle with no `onStart` draws nothing
 * visible.
 *
 * ANNOUNCEMENTS. The chip is a `role="timer"`, which is not live, so a tick is never read. A
 * persistent polite status region beside it says "Timer running", "Timer paused" or "Timer
 * stopped" once per change of `state` after the mount, and "Stopping…" when `stopping` turns on. It
 * stays mounted when the chip turns into the start button, so "Timer stopped" is heard. A chip its
 * caller takes off the page says nothing: it cannot tell a stop from a page left meanwhile. So
 * after a stop keep it mounted with `state="idle"`, which draws nothing visible without `onStart`,
 * or say it yourself.
 *
 * FOCUS. Pause and resume are one button whose name and glyph switch, so focus stays on it. When
 * a change of `state` removes the control the keyboard rested on, and focus fell to the page
 * body, the chip hands it on: stop to start or the toggle, start to the toggle or stop, the
 * toggle (a `pause` given without `resume`, or the reverse) to stop or start, and the label, linked
 * or cut, to start. Focus elsewhere on the page is left alone, and a control that stays keeps being
 * tracked.
 *
 * NAME. The running chip names its label and the time its current span began, in the
 * provided language, else the `<html lang>` locale (German when it is empty or a tag `Intl`
 * refuses, as the sparkline's number format and the date components do). After a resume that is
 * when the last span began.
 *
 * CONTROL NAMES. On a chip with a `label` the pause, resume and stop buttons name it, in their name
 * and their tooltip ("Stop the timer for Job #1042", the `timerChip…For` labels); without one they
 * keep the plain words (`timerChipStop` and its siblings). An application that worded a plain one
 * and left its `…For` at the default keeps its own words on a labelled chip too, one button at a
 * time, until it words the `…For`; one that lays its own plain word over a whole catalogue gets the
 * catalogue's `…For`, and words that as well.
 *
 * LABEL. It is cut at 16 characters' width. While it is cut, and only then, a tooltip shows all of
 * it on hover and on keyboard focus: a plain label is then a tab stop and a tap opens the tooltip,
 * while a link keeps its own press and its tap follows it. The label finds its own direction
 * (`dir="auto"`), so a name in another script than the page's keeps its beginning.
 *
 * STOPPING. The caller turns `stopping` on with its request and off with the answer. The stop
 * button then holds a spinner at full strength, is `aria-busy` and `aria-disabled`, keeps its name
 * and its focus and refuses every press; pause and resume are refused as well, their glyph faded
 * and their focus ring whole, because a pause that arrives after a stop is a race. The clock keeps
 * running, which is true until the stop has happened. Under reduced motion the still spinner is
 * joined by the word "Stopping…", in place of "Paused" on a paused chip. `stopping` turned off
 * with the timer still there is a stop that failed: the square returns, the focus stays and the
 * status says "Timer running" or "Timer paused" again; the reason is the caller's to say. Keep
 * `stopping` on until the new `state` is there, or the chip says so just before "Timer stopped".
 *
 * TOOLTIPS. Pause, resume and stop each show their name in a tooltip, and stop shows `stopHint` on
 * a second line. While stopping, stop's first line reads "Stopping…". The tooltips are for the
 * eye: each button keeps its `aria-label`, and the hint reaches assistive technology through a
 * hidden element the stop button's `aria-describedby` names whether or not the tooltip is open, so
 * the open tooltip is not added and the name and the hint are each heard once. They open on hover
 * and on keyboard focus only: a tap opens none, on a refused control either, and nor does a focus
 * the chip hands on after a pointer press.
 *
 * The attributes you pass and `className` land on the root; `data-slot` and `data-state` are
 * written after them, and `ref` reaches the root. The label link is drawn through the
 * application's link door (`LinkDoorProvider`), else as an anchor handed `href`; `to` may be a
 * route object, and one no link can be drawn for leaves the label plain text. `onNavigate`
 * routes a string `to` and overrides the door.
 */
export function TimerChip({
    state = 'idle',
    startedAt,
    elapsed = 0,
    label,
    to,
    onNavigate,
    precision = 'seconds',
    stopping = false,
    stopHint,
    onStart,
    onPause,
    onResume,
    onStop,
    className,
    ref,
    ...rest
}: TimerChipProps) {
    const labels = useFamilyLabels(TIMER_CHIP_LABELS);
    const provided = useUiLanguage();
    const linkDoor = useLinkDoor();
    const [, setTick] = useState(0);
    const [status, setStatus] = useState('');
    /** Whether a stop is under way: `stopping` means nothing on an idle chip. */
    const stoppingNow = stopping && state !== 'idle';
    // One key for what is said, so a stop that ends says the state it ended in, once: stopped, or
    // running or paused again.
    const said = stoppingNow ? 'stopping' : state;
    const previous = useRef<typeof said>(said);
    /** The hint's words, or `null` for none: a blank hint is no hint. */
    const hint = stopHint?.trim() ? stopHint : null;
    const hintId = useId();
    // Read in the render itself, so the first frame after a change of state is already true; the
    // interval only asks for the next render.
    // eslint-disable-next-line react-hooks/purity -- the clock is the point of this component
    const now = Date.now();
    const startedMs = startedAt instanceof Date ? startedAt.getTime() : startedAt;

    useEffect(() => {
        let interval: ReturnType<typeof setInterval> | undefined;
        const halt = () => {
            if (interval !== undefined) clearInterval(interval);
            interval = undefined;
        };
        // Re-reads the clock and (re)starts the interval when the chip runs in a visible tab.
        const sync = () => {
            halt();
            if (state !== 'running') return;
            setTick((tick) => tick + 1);
            if (document.visibilityState !== 'visible') return;
            interval = setInterval(() => setTick((tick) => tick + 1), 1000);
        };
        sync();
        document.addEventListener('visibilitychange', sync);
        return () => {
            document.removeEventListener('visibilitychange', sync);
            halt();
        };
    }, [state, startedMs]);

    useEffect(() => {
        if (previous.current === said) return;
        previous.current = said;
        setStatus(
            {
                running: labels.timerChipAnnounceRunning,
                paused: labels.timerChipAnnouncePaused,
                idle: labels.timerChipAnnounceStopped,
                stopping: labels.timerChipStopping,
            }[said],
        );
    }, [said, labels]);

    const time = formatTimerElapsed(timerElapsedMs({ state, startedAt, elapsed, now }), precision);

    const startedTime = (): string => {
        const date = new Date(startedAt === undefined ? now : startedAt);
        const when = Number.isFinite(date.getTime()) ? date : new Date(now);
        const options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
        try {
            // The provided language, else the page's; German when both are empty or a tag `Intl`
            // refuses, as the sparkline's number format and the date components do.
            return new Intl.DateTimeFormat(
                provided || document.documentElement.lang || 'de',
                options,
            ).format(when);
        } catch {
            return new Intl.DateTimeFormat('de', options).format(when);
        }
    };

    const name =
        state === 'running'
            ? label
                ? formatLabel(labels.timerChipRunning, { label, time: startedTime() })
                : formatLabel(labels.timerChipRunningUnnamed, { time: startedTime() })
            : label
              ? formatLabel(labels.timerChipPausedName, { label })
              : labels.timerChipPausedUnnamed;

    const link = linkDoor(to, { onNavigate, addressOnly: true });
    const Label: ElementType = link === null ? 'span' : link.as;
    const followLink = (event: MouseEvent<HTMLElement>) => {
        link?.follow(event);
    };

    const showToggle = state === 'running' ? !!onPause : state === 'paused' ? !!onResume : false;
    const showStop = state !== 'idle' && !!onStop;
    const hasControls = showToggle || showStop;
    /**
     * What a control is called: with a `label` the words that name it, unless the application
     * worded only the plain ones, whose wording is then kept.
     */
    const controlName = (plain: ControlLabel): string => {
        const named = `${plain}For` as const;
        const plainOnly =
            labels[plain] !== TIMER_CHIP_LABELS[plain] &&
            labels[named] === TIMER_CHIP_LABELS[named];
        return label && !plainOnly ? formatLabel(labels[named], { label }) : labels[plain];
    };
    /** What pause and resume are called, in their name and their tooltip. */
    const toggleName = controlName(state === 'running' ? 'timerChipPause' : 'timerChipResume');
    const stopName = controlName('timerChipStop');
    /** The first line of stop's tooltip. */
    const stopTip = stoppingNow ? labels.timerChipStopping : stopName;

    // The control the keyboard last rested on, so a swap that removes it can hand the focus on.
    // Cleared when focus leaves the chip; removing a focused element fires no such event.
    const root = useRef<HTMLDivElement>(null);
    const rootRef = useComposedRef(root, ref);
    const focused = useRef<TimerControl | null>(null);
    const [pointer] = useState(trackPointer);
    const lastState = useRef(state);
    useLayoutEffect(() => {
        if (lastState.current === state) return;
        lastState.current = state;
        const had = focused.current;
        const el = root.current;
        const active = document.activeElement;
        // The control stayed (the toggle, or stop through an outside pause): keep tracking it.
        if (el && active && el.contains(active)) {
            focused.current = timerControlOf(active);
            return;
        }
        focused.current = null;
        if (!had || !el || (active && active !== document.body)) return;
        pointer.hand(timerSuccessor(el, had));
    }, [state, pointer]);

    return (
        <div
            {...rest}
            ref={rootRef}
            onFocus={(event) => {
                rest.onFocus?.(event);
                focused.current = timerControlOf(event.target as Element);
            }}
            onBlur={(event) => {
                rest.onBlur?.(event);
                focused.current = null;
            }}
            data-slot="timer-chip"
            data-state={state}
            className={cn(ROOT, className)}
        >
            {state !== 'idle' ? (
                <span
                    role="timer"
                    aria-label={name}
                    className={cn(
                        CHIP,
                        'ps-2',
                        hasControls ? 'pe-[3px]' : 'pe-2',
                        state === 'running'
                            ? [stateToneEdgeClasses.info, stateToneClasses.info]
                            : RESTING,
                    )}
                >
                    {state === 'running' ? (
                        <span data-slot="timer-chip-dot" aria-hidden="true" className={DOT} />
                    ) : (
                        <PauseIcon className={cn(ICON, 'shrink-0')} />
                    )}
                    <span
                        data-slot="timer-chip-time"
                        className={cn(TIME, state === 'paused' && 'text-foreground')}
                    >
                        {time}
                    </span>
                    {stoppingNow ? (
                        <span data-slot="timer-chip-stopping" className={cn(WORD, STOPPING_WORD)}>
                            {labels.timerChipStopping}
                        </span>
                    ) : null}
                    {state === 'paused' ? (
                        <span className={cn(WORD, stoppingNow && PAUSED_WORD_STOPPING)}>
                            {labels.timerChipPausedWord}
                        </span>
                    ) : null}
                    {label ? (
                        <Tooltip
                            as="label"
                            onlyWhenTruncated
                            openOnPress={link === null}
                            trigger={
                                <Label
                                    {...(link ? { ...link.props, onClick: followLink } : {})}
                                    data-slot="timer-chip-label"
                                    dir="auto"
                                    className={cn(LABEL, link ? LINK : LABEL_FOCUS)}
                                >
                                    {label}
                                </Label>
                            }
                            content={label}
                        />
                    ) : null}
                    {hasControls ? (
                        <span data-slot="timer-chip-controls" className={CONTROLS}>
                            {showToggle ? (
                                <Tooltip
                                    trigger={
                                        <ControlButton
                                            data-slot={
                                                state === 'running'
                                                    ? 'timer-chip-pause'
                                                    : 'timer-chip-resume'
                                            }
                                            aria-label={toggleName}
                                            pointer={pointer}
                                            refused={stoppingNow}
                                            className={cn(CONTROL, stoppingNow && CONTROL_REFUSED)}
                                            onClick={() =>
                                                state === 'running' ? onPause?.() : onResume?.()
                                            }
                                        >
                                            {state === 'running' ? (
                                                <PauseIcon
                                                    className={cn(
                                                        ICON,
                                                        stoppingNow && GLYPH_REFUSED,
                                                    )}
                                                />
                                            ) : (
                                                <PlayIcon
                                                    className={cn(
                                                        ICON,
                                                        stoppingNow && GLYPH_REFUSED,
                                                    )}
                                                />
                                            )}
                                        </ControlButton>
                                    }
                                    content={toggleName}
                                />
                            ) : null}
                            {showStop ? (
                                <>
                                    <Tooltip
                                        trigger={
                                            <ControlButton
                                                data-slot="timer-chip-stop"
                                                aria-label={stopName}
                                                describedBy={hint === null ? undefined : hintId}
                                                pointer={pointer}
                                                refused={stoppingNow}
                                                busy={stoppingNow}
                                                className={cn(CONTROL, stoppingNow && CONTROL_BUSY)}
                                                onClick={() => onStop()}
                                            >
                                                {stoppingNow ? (
                                                    <Spinner className={ICON} />
                                                ) : (
                                                    <SquareIcon className={ICON} />
                                                )}
                                            </ControlButton>
                                        }
                                        content={
                                            hint === null ? (
                                                stopTip
                                            ) : (
                                                <>
                                                    <span className={TIP_NAME}>{stopTip}</span>{' '}
                                                    <span className={TIP_HINT}>{hint}</span>
                                                </>
                                            )
                                        }
                                    />
                                    {hint !== null ? (
                                        <span id={hintId} hidden data-slot="timer-chip-stop-hint">
                                            {hint}
                                        </span>
                                    ) : null}
                                </>
                            ) : null}
                        </span>
                    ) : null}
                </span>
            ) : onStart ? (
                <button
                    type="button"
                    data-slot="timer-chip-start"
                    className={cn(CHIP, START)}
                    onPointerDownCapture={pointer.down}
                    onMouseDownCapture={pointer.down}
                    onKeyDownCapture={pointer.key}
                    onFocus={() => void pointer.focused()}
                    onClick={() => onStart()}
                >
                    <PlayIcon className={cn(ICON, 'shrink-0')} />
                    {labels.timerChipStart}
                </button>
            ) : null}
            <span
                data-slot="timer-chip-status"
                role="status"
                aria-live="polite"
                className="sr-only"
            >
                {status}
            </span>
        </div>
    );
}
