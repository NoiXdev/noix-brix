import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button, ConfirmDialog, FormField, Input } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { repairJobs } from '../../../playground/src/fixtures/workshop';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, goes, need } from '../../../playground/src/lib/mediaDrive';

const headline = repairJobs[0];
const subject = `${headline?.service} · ${headline?.bike}`;

/**
 * What the page hands the contrast instrument on top of the resting page. The dialog draws
 * nothing until it is open and the engine portals it to `document.body`, so without this state
 * the panel - `--popover`, a different ground from the page and in dark a lighter one - would
 * be measured as a page with no dialog on it.
 *
 * The state opens the dialog that has every coloured part at once: the destructive confirm
 * button, the warning band with its full-strength edge, the refusal text and the subject.
 *
 * The page keeps its flags in component state, so the state does what a person does: a click on
 * the opener, then a wait for the panel. It throws, naming the test id it looked for, when the
 * panel is not on the page: a state that quietly does nothing is measured as a clean surface
 * under its own name, which is worse than no answer.
 */
const MEASURED = 'confirm-dialog-measured';
const CHECKING = 'confirm-dialog-checking';
const BATCH = 'confirm-dialog-batch';
const JOBS = 38;

/**
 * The batch dialog's state lives in the component, so the open state below reaches it through
 * this hook, which the page sets while it is mounted: `true` holds the batch busy at 12 of 38
 * with no timer behind it, `false` puts it away. It is for the walk only, no button reaches it,
 * so nobody is left behind a dialog that is locked while busy.
 */
let holdBatch: ((on: boolean) => void) | null = null;
/** The same for the dialog whose consequences load: held with no timer behind it. */
let holdLookup: ((on: boolean) => void) | null = null;

/** The one button on the page whose text is exactly `text`; a throw naming it otherwise. */
function buttonNamed(text: string): HTMLElement {
    const hits = [...document.querySelectorAll<HTMLElement>('button')].filter(
        (b) => b.textContent?.trim() === text,
    );
    if (hits.length !== 1) {
        throw new Error(
            `${hits.length} buttons reading "${text}" on the page, expected exactly one`,
        );
    }
    return hits[0]!;
}

const openStates: OpenState[] = [
    {
        name: 'the destructive confirmation open',
        open: async () => {
            buttonNamed('After a refusal').click();
            await appears(MEASURED, 'a click on "After a refusal"');
        },
        close: async () => {
            const cancel = need(MEASURED).querySelector<HTMLElement>(
                '[data-testid="confirm-dialog-cancel"]',
            );
            if (!cancel) throw new Error(`no Cancel button inside "${MEASURED}"`);
            cancel.click();
            await goes(MEASURED, 'a click on its Cancel button');
        },
    },
    {
        name: 'the dialog while its consequences load',
        open: async () => {
            if (!holdLookup) throw new Error('the confirm dialog page is not mounted');
            holdLookup(true);
            await appears(CHECKING, 'holding the lookup');
        },
        close: async () => {
            if (!holdLookup) throw new Error('the confirm dialog page is not mounted');
            holdLookup(false);
            await goes(CHECKING, 'letting the lookup go');
        },
    },
    // The batch dialog held part-way: the line is `--primary` on its track, drawn only while
    // `busy`, and a running batch would still be moving while the walk reads.
    {
        name: 'the busy dialog at 12 of 38',
        open: async () => {
            if (!holdBatch) throw new Error('the confirm dialog page is not mounted');
            holdBatch(true);
            await appears(BATCH, 'holding the batch dialog busy');
        },
        close: async () => {
            if (!holdBatch) throw new Error('the confirm dialog page is not mounted');
            holdBatch(false);
            await goes(BATCH, 'letting the batch dialog go');
        },
    },
];

