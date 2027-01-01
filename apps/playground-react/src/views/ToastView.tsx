import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from '@noix-dev/brix-core';
import {
    Button,
    Dialog,
    FormField,
    Input,
    SegmentedChoice,
    Switch,
    ToastHost,
} from '@noix-dev/brix-react';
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
 * The states are module-level, so the flag is too: a small store the page reads. Leaving the
 * page puts it back, so a page left while a state was open does not come back with every clock
 * switched off; the Vue page's flag is its own per mount.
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

type BarMode = 'edge' | 'inline' | 'none';
const barOptions = [
    { value: 'edge', label: 'edge' },
    { value: 'inline', label: 'inline' },
    { value: 'none', label: 'none' },
];

/**
 * Every timer a demo starts, so that leaving the page stops the simulated work. A task whose
 * timer is gone simply never settles, and the queue is cleared on the way out as well.
 */
const timers = new Set<ReturnType<typeof setTimeout>>();
function later(run: () => void, ms: number): void {
    const id = setTimeout(() => {
        timers.delete(id);
        run();
    }, ms);
    timers.add(id);
}
function every(run: () => void, ms: number): ReturnType<typeof setInterval> {
    const id = setInterval(run, ms);
    timers.add(id);
    return id;
}
function stop(id: ReturnType<typeof setInterval>): void {
    clearInterval(id);
    timers.delete(id);
}
function stopAll(): void {
    for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
    }
    timers.clear();
}

/**
 * What the page hands the contrast instrument on top of the resting page. A toast exists only
 * while it is shown, and it is portalled to `document.body`, so without these states the
 * surface - `--popover`, a different ground from the page and in dark a lighter one - would
 * be measured as a page with no toast on it.
 *
 * Five states: a success (which also carries the link), an error with the fallback wording, the
 * stack with both of those kinds at its limit, a task with measured progress and a task of
 * unknown length. No state shows a timed toast with its countdown running: the note above the
 * two task states says why.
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
        name: 'a notice with an action',
        open: () =>
            show('toast-neutral', () =>
                toast.neutral('3 parts removed', 'Brake pads, chain, bottom bracket', {
                    action: { label: 'Undo', onPress: () => {} },
                    duration: null,
                }),
            ),
        close: () => hide('toast-neutral'),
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
    // A task keeps no clock, so these two hold nothing running but the bar. The measured bar is
    // a transition that ends; the indeterminate bar and the badge's turning circle loop, and the
    // walk does not wait for a loop (`stillSettling` skips an infinite animation), so neither
    // holds the reading. A timed toast with its countdown is deliberately not declared: its
    // bar drains for as long as the toast has a clock and the walk would wait for it.
    {
        name: 'a task with measured progress',
        open: () =>
            show('toast-task', () => {
                const task = toast.task('Importing the parts list', '48 of 120 parts');
                task.progress(0.4, '48 of 120 parts');
            }),
        close: () => hide('toast-task'),
    },
    {
        name: 'a task of unknown length',
        open: () => show('toast-task', () => void toast.task('Syncing the shelf stock')),
        close: () => hide('toast-task'),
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
function warned(): void {
    toast.warning('The chain is nearly worn', 'Swap it at the next service.');
}
/** An undo that has to ask the server, which answers after a while, or refuses. */
function archived(works: boolean): void {
    toast.neutral(
        works ? 'Job W-1043 archived' : 'Job W-1044 archived',
        'It is under Archive now.',
        {
            action: {
                label: 'Undo',
                onPress: async () => {
                    await new Promise((resolve) => later(() => resolve(undefined), 1_500));
                    if (works) return;
                    toast.error(
                        'The job could not be brought back',
                        'The archive does not answer.',
                    );
                    throw new Error('The archive does not answer.');
                },
            },
        },
    );
}
function noticed(): void {
    toast.neutral('The workshop closes at six today', 'Jobs can be picked up until then.');
}

