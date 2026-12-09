import { useRef } from 'react';
import { useUiLabels } from '../../labels';
import {
    SESSION_WARNING_MS,
    formatRemaining,
    type SessionEndReason,
    type SessionPhase,
} from '../../sessionMonitor';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { CircleAlertIcon, TriangleAlertIcon } from '../icon';

export interface SessionDialogsProps {
    /**
     * The monitor's phase, which alone opens the dialogs: `warning` the warning, `ended` the
     * notice, `stopped` and `active` nothing.
     */
    phase: SessionPhase;
    /** Milliseconds until the client deadline; the warning counts it down. */
    remainingMs: number;
    /** Why the session ended; picks the ended dialog's body. */
    reason: SessionEndReason | null;
    /** A stay request is in flight: the action buttons lock. */
    busy?: boolean;
    /**
     * The warning window the monitor was given, so the bar measures it. `SESSION_WARNING_MS`
     * when absent or not a finite number of zero or more, as the monitor reads it; 0 draws an
     * empty bar.
     */
    warningMs?: number;
    /** Replaces the ended dialog's reason sentence, for an end the three reasons do not name. */
    endedText?: string;
    /** The reader chose to stay signed in. */
    onStay?: () => void;
    /** The reader chose to sign out now. */
    onLogout?: () => void;
    /** The reader asked to sign in again after the session ended. */
    onSignIn?: () => void;
}

/**
 * The two dialogs of a session's life, driven by the monitor's phase: a warning while the
 * client deadline is two minutes away, and a notice once the session has ended. State enters by
 * props and leaves by callbacks: the component owns no timer and no open flag, so the phase is the
 * only thing that can open or close either dialog, and it cannot drift from it.
 * `useSessionMonitor` is how an application reads the monitor's three values for it.
 *
 * The ownership rule is ADR 0017.
 *
 * - `warning` opens the warning: a countdown, a bar that follows it, and two answers, `onStay`
 *   and `onLogout`;
 * - `ended` opens the notice, whose body names why (`reason`: inactivity, expiry, or a sign-out
 *   in another window; no reason at all reads as inactivity) and whose one answer is `onSignIn`;
 * - `stopped` and `active` draw nothing. The two are never open together.
 *
 * `busy` is a stay request in flight: both buttons lock, nothing closes.
 *
 * It renders two dialogs side by side and takes no attributes beyond its props: the Vue family
 * renders two roots, where a fallthrough attribute lands on neither.
 *
 * COMPOSITION. Each is `Dialog` and nothing else, the way `ConfirmDialog` composes it: the
 * overlay, the portal, the focus trap and the stacking are its. `hideClose` and `persistent`
 * together, because Escape and a press outside must not dismiss a dialog that is answered with
 * its own buttons, and `role="alertdialog"` because both interrupt. Neither dialog is handed an
 * `onOpenChange`: nothing it could ask for would be honoured, because the phase is the caller's.
 *
 * FOCUS. The ended dialog has one button, which the engine focuses on its own. The warning's
 * focus opens on staying signed in, the safe answer to a dialog that appears while someone is
 * typing; the engine's own default would take the first button, which is the sign-out. The event
 * is cancelled and the focus placed, so reordering the footer cannot make signing out the
 * default.
 *
 * COLOUR. Roles only, no `dark:` branch. The tone rides in a 44px tile: a 10% `--warning` wash
 * with `--warning-on-wash` ink for the warning, the same shape in `--primary` for the ended
 * dialog. The panel is `--popover`, lighter than the page in dark; the tile's glyph is not text
 * and the words are `--foreground` and `--muted-foreground`, so no text rests on a wash here.
 * The bar is a tint and a fill of `--warning` with nothing read on it (the number beside it is
 * the reading).
 */
export function SessionDialogs({
    phase,
    remainingMs,
    reason,
    busy,
    warningMs = SESSION_WARNING_MS,
    endedText: givenEndedText,
    onStay,
    onLogout,
    onSignIn,
}: SessionDialogsProps) {
    const labels = useUiLabels();
    const stay = useRef<HTMLButtonElement>(null);

    function focusStay(event: Event): void {
        event.preventDefault();
        stay.current?.focus();
    }

    const countdown = formatRemaining(remainingMs);
    // The window as the monitor reads it: an invalid value is the default, and 0 an empty bar.
    const span = Number.isFinite(warningMs) && warningMs >= 0 ? warningMs : SESSION_WARNING_MS;
    const barPercent = span > 0 ? Math.min(100, Math.max(0, (remainingMs / span) * 100)) : 0;
    const endedText =
        givenEndedText !== undefined
            ? givenEndedText
            : reason === 'expired'
              ? labels.endedExpired
              : reason === 'elsewhere'
                ? labels.endedElsewhere
                : labels.endedIdle;

    return (
        <>
            <Dialog
                open={phase === 'warning'}
                title={labels.warningTitle}
                description={labels.warningText}
                persistent
                hideClose
                role="alertdialog"
                data-testid="session-warning"
                size="md"
                onOpenAutoFocus={focusStay}
                footer={
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            data-testid="session-logout"
                            disabled={busy}
                            onClick={() => onLogout?.()}
                        >
                            {labels.warningLogout}
                        </Button>
                        <Button
                            ref={stay}
                            type="button"
                            data-testid="session-stay"
                            disabled={busy}
                            onClick={() => onStay?.()}
                        >
                            {labels.warningStay}
                        </Button>
                    </>
                }
            >
                <div className="flex items-start gap-3">
                    <span
                        data-testid="session-warning-tile"
                        className="bg-warning/10 text-warning-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
                    >
                        <TriangleAlertIcon className="size-5" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                        <p className="text-muted-foreground text-sm">{labels.warningText}</p>
                        <p
                            data-testid="session-countdown"
                            className="text-foreground text-2xl font-semibold tabular-nums"
                        >
                            {countdown}
                        </p>
                        <div
                            className="bg-warning/10 h-1.5 overflow-hidden rounded-full"
                            aria-hidden="true"
                        >
                            <div
                                data-testid="session-countdown-bar"
                                className="bg-warning h-full rounded-full"
                                style={{ width: `${barPercent}%` }}
                            />
                        </div>
                    </div>
                </div>
            </Dialog>

            <Dialog
                open={phase === 'ended'}
                title={labels.endedTitle}
                description={endedText}
                persistent
                hideClose
                role="alertdialog"
                data-testid="session-ended"
                size="md"
                footer={
                    <Button
                        type="button"
                        data-testid="session-sign-in"
                        onClick={() => onSignIn?.()}
                    >
                        {labels.endedSignIn}
                    </Button>
                }
            >
                <div className="flex items-start gap-3">
                    <span
                        data-testid="session-ended-tile"
                        className="bg-primary/10 text-primary-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
                    >
                        <CircleAlertIcon className="size-5" />
                    </span>
                    <p data-testid="session-ended-reason" className="text-muted-foreground text-sm">
                        {endedText}
                    </p>
                </div>
            </Dialog>
        </>
    );
}
