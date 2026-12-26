// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SessionEndReason, SessionPhase } from '../../lib/sessionMonitor';

export interface IdleTimerProps {
    /** Milliseconds until the client deadline. */
    remainingMs: number;
    /** Puts the unit under the number instead of beside it. */
    collapsed?: boolean;
    /** The warning look from this many milliseconds on. `IDLE_TIMER_ORANGE_MS` when absent. */
    warnFromMs?: number;
}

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
    /**
     * A request is in flight: the stay request in the warning, the application's sign-in in the
     * ended dialog. The primary turns busy and the other button unavailable.
     */
    busy?: boolean;
    /**
     * The warning window the monitor was given, so the bar measures it. `SESSION_WARNING_MS`
     * when absent or not a finite number of zero or more, as the monitor reads it; 0 draws an
     * empty bar.
     */
    warningMs?: number;
    /** Replaces the ended dialog's reason sentence, for an end the three reasons do not name. */
    endedText?: string;
    /**
     * Replaces `endedAgainTitle`, the success state's name, in the dialog and in what is said
     * aloud. A blank string counts as absent.
     */
    endedAgainTitle?: string;
    /**
     * Replaces `endedAgainText`, the success state's sentence, in the dialog and in what is
     * said aloud (so a caller can say what was kept). A blank string counts as absent.
     */
    endedAgainText?: string;
    /** The id of a form in the body: the primary then submits it and emits no `signIn`. */
    signInForm?: string;
    /** The person signed in again in place: with phase `active`, the success state stays open. */
    signedInAgain?: boolean;
    /** A `confirmExpiry` question is out: the warning shows the checking line. */
    checking?: boolean;
    /** Draws no sign-out button, in the warning or beside a body. */
    hideLogout?: boolean;
    /**
     * A sentence for a request the warning started that failed, such as the sign-out: drawn
     * under the countdown as an alert while the warning is open. Blank or absent draws
     * nothing.
     */
    error?: string;
}