export function ConfirmDialogView() {
    const [destructive, setDestructive] = useState(false);
    const [neutral, setNeutral] = useState(false);
    const [running, setRunning] = useState(false);
    const [refused, setRefused] = useState(false);
    const [lastAction, setLastAction] = useState('Nothing confirmed yet.');
    const [busy, setBusy] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [ending, setEnding] = useState(false);
    const [secondFactor, setSecondFactor] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [note, setNote] = useState(headline?.note ?? '');

    // What goes with a job, looked up as the dialog opens: the page's answer, or none.
    const [checking, setChecking] = useState(false);
    const [checkPending, setCheckPending] = useState(false);
    const [consequence, setConsequence] = useState<string>();
    const lookup = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    function askWithLookup(answer?: string): void {
        setChecking(true);
        setCheckPending(true);
        setConsequence(undefined);
        clearTimeout(lookup.current);
        lookup.current = setTimeout(() => {
            setCheckPending(false);
            setConsequence(answer);
        }, 2000);
    }
    // Closing the dialog drops the lookup, and so does leaving the page.
    useEffect(() => {
        if (!checking) clearTimeout(lookup.current);
    }, [checking]);
    useEffect(() => () => clearTimeout(lookup.current), []);

    const [archiving, setArchiving] = useState(false);
    const [archiveBusy, setArchiveBusy] = useState(false);
    const [archiveDone, setArchiveDone] = useState(0);
    const [waiting, setWaiting] = useState(false);
    const [waitingBusy, setWaitingBusy] = useState(false);

    // The pending round trip, cleared when the page goes, so nothing updates after unmount.
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // Every other timer a demo starts, cleared the same way.
    const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
    useEffect(() => {
        const running = timers.current;
        return () => {
            clearTimeout(pending.current);
            for (const id of running) {
                clearTimeout(id);
                clearInterval(id);
            }
            running.clear();
        };
    }, []);
    useEffect(() => {
        // Flushed at once, as a click's updates are: a state driven from outside an event would
        // otherwise be queued and a test that wraps the drive in `act` would never see it land.
        holdBatch = (on) => {
            flushSync(() => {
                setArchiving(on);
                setArchiveBusy(on);
                setArchiveDone(on ? 12 : 0);
            });
        };
        holdLookup = (on) => {
            flushSync(() => {
                setChecking(on);
                setCheckPending(on);
            });
        };
        return () => {
            holdBatch = null;
            holdLookup = null;
        };
    }, []);

    /**
     * Stands in for a batch on the server: it is the page, not the dialog, that sets `busy`,
     * feeds `progress` and `progressLabel`, and closes the dialog when the work is done.
     */
    function archiveJobs(): void {
        if (archiveBusy) return;
        setArchiveBusy(true);
        setArchiveDone(0);
        let done = 0;
        const id = setInterval(() => {
            done += 1;
            setArchiveDone(done);
            if (done < JOBS) return;
            clearInterval(id);
            timers.current.delete(id);
            // One beat on a full line before the dialog goes.
            const end = setTimeout(() => {
                timers.current.delete(end);
                setArchiveBusy(false);
                setArchiving(false);
                setLastAction(`${JOBS} collected jobs were archived.`);
            }, 400);
            timers.current.add(end);
        }, 80);
        timers.current.add(id);
    }

    // The count in flight, so that closing the dialog can abandon it.
    const shelfCount = useRef<ReturnType<typeof setTimeout> | null>(null);

    /**
     * The same, with no length to report: the line sweeps until the answer comes. The dialog keeps
     * Cancel live while it runs (`cancelWhileBusy`), and closing it abandons the count.
     */
    function checkShelf(): void {
        if (waitingBusy) return;
        setWaitingBusy(true);
        const end = setTimeout(() => {
            timers.current.delete(end);
            shelfCount.current = null;
            setWaitingBusy(false);
            setWaiting(false);
            setLastAction('The shelf count matches the books.');
        }, 2500);
        shelfCount.current = end;
        timers.current.add(end);
    }

    function answerShelf(next: boolean): void {
        setWaiting(next);
        const end = shelfCount.current;
        if (next || end === null) return;
        clearTimeout(end);
        timers.current.delete(end);
        shelfCount.current = null;
        setWaitingBusy(false);
        setLastAction('The shelf count was abandoned.');
    }

    /** Stands in for a server round trip, so the busy state can be watched. */
    function confirmDelete(): void {
        setBusy(true);
        // A press that reaches this before `busy` renders replaces the round trip, never adds one.
        clearTimeout(pending.current);
        pending.current = setTimeout(() => {
            setBusy(false);
            setRunning(false);
            setLastAction('The job was deleted.');
        }, 1200);
    }

    return (
        <FamilyPage
            family="confirm-dialog"
            crumb="Structure & overlays · Confirm dialog"
            title="Confirm dialog"
            openStates={openStates}
            lead="The one question asked before something that is hard to take back. It names what is
              about to happen and to what, and has two answers. The focus starts on Cancel, so
              Enter never deletes. It does not close itself when you confirm: you do, once the
              server has agreed, and until then it can show why it refused. While it is busy it
              can also show how far the work has come, or that it is still going, and you close
              it when the work ends."
            variants={
                <DemoBlock
                    title="Destructive and neutral"
                    note="A destructive confirmation paints its button with the destructive role and is
                      announced as an alert dialog. A neutral one is a plain dialog with the
                      primary button. Neither has a close cross: the two buttons are the answer,
                      and Escape is the same as Cancel."
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <Button variant="outline" onClick={() => setDestructive(true)}>
                            Delete the job
                        </Button>
                        <Button variant="outline" onClick={() => setNeutral(true)}>
                            Change its state
                        </Button>
                        <span className="text-muted-foreground text-sm">{lastAction}</span>
                    </div>

                    <ConfirmDialog
                        open={destructive}
                        onOpenChange={setDestructive}
                        tone="danger"
                        title="Delete the repair job?"
                        subject={subject}
                        description="This cannot be undone."
                        warning="The job's notes and photos are deleted with it."
                        confirmLabel="Delete"
                        onConfirm={() => {
                            setDestructive(false);
                            setLastAction('The job was deleted.');
                        }}
                    />
                    <ConfirmDialog
                        open={neutral}
                        onOpenChange={setNeutral}
                        title="Mark the job as collected?"
                        subject={subject}
                        description="The customer is told it is ready."
                        onConfirm={() => {
                            setNeutral(false);
                            setLastAction('The job was marked as collected.');
                        }}
                    />
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="A note beside the warning"
                        note="Advice that is neither the description nor a consequence of confirming goes
                      in a note: neutral in every tone, after the warning and before a refusal,
                      one paragraph per string. A screen reader hears it with the description
                      when the dialog opens. A description that names what it acts on in bold
                      goes in `children`, in the description's ink."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={() => setEnding(true)}>
                                End the session
                            </Button>
                            <Button variant="outline" onClick={() => setSecondFactor(true)}>
                                Require a second factor
                            </Button>
                            <Button variant="outline" onClick={() => setSigningOut(true)}>
                                Sign out the tablet
                            </Button>
                        </div>

                        <ConfirmDialog
                            open={ending}
                            onOpenChange={setEnding}
                            title="End this session?"
                            subject="Front desk tablet · Workshop"
                            description="The tablet is signed out right away and has to sign in again."
                            note="If you do not recognise this device, end the session and change your password."
                            confirmLabel="End session"
                            onConfirm={() => setEnding(false)}
                        />
                        <ConfirmDialog
                            open={secondFactor}
                            onOpenChange={setSecondFactor}
                            title="Require a second factor?"
                            description="You are signed out now and sign in again with your password and a code."
                            note={[
                                'The setting itself is saved.',
                                'If you have no second factor yet, set one up before you sign out.',
                            ]}
                            confirmLabel="Turn on"
                            onConfirm={() => setSecondFactor(false)}
                        />
                        <ConfirmDialog
                            open={signingOut}
                            onOpenChange={setSigningOut}
                            title="Sign out this device?"
                            note="If you do not recognise this device, sign it out and change your password."
                            confirmLabel="Sign out"
                            onConfirm={() => setSigningOut(false)}
                        >
                            <strong>Front desk tablet</strong> is signed out right away and has to
                            sign in again.
                        </ConfirmDialog>
                    </DemoBlock>
                    <DemoBlock
                        title="While the consequences load"
                        note="The page opens the dialog at once and looks up what goes with the job. With `pending`
                      the confirm button is held and says why, on hover, on keyboard focus and to a
                      screen reader, and two grey lines stand where the warning goes. Cancel, Escape
                      and a press outside stay live. The warning then takes the place and is read
                      out once; when nothing depends on the job the lines just go."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button
                                variant="outline"
                                onClick={() =>
                                    askWithLookup('Two parts orders and one booking go with it.')
                                }
                            >
                                Delete a job with orders
                            </Button>
                            <Button variant="outline" onClick={() => askWithLookup()}>
                                Delete a job with none
                            </Button>
                        </div>

                        <ConfirmDialog
                            open={checking}
                            onOpenChange={setChecking}
                            data-testid={CHECKING}
                            tone="danger"
                            title="Delete the repair job?"
                            subject={subject}
                            description="This cannot be undone."
                            pending={checkPending}
                            warning={consequence}
                            confirmLabel="Delete"
                            onConfirm={() => setChecking(false)}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Running, and refused"
                        note="While the action runs both buttons are locked and Escape does nothing, so a
                      second click cannot send a second request. The refusal is shown in place
                      with the decision still on screen; the reader can cancel or try again."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={() => setRunning(true)}>
                                While it runs
                            </Button>
                            <Button variant="outline" onClick={() => setRefused(true)}>
                                After a refusal
                            </Button>
                        </div>

                        <ConfirmDialog
                            open={running}
                            onOpenChange={setRunning}
                            tone="danger"
                            title="Delete the repair job?"
                            subject={subject}
                            busy={busy}
                            confirmLabel="Delete"
                            onConfirm={confirmDelete}
                        />
                        <ConfirmDialog
                            open={refused}
                            onOpenChange={setRefused}
                            data-testid={MEASURED}
                            tone="danger"
                            title="Delete the repair job?"
                            subject={subject}
                            description="This cannot be undone."
                            warning="The job's notes and photos are deleted with it."
                            note="The customer is not told: send the message from the job first."
                            error="A job with parts on order cannot be deleted."
                            confirmLabel="Delete"
                            onConfirm={() => setRefused(true)}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Busy with progress"
                        note="A batch of 38 jobs: the page sets `busy`, feeds `progress` as a fraction and
                      `progressLabel` as the words under the line, and closes the dialog when the
                      last job is done. The line is drawn only while busy; the buttons stay locked
                      and Escape does nothing. With a `progress` of `null` the line sweeps instead,
                      for work whose length nobody knows, and holds still under reduced motion.
                      The shelf count can be abandoned: with `cancelWhileBusy` Cancel, Escape and
                      a press outside close it while it runs, and the page drops the count."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={() => setArchiving(true)}>
                                Archive 38 jobs
                            </Button>
                            <Button variant="outline" onClick={() => setWaiting(true)}>
                                Count the shelf
                            </Button>
                        </div>

                        <ConfirmDialog
                            open={archiving}
                            onOpenChange={setArchiving}
                            data-testid={BATCH}
                            title="Archive the collected jobs?"
                            subject={`${JOBS} collected jobs`}
                            description="They leave the bench list and stay searchable."
                            confirmLabel="Archive"
                            busy={archiveBusy}
                            progress={archiveDone / JOBS}
                            progressLabel={`${archiveDone} of ${JOBS}`}
                            onConfirm={archiveJobs}
                        />
                        <ConfirmDialog
                            open={waiting}
                            onOpenChange={answerShelf}
                            title="Count the shelf against the books?"
                            description="The shop's server compares every part."
                            confirmLabel="Count"
                            busy={waitingBusy}
                            cancelWhileBusy
                            progress={null}
                            progressLabel="Waiting for the server"
                            onConfirm={checkShelf}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a form's own buttons"
                    note="The usual place: a destructive action at the foot of an edit form, kept apart
                      from Save. The confirmation covers the form while it asks."
                >
                    <FormField label="Job note">
                        {({ id }) => <Input id={id} value={note} onValueChange={setNote} />}
                    </FormField>
                    <div className="mt-3 flex justify-between gap-2">
                        <Button variant="outline" onClick={() => setRemoving(true)}>
                            Delete the job
                        </Button>
                        <Button>Save</Button>
                    </div>
                    <ConfirmDialog
                        open={removing}
                        onOpenChange={setRemoving}
                        tone="danger"
                        title="Delete the repair job?"
                        subject={subject}
                        confirmLabel="Delete"
                        onConfirm={() => setRemoving(false)}
                    />
                </DemoBlock>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>{`<ConfirmDialog
    open={open}
    onOpenChange={setOpen}
    tone="danger"
    title="Delete the repair job?"
    subject="Brake service · Road bike"
    busy={deleting}
    error={refusal}
    onConfirm={remove}
/>`}</code>
                </pre>
            }
        />
    );
}
