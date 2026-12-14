import {
    TIMER_CHIP_LABELS,
    formatLabel,
    formatTimerElapsed,
    timerElapsedMs,
    type LinkTarget,
} from '@noix-dev/brix-core';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ElementType, MouseEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useComposedRef } from '../../lib/Slot';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import { PauseIcon, PlayIcon, SquareIcon } from '../icon';
import { timerControlOf, timerSuccessor } from './focusHandoff';
import type { TimerControl } from './focusHandoff';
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
    /** What is tracked, in the chip and in its name: "Job #1042". */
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
    /** The start button was pressed (the chip is idle). The button is drawn only with this. */
    onStart?: () => void;
    /** The pause button was pressed (the chip is running). The button is drawn only with this. */
    onPause?: () => void;
    /** The resume button was pressed (the chip is paused). The button is drawn only with this. */
    onResume?: () => void;
    /** The stop button was pressed (running or paused). The button is drawn only with this. */
    onStop?: () => void;
};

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
const CONTROLS = 'inline-flex gap-px';
const CONTROL =
    'grid size-5 place-items-center rounded-sm bg-transparent text-current hover:bg-foreground/10 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50';
const ICON = 'size-3';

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
 * stopped" once per change of `state` after the mount, and stays mounted when the chip turns into
 * the start button, so the last of those is heard.
 *
 * FOCUS. Pause and resume are one button whose name and glyph switch, so focus stays on it. When
 * a change of `state` removes the control the keyboard rested on, and focus fell to the page
 * body, the chip hands it on: stop to start or the toggle, start to the toggle or stop, the
 * toggle (a `pause` given without `resume`, or the reverse) to stop or start. Focus elsewhere on
 * the page is left alone, and a control that stays keeps being tracked.
 *
 * NAME. The running chip names its label and the time its current span began, in the
 * provided language, else the `<html lang>` locale (German when it is empty or a tag `Intl`
 * refuses, as the sparkline's number format and the date components do). After a resume that is
 * when the last span began.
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
    const previous = useRef(state);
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
        if (previous.current === state) return;
        previous.current = state;
        setStatus(
            state === 'running'
                ? labels.timerChipAnnounceRunning
                : state === 'paused'
                  ? labels.timerChipAnnouncePaused
                  : labels.timerChipAnnounceStopped,
        );
    }, [state, labels]);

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

    // The control the keyboard last rested on, so a swap that removes it can hand the focus on.
    // Cleared when focus leaves the chip; removing a focused element fires no such event.
    const root = useRef<HTMLDivElement>(null);
    const rootRef = useComposedRef(root, ref);
    const focused = useRef<TimerControl | null>(null);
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
        timerSuccessor(el, had)?.focus();
    }, [state]);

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
                    {state === 'paused' ? <span>{labels.timerChipPausedWord}</span> : null}
                    {label ? (
                        <Label
                            {...(link ? { ...link.props, onClick: followLink } : {})}
                            data-slot="timer-chip-label"
                            className={cn(LABEL, link ? LINK : undefined)}
                        >
                            {label}
                        </Label>
                    ) : null}
                    {hasControls ? (
                        <span data-slot="timer-chip-controls" className={CONTROLS}>
                            {showToggle ? (
                                <button
                                    type="button"
                                    data-slot={
                                        state === 'running'
                                            ? 'timer-chip-pause'
                                            : 'timer-chip-resume'
                                    }
                                    aria-label={
                                        state === 'running'
                                            ? labels.timerChipPause
                                            : labels.timerChipResume
                                    }
                                    className={CONTROL}
                                    onClick={() =>
                                        state === 'running' ? onPause?.() : onResume?.()
                                    }
                                >
                                    {state === 'running' ? (
                                        <PauseIcon className={ICON} />
                                    ) : (
                                        <PlayIcon className={ICON} />
                                    )}
                                </button>
                            ) : null}
                            {showStop ? (
                                <button
                                    type="button"
                                    data-slot="timer-chip-stop"
                                    aria-label={labels.timerChipStop}
                                    className={CONTROL}
                                    onClick={() => onStop()}
                                >
                                    <SquareIcon className={ICON} />
                                </button>
                            ) : null}
                        </span>
                    ) : null}
                </span>
            ) : onStart ? (
                <button
                    type="button"
                    data-slot="timer-chip-start"
                    className={cn(CHIP, START)}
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
