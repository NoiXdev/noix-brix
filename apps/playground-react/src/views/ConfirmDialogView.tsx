import { useEffect, useRef, useState } from 'react';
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
];

export function ConfirmDialogView() {
    const [destructive, setDestructive] = useState(false);
    const [neutral, setNeutral] = useState(false);
    const [running, setRunning] = useState(false);
    const [refused, setRefused] = useState(false);
    const [lastAction, setLastAction] = useState('Nothing confirmed yet.');
    const [busy, setBusy] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [note, setNote] = useState(headline?.note ?? '');

    // The pending round trip, cleared when the page goes, so nothing updates after unmount.
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(pending.current), []);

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
              server has agreed, and until then it can show why it refused."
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
                        error="A job with parts on order cannot be deleted."
                        confirmLabel="Delete"
                        onConfirm={() => setRefused(true)}
                    />
                </DemoBlock>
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
