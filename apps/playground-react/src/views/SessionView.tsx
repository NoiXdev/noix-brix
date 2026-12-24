import { useEffect, useRef, useState } from 'react';
import {
    Button,
    FormField,
    IDLE_TIMER_ORANGE_MS,
    IdleTimer,
    Input,
    SESSION_WARNING_MS,
    SessionDialogs,
    type SessionEndReason,
    type SessionPhase,
    UiLabelsProvider,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

/**
 * The page stands in for the application: it holds the four values a session monitor would
 * hand the components (phase, time left, end reason, a request in flight) as plain state, and
 * answers their three callbacks. No monitor runs here, so every state can be set by hand and held.
 */
const RESTING_MS = 7_182_000;

const find = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

async function until(present: boolean, testid: string): Promise<void> {
    for (let tries = 0; tries < 20 && (find(testid) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

function opening(label: string, testid: string, set: () => void, undo: () => void): OpenState {
    return {
        name: label,
        open: async () => {
            set();
            await until(true, testid);
            if (find(testid) === null) {
                throw new Error(`no element with data-testid "${testid}" on the page after open`);
            }
        },
        close: async () => {
            undo();
            await until(false, testid);
        },
    };
}

const OTHER_END = 'The bench was handed to the next shift, so this session was closed.';

export function SessionView() {
    const [phase, setPhase] = useState<SessionPhase>('active');
    const [remainingMs, setRemainingMs] = useState(SESSION_WARNING_MS);
    const [reason, setReason] = useState<SessionEndReason | null>(null);
    // The application's own sentence for an end the three reasons do not name.
    const [endedText, setEndedText] = useState<string | undefined>(undefined);
    const [busy, setBusy] = useState(false);
    const [chipMs, setChipMs] = useState(RESTING_MS);
    const [note, setNote] = useState('Chain waxed');
    const [lastAnswer, setLastAnswer] = useState('Nothing answered yet.');
    // The next sign-out from the warning fails, and the warning says so under its countdown.
    const [signOutFails, setSignOutFails] = useState(false);
    const [signOutError, setSignOutError] = useState<string | undefined>(undefined);

    // Signing in again in place: Pavel Idris was signed out after 30 minutes and signs in again
    // in the ended dialog's body. The password is checked by the page; "spokes" is the right one.
    const [againPhase, setAgainPhase] = useState<SessionPhase>('active');
    const [signedInAgain, setSignedInAgain] = useState(false);
    const [checking, setChecking] = useState(false);
    const [password, setPassword] = useState('');
    const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
    const [signingIn, setSigningIn] = useState(false);
    // The kiosk at the counter: a ten-second warning in its own words, with no sign-out.
    const [kioskPhase, setKioskPhase] = useState<SessionPhase>('active');
    const againTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(againTimer.current), []);

    function endForPavel(): void {
        setPassword('');
        setPasswordError(undefined);
        setSignedInAgain(false);
        setAgainPhase('ended');
    }

    function submitPassword(): void {
        if (signingIn) return;
        setPasswordError(undefined);
        setSigningIn(true);
        againTimer.current = setTimeout(() => {
            setSigningIn(false);
            if (password !== 'spokes') {
                setPasswordError('That password is not right. Try again.');
                return;
            }
            // What the monitor's `reauthenticated(lifetime)` does: the clock runs, the flag is set.
            setAgainPhase('active');
            setSignedInAgain(true);
        }, 700);
    }

    function showChecking(): void {
        setAgainPhase('warning');
        setChecking(true);
        againTimer.current = setTimeout(() => setChecking(false), 1500);
    }

    // The pending round trip, cleared when the page goes, so nothing updates after unmount.
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(pending.current), []);

    function showWarning(): void {
        setRemainingMs(90_000);
        setSignOutError(undefined);
        setSignOutFails(false);
        setPhase('warning');
    }

    function showEnded(why: SessionEndReason, text?: string): void {
        setReason(why);
        setEndedText(text);
        setPhase('ended');
    }

    /** Stands in for the keep-alive round trip, so the locked buttons can be watched. */
    function stay(): void {
        setSignOutError(undefined);
        setBusy(true);
        setLastAnswer('Stay signed in: request sent.');
        clearTimeout(pending.current);
        pending.current = setTimeout(() => {
            setBusy(false);
            setPhase('active');
            setLastAnswer('Stay signed in: the session was extended.');
        }, 900);
    }

    function logout(): void {
        if (signOutFails) {
            setSignOutError(undefined);
            setLastAnswer('Sign out now: the request failed.');
            clearTimeout(pending.current);
            pending.current = setTimeout(() => {
                setSignOutError('Signing out failed. Check the connection and try again.');
            }, 400);
            return;
        }
        setLastAnswer('Sign out now: the application would log out.');
        showEnded('idle');
    }

    function signIn(): void {
        setLastAnswer('Sign in again: the application would redirect.');
        setPhase('active');
    }

    /**
     * Both dialogs are absent until the phase asks for them and the engine portals them to the
     * body, so without a declared state the walk measures a page with no dialog on it. The chip
     * is on the page already, in both tones at once (the fixed pair under "The idle chip"), so
     * the resting walk reads both inks and no state is declared for them: the instrument refuses
     * a state that opens nothing, and says so. Each state throws, naming the test id it looked
     * for, when it is not on the page.
     */
    const openStates: OpenState[] = [
        opening('the warning dialog', 'session-warning', showWarning, () => setPhase('active')),
        opening(
            'the signed-out dialog',
            'session-ended',
            () => showEnded('idle'),
            () => setPhase('active'),
        ),
        // The second dialog's ended state while the page checks the password: the primary busy,
        // "Sign out" unavailable. Opened without the round trip, so nothing signs Pavel in.
        opening(
            'the ended dialog while signing in',
            'session-ended',
            () => {
                setSigningIn(true);
                setAgainPhase('ended');
            },
            () => {
                setSigningIn(false);
                setAgainPhase('active');
            },
        ),
    ];

    return (
        <FamilyPage
            family="session"
            crumb="Application · Session"
            title="Session"
            openStates={openStates}
            lead="A chip that counts down to the sign-out, and the two dialogs of a session's life: a
              warning two minutes before the end and a notice once it has ended. Both only draw
              what they are given and call back what the reader chose. The clock, the keep-alive
              request and the redirect are the application's, so this page holds the values by
              hand."
            variants={
                <>
                    <DemoBlock
                        title="The idle chip"
                        note="Whole minutes while a minute or more is left, seconds in the last one. From
                          five minutes (inclusive) it turns to the warning tone; one millisecond
                          above, it rests. `warnFromMs` moves that point: the last chip in the first
                          row warns from ten minutes. `collapsed` puts the unit under the number. The chip sits
                          on the page background, which is the ground its ink is measured on."
                    >
                        <div className="mb-4 flex flex-wrap items-center gap-4">
                            <IdleTimer remainingMs={RESTING_MS} />
                            <IdleTimer remainingMs={IDLE_TIMER_ORANGE_MS + 1} />
                            <IdleTimer remainingMs={IDLE_TIMER_ORANGE_MS} />
                            <IdleTimer remainingMs={59_000} />
                            <IdleTimer remainingMs={IDLE_TIMER_ORANGE_MS} collapsed />
                            <IdleTimer
                                data-testid="chip-warn-from"
                                remainingMs={9 * 60_000}
                                warnFromMs={10 * 60_000}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-4">
                            <IdleTimer remainingMs={chipMs} />
                            <IdleTimer remainingMs={chipMs} collapsed />
                            <Button variant="outline" onClick={() => setChipMs(RESTING_MS)}>
                                Two hours
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => setChipMs(IDLE_TIMER_ORANGE_MS + 1)}
                            >
                                Five minutes and a bit
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => setChipMs(IDLE_TIMER_ORANGE_MS)}
                            >
                                Five minutes
                            </Button>
                            <Button variant="outline" onClick={() => setChipMs(59_000)}>
                                59 seconds
                            </Button>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Warning and signed out"
                        note="Neither closes on Escape or a press outside: the phase is the application's,
                          so the only way out is an answer. The warning's focus opens on staying
                          signed in, not on signing out. A stay request in flight locks both buttons
                          without closing anything. When the sign-out request fails, the page hands
                          the warning an `error`, drawn under the countdown as an alert; the
                          second button shows it."
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <Button variant="outline" onClick={showWarning}>
                                Show the warning
                            </Button>
                            <Button
                                variant="outline"
                                data-testid="warning-fails"
                                onClick={() => {
                                    showWarning();
                                    setSignOutFails(true);
                                }}
                            >
                                Warning, sign-out fails
                            </Button>
                            <Button variant="outline" onClick={() => showEnded('idle')}>
                                Ended: inactivity
                            </Button>
                            <Button variant="outline" onClick={() => showEnded('expired')}>
                                Ended: expired
                            </Button>
                            <Button variant="outline" onClick={() => showEnded('elsewhere')}>
                                Ended: elsewhere
                            </Button>
                            <Button variant="outline" onClick={() => showEnded('idle', OTHER_END)}>
                                Ended: other wording
                            </Button>
                            <span className="text-muted-foreground text-sm">{lastAnswer}</span>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Signing in again in place"
                    note="Pavel Idris was signed out after 30 minutes. The ended dialog holds the page's own
                      password form, so the work on the page survives; the primary submits that
                      form. The right password is spokes; a wrong one says so in the field. Once
                      signed in again the dialog stays open in its success state, worded by the page, until Close; while
                      the page checks the password the primary is busy and Sign out unavailable. The
                      check at zero shows the spinner in place of the countdown; this one gets no
                      answer, so it ends as a failed check."
                >
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" data-testid="again-end" onClick={endForPavel}>
                            Sign Pavel out after 30 minutes
                        </Button>
                        <Button variant="outline" data-testid="again-check" onClick={showChecking}>
                            Show the check at zero
                        </Button>
                        <Button
                            variant="outline"
                            data-testid="again-kiosk"
                            onClick={() => setKioskPhase('warning')}
                        >
                            Show the kiosk&apos;s warning
                        </Button>
                    </div>
                    <SessionDialogs
                        phase={againPhase}
                        remainingMs={0}
                        reason="idle"
                        endedText="Pavel Idris, you were signed out after 30 minutes without activity. Sign in to carry on where you were."
                        endedAgainTitle="Back at the bench"
                        endedAgainText="Your bench notes are kept. If a save failed, save again."
                        signInForm="sign-in-again"
                        signedInAgain={signedInAgain}
                        checking={checking}
                        busy={signingIn}
                        onStay={() => setAgainPhase('active')}
                        onLogout={() => setAgainPhase('active')}
                        onAcknowledge={() => setSignedInAgain(false)}
                    >
                        <form
                            id="sign-in-again"
                            className="grid gap-2"
                            onSubmit={(event) => {
                                event.preventDefault();
                                submitPassword();
                            }}
                        >
                            <FormField label="Password" error={passwordError}>
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        value={password}
                                        onValueChange={setPassword}
                                        type="password"
                                        autoComplete="current-password"
                                        data-testid="again-password"
                                    />
                                )}
                            </FormField>
                        </form>
                    </SessionDialogs>
                    <UiLabelsProvider
                        labels={{ warningTitle: 'Still there?', warningStay: 'Keep going' }}
                    >
                        <SessionDialogs
                            phase={kioskPhase}
                            remainingMs={10_000}
                            reason="idle"
                            warningMs={10_000}
                            hideLogout
                            onStay={() => setKioskPhase('active')}
                        />
                    </UiLabelsProvider>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Over a form with unsaved input"
                    note="The case that decides the warning's wording: someone is typing when it
                      appears. Show the warning, then stay signed in; what was typed is still
                      there. The dialogs are the only instance on the page."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormField label="Job note">
                            {({ id }) => <Input id={id} value={note} onValueChange={setNote} />}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <IdleTimer remainingMs={chipMs} />
                            <Button variant="outline" onClick={showWarning}>
                                Show the warning
                            </Button>
                        </div>
                    </div>
                    <SessionDialogs
                        phase={phase}
                        remainingMs={remainingMs}
                        reason={reason}
                        busy={busy}
                        endedText={endedText}
                        error={signOutError}
                        onStay={stay}
                        onLogout={logout}
                        onSignIn={signIn}
                    />
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`const session = createSessionMonitor({ storageKey: 'my-app.session', keepAlive, logout, signInAgain });

function App() {
    const { phase, reason, remainingMs } = useSessionMonitor(session);
    useEffect(() => { session.start(lifetimeMinutes); return () => session.stop(); }, []);
    return (
        <>
            <IdleTimer remainingMs={remainingMs} />
            <SessionDialogs phase={phase} remainingMs={remainingMs} reason={reason}
                onStay={() => session.stayLoggedIn()} onLogout={() => session.logoutNow()}
                onSignIn={() => session.signInAgain()} />
        </>
    );
}`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