const PARTS = 120;
/** A task that reports how far it has come: the bar fills and the message counts. */
function importParts(): void {
    const task = toast.task('Importing the parts list', `0 of ${PARTS} parts`);
    let done = 0;
    const id = every(() => {
        done = Math.min(PARTS, done + 8);
        task.progress(done / PARTS, `${done} of ${PARTS} parts`);
        if (done === PARTS) {
            stop(id);
            later(
                () =>
                    task.success('Parts list imported', null, {
                        message: `${PARTS} of ${PARTS} parts`,
                    }),
                300,
            );
        }
    }, 250);
}
/** A task with no length to report: the bar sweeps until the outcome arrives. */
function syncShelf(): void {
    const task = toast.task('Syncing the shelf stock');
    later(() => task.success('Shelf stock synced'), 4000);
}
/** A task that gets part of the way and then fails, in place. */
function importSupplier(): void {
    const task = toast.task('Importing the supplier list', '0 of 60 parts');
    later(() => task.progress(0.4, '24 of 60 parts'), 800);
    later(
        () => task.error('The supplier list could not be imported', 'Row 25 has no part number.'),
        2000,
    );
}
/** `toast.promise` with a reporter: the work receives `report` and the toast follows it. */
function printLabels(): void {
    const LABELS = 12;
    void toast.promise(
        (report) =>
            new Promise<number>((resolve) => {
                let printed = 0;
                const id = every(() => {
                    printed += 1;
                    report(printed / LABELS, `${printed} of ${LABELS} labels`);
                    if (printed === LABELS) {
                        stop(id);
                        resolve(LABELS);
                    }
                }, 250);
            }),
        {
            loading: 'Printing the shelf labels',
            success: (count) => `${count} labels printed`,
            error: 'The labels could not be printed',
        },
    );
}
function savedLong(): void {
    toast.success('Chain waxed, ready for collection', null, { duration: 15_000 });
}
function failedLong(): void {
    toast.error('The part is on back order', 'Check the shelf again tomorrow.', {
        duration: 10_000,
    });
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
    const [onBench, setOnBench] = useState(3);
    const removal = useRef<number | null>(null);
    /** Takes a job off the bench and offers to put it back; taken again, the older offer goes. */
    function offBench(): void {
        if (removal.current !== null) toast.dismiss(removal.current);
        setOnBench((count) => count - 1);
        removal.current = toast.success('Job W-1042 taken off the bench', null, {
            action: { label: 'Undo', onPress: () => setOnBench((count) => count + 1) },
        });
    }
    const [barMode, setBarMode] = useState<BarMode>('edge');
    const [pauseOnBlur, setPauseOnBlur] = useState(true);

    useEffect(
        () => () => {
            stopAll();
            toast.clear();
            hold(false);
        },
        [],
    );

    /** `SegmentedChoice` emits a bare string; narrowed rather than cast, so an unknown one is ignored. */
    function chooseBar(value: string): void {
        if (value === 'edge' || value === 'inline' || value === 'none') {
            setBarMode(value);
        }
    }

    return (
        <>
            <FamilyPage
                family="toast"
                crumb="Structure & overlays · Toast"
                title="Toast"
                openStates={openStates}
                lead="A short notice that something was saved or failed, in the top corner and over
                  whatever is open. A success closes itself after six seconds and waits while the
                  pointer, the keyboard or a hidden window has it; an error stays until it is closed,
                  and so does a success that carries a link, whose link would otherwise expire before
                  a keyboard user could reach it. Either can be given a duration of its own. A toast
                  with a clock draws the time it has left as a bar. A task toast shows work that is
                  still running, with a bar that fills or sweeps, and turns into a success or an error
                  in place. Three are shown and the oldest goes first, but a running task is never
                  dropped, so more can be up. You drive the queue from anywhere and mount one host."
                variants={
                    <>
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
                        <DemoBlock
                            title="A warning and a plain notice"
                            note="A warning takes the warning tone, for something the person should
                          know that did not fail, and stays ten seconds whatever the host's duration
                          is, because it is read rather than glanced at. A plain notice is neither
                          good nor bad news: a grey edge and a speech bubble, with a second line
                          where one is given, and it closes like a success."
                        >
                            <div className="flex flex-wrap gap-3">
                                <Button variant="outline" onClick={warned}>
                                    Warn about the chain
                                </Button>
                                <Button variant="outline" onClick={noticed}>
                                    Post a notice
                                </Button>
                            </div>
                        </DemoBlock>

                        <DemoBlock
                            title="Something to take back"
                            note="A toast can offer one command, a small button at its end. It stays ten seconds, longer
                      while the pointer or the focus is on it, and F8 goes to the button from anywhere
                      on the page and back. Where the command takes time the button is busy and the
                      clock waits; where it fails the button is live again. Taking a second job off
                      the bench takes the first offer back with `toast.dismiss`."
                        >
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="outline"
                                    disabled={onBench === 0}
                                    onClick={offBench}
                                >
                                    Take a job off the bench
                                </Button>
                                <span className="text-sm">On the bench: {onBench}</span>
                                <Button variant="outline" onClick={() => archived(true)}>
                                    Archive, slow undo
                                </Button>
                                <Button variant="outline" onClick={() => archived(false)}>
                                    Archive, undo fails
                                </Button>
                            </div>
                        </DemoBlock>
                    </>
                }
                states={
                    <>
                        <DemoBlock
                            title="Tasks: measured, open-ended, failing"
                            note="A task toast stays until its work ends and then becomes the outcome, in the
                          same place. The bar fills for measured work and sweeps when the length is
                          unknown; the message under the title says where it is. The close control only
                          hides the notice: the work goes on, and its outcome arrives as a new toast
                          when it ends. A task has no clock, so nothing here expires. `toast.promise`
                          starts a task from a promise and passes the work a reporter."
                        >
                            <div className="flex flex-wrap gap-3">
                                <Button onClick={importParts}>Import the parts list</Button>
                                <Button variant="outline" onClick={syncShelf}>
                                    Sync the shelf stock
                                </Button>
                                <Button variant="outline" onClick={importSupplier}>
                                    Import a bad list
                                </Button>
                                <Button variant="outline" onClick={printLabels}>
                                    Print the shelf labels
                                </Button>
                            </div>
                        </DemoBlock>

                        <DemoBlock
                            title="The bar, the clock and the window"
                            note="The bar takes the toast's tone: green on a success, red on an error that was
                          given a duration. `edge` draws it along the lower edge and keeps the height;
                          `inline` draws a line of its own under the message, and the toast grows; `none`
                          draws no bar and the clock runs just the same. Switch the window away from
                          the page and the clocks stop, then run on with the time they had left;
                          switch the option off and they keep running."
                        >
                            <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                                <SegmentedChoice
                                    value={barMode}
                                    options={barOptions}
                                    groupLabel="Progress bar"
                                    testidPrefix="toast-bar"
                                    onValueChange={chooseBar}
                                />
                                <label className="flex items-center gap-2">
                                    <Switch
                                        id="pause-on-blur"
                                        value={pauseOnBlur}
                                        onValueChange={setPauseOnBlur}
                                        size="sm"
                                    />
                                    Pause when the window loses focus
                                </label>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <Button variant="outline" onClick={savedLong}>
                                    A success for 15 seconds
                                </Button>
                                <Button variant="outline" onClick={failedLong}>
                                    An error for 10 seconds
                                </Button>
                            </div>
                        </DemoBlock>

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
                    </>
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
                            <code>{`<ToastHost progress="edge" />  {/* once, near the root */}

import { toast } from '@noix-dev/brix-core';
toast.success('Job saved', { to: '/jobs/1042' });
toast.error('Saving failed', 'The job is closed.', { duration: 10_000 });
toast.success('Job archived', null, { action: { label: 'Undo', onPress: restore } });

const task = toast.task('Importing the parts list');
task.progress(0.4, '48 of 120 parts');
task.success('Parts list imported', null, { message: '120 of 120 parts' });`}</code>
                        </pre>
                    </DemoBlock>
                }
            />

            <ToastHost
                duration={holding ? null : undefined}
                progress={barMode}
                pauseOnWindowBlur={pauseOnBlur}
            />
        </>
    );
}
