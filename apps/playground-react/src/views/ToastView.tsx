import { useEffect, useState, useSyncExternalStore } from 'react';
import { toast } from '@noix-dev/brix-core';
import { Button, Dialog, FormField, Input, ToastHost } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { repairJobs } from '../../../playground/src/fixtures/workshop';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const headline = repairJobs[0];

// The page the toast links to, under whatever base the application is served from: the host
// draws a plain anchor, so the target has to carry the base itself.
const JOB_PAGE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/dialog`;

/**
 * Auto-dismiss held off while a state is open. This is a margin, not a fix: a success closes
 * after six seconds and the contrast walk reads some 200 ms after opening a state, so at the
 * default duration the walk would have to be thirty times slower for a toast to expire inside
 * it, and no reading depends on this flag. It stays because a slow or throttled pane is the
 * one place that margin could shrink, and `duration` is a public prop. Every state sets it in
 * `open()` and puts it back in `close()`; the host takes it as `duration: null`.
 *
 * The states are module-level, so the flag is too: a small store the page reads.
 */
let held = false;
const listeners = new Set<() => void>();
function hold(next: boolean): void {
    held = next;
    listeners.forEach((listener) => listener());
}
function subscribeHeld(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
const readHeld = (): boolean => held;

/**
 * What the page hands the contrast instrument on top of the resting page. A toast exists only
 * while it is shown, and it is portalled to `document.body`, so without these states the
 * surface - `--popover`, a different ground from the page and in dark a lighter one - would
 * be measured as a page with no toast on it.
 *
 * One state per kind the queue holds: a success (which also carries the link), an error with
 * the fallback wording, and the stack with both kinds at its limit. The queue has no neutral
 * kind to declare; the stack state is the third surface.
 *
 * The surface is looked up when the state is **driven**, not when it is declared, and `show`
 * throws, naming the test id it looked for, when that toast is not on the page after the open:
 * a state that quietly does nothing is measured as a clean surface, and the walk prints a
 * throw as "Not measured".
 */
const find = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

const tick = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The host renders on a store change and a portal; wait for it, briefly. */
async function until(testid: string, present: boolean): Promise<void> {
    await tick(0);
    for (let tries = 0; tries < 20 && (find(testid) !== null) !== present; tries += 1) {
        await tick(10);
    }
}

async function show(testid: string, raise: () => void): Promise<void> {
    toast.clear();
    hold(true);
    // The host reads `duration` before it arms anything, so the prop has to have landed first.
    await tick(0);
    raise();
    await until(testid, true);
    if (find(testid) === null) {
        throw new Error(`no toast with data-testid "${testid}" on the page after open`);
    }
}

async function hide(testid: string): Promise<void> {
    toast.clear();
    hold(false);
    await until(testid, false);
}

const openStates: OpenState[] = [
    {
        name: 'a success with a link',
        open: () =>
            show('toast-success', () =>
                toast.success('Job W-1042 saved', { to: JOB_PAGE, label: 'Open the job →' }),
            ),
        close: () => hide('toast-success'),
    },
    {
        name: 'an error with the fallback wording',
        open: () => show('toast-error', () => toast.error('Saving the job failed')),
        close: () => hide('toast-error'),
    },
    {
        name: 'a full stack of both kinds',
        open: () =>
            show('toast-host', () => {
                toast.success('Brake pads logged');
                toast.error('The part is out of stock', 'The shelf shows none left.');
                toast.success('Job W-1043 saved', { to: JOB_PAGE });
            }),
        close: () => hide('toast-host'),
    },
];

function saved(): void {
    toast.success('Job note saved', { to: JOB_PAGE, label: 'Open the job →' });
}
function failed(): void {
    toast.error('The job note could not be saved');
}
function reasoned(): void {
    toast.error('The job could not be closed', 'It still has a part on order.');
}
function flood(): void {
    for (const title of ['Chain waxed', 'Tyres pumped', 'Brakes trued', 'Bell fitted']) {
        toast.success(title);
    }
}

export function ToastView() {
    const [editing, setEditing] = useState(false);
    const [note, setNote] = useState(headline?.note ?? '');
    const holding = useSyncExternalStore(subscribeHeld, readHeld);

    useEffect(() => () => toast.clear(), []);

    return (
        <>
            <FamilyPage
                family="toast"
                crumb="Structure & overlays · Toast"
                title="Toast"
                openStates={openStates}
                lead="A short notice that something was saved or failed, in the top corner and over
                  whatever is open. A success closes itself after six seconds and waits while the
                  pointer or the keyboard is on it; an error stays until it is closed, and so does a
                  success that carries a link, whose link would otherwise expire before a keyboard
                  user could reach it. At most three are shown and the oldest goes first. You drive
                  the queue from anywhere and mount one host."
                variants={
                    <DemoBlock
                        title="A success, with and without a link, and an error"
                        note="The left edge and the round badge carry the kind: green for a record that was
                          saved, red for one that failed. The panel is `--popover`. A success can carry
                          a link, which takes the toast away when followed and which stops the clock
                          from being armed at all: the host sits at the end of the tab order, so a
                          six-second link is one nobody arrives at. An error with no wording of its own
                          shows the fallback from the label contract."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button onClick={saved}>Save the note</Button>
                            <Button variant="outline" onClick={reasoned}>
                                Fail with a reason
                            </Button>
                            <Button variant="outline" onClick={failed}>
                                Fail with no reason
                            </Button>
                        </div>
                    </DemoBlock>
                }
                states={
                    <DemoBlock
                        title="The limit, hover and staying put"
                        note="Four successes at once leave three, the oldest gone. Rest the pointer on a
                          success and its clock stops; move off and it runs on with the time it had left.
                          Errors have no clock unless they name a duration."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={flood}>
                                Raise four at once
                            </Button>
                            <Button variant="outline" onClick={() => toast.clear()}>
                                Clear them all
                            </Button>
                        </div>
                    </DemoBlock>
                }
                form={
                    <DemoBlock
                        title="Over an open dialog"
                        note="A toast is drawn above a dialog and outside it. Pressing its close control
                          does not count as a press outside the dialog, so what was typed into the
                          dialog survives: raise an error from inside, then close it."
                    >
                        <Button variant="outline" onClick={() => setEditing(true)}>
                            Edit the note
                        </Button>
                        <Dialog
                            open={editing}
                            onOpenChange={setEditing}
                            title="Edit the job note"
                            footer={
                                <>
                                    <Button variant="outline" onClick={failed}>
                                        Fail to save
                                    </Button>
                                    <Button
                                        onClick={() => {
                                            saved();
                                            setEditing(false);
                                        }}
                                    >
                                        Save
                                    </Button>
                                </>
                            }
                        >
                            <FormField label="Note">
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        aria-describedby={describedBy}
                                        value={note}
                                        onValueChange={setNote}
                                    />
                                )}
                            </FormField>
                        </Dialog>
                    </DemoBlock>
                }
                usage={
                    <DemoBlock title="Usage">
                        <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>{`<ToastHost />  {/* once, near the root */}

import { toast } from '@noix-dev/brix-core';
toast.success('Job saved', { to: '/jobs/1042' });
toast.error('Saving failed', 'The job is closed.');`}</code>
                        </pre>
                    </DemoBlock>
                }
            />

            <ToastHost duration={holding ? null : undefined} />
        </>
    );
}
