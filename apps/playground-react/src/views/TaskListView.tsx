import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Button, TaskList, TaskTray } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import {
    applyAction,
    cancelAll,
    clearFinished,
    everyState,
    liveStart,
    liveStep,
    longSet,
    oneBatch,
    type DemoTask,
} from '../../../playground/src/fixtures/tasks';

const PANEL =
    'bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1';

async function until(present: boolean): Promise<void> {
    const shown = () => document.querySelector('[data-slot="task-tray"]') !== null;
    for (let tries = 0; tries < 30 && shown() !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const trayTrigger = () =>
    document.querySelector<HTMLElement>(
        '[data-testid="tray-frame"] [data-slot="task-tray-trigger"]',
    );

/** The tray in the status bar, opened by a click, as a person does. */
const openStates: OpenState[] = [
    {
        name: 'the task tray open, above its status bar',
        open: async () => {
            trayTrigger()?.click();
            await until(true);
            if (document.querySelector('[data-slot="task-tray"]') === null) {
                throw new Error('no task tray panel on the page after a click on its trigger');
            }
        },
        close: async () => {
            if (document.querySelector('[data-slot="task-tray"]') === null) return;
            trayTrigger()?.click();
            await until(false);
        },
    },
];

export function TaskListView() {
    const [states, setStates] = useState(everyState);
    const [tray, setTray] = useState(() => everyState().slice(0, 5));
    const [docked, setDocked] = useState(() => everyState().slice(0, 3));
    const [grouped, setGrouped] = useState(longSet);
    const [live, setLive] = useState(liveStart);
    const [log, setLog] = useState('nothing yet');

    /** The callbacks a list gets on this page: each action changes the page's own array. */
    const handlers = (set: Dispatch<SetStateAction<DemoTask[]>>) => {
        const on = (action: string) => (id: string) => {
            set((current) => applyAction(current, action, id));
            setLog(`${action} ${id}`);
        };
        return {
            onCancel: on('cancel'),
            onPause: on('pause'),
            onResume: on('resume'),
            onRetry: on('retry'),
            onOpen: (id: string) => setLog(`open ${id}`),
            onRemove: on('remove'),
            onCancelAll: () => set(cancelAll),
            onClearFinished: () => set(clearFinished),
        };
    };

    const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
    useEffect(() => () => clearInterval(timer.current), []);
    function startRun(): void {
        clearInterval(timer.current);
        setLive(liveStart());
        let tick = 0;
        timer.current = setInterval(() => {
            tick += 1;
            const at = tick;
            setLive((current) => liveStep(current, at));
            if (tick >= 12) clearInterval(timer.current);
        }, 800);
    }

    return (
        <FamilyPage
            family="task-list"
            crumb="Application · Task list"
            title="Task list"
            openStates={openStates}
            lead="The background work an application runs while a person keeps working: each task with
              its name, a state word and the caller's readout, a progress bar and the current item
              or its error, and up to two actions chosen by its state. TaskTray is the status-bar
              summary that opens the list above itself. The family reports every action and changes
              nothing: what Cancel or Try again does is the page's. The touch size is the
              playground's control-size switch."
            variants={
                <>
                    <DemoBlock
                        title="Every state, on a popover"
                        note="Running (with a pause and an indeterminate import), paused, queued,
                          failed with its error, done (one with a warning), cancelled. Every state
                          carries a word; the bar's tone is the second cue."
                    >
                        <div className={PANEL}>
                            <TaskList items={states} {...handlers(setStates)} />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs" data-testid="task-log">
                            Last action: {log}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Grouped, the long set"
                        note="256 photos, one task each: failed first, then running, waiting and
                          finished, each group capped at five with a Show all button, under sticky
                          headings."
                    >
                        <div className={PANEL}>
                            <TaskList items={grouped} grouped {...handlers(setGrouped)} />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Or one task per batch"
                        note="The same work as one task whose readout counts the photos: no grouping
                          needed."
                    >
                        <div className={PANEL}>
                            <TaskList items={oneBatch()} />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Empty"
                        note="The status line shows the empty label; nothing else is drawn."
                    >
                        <div className={PANEL}>
                            <TaskList items={[]} />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The trigger at rest, with a failure, and all done"
                        note="The failure count is a solid badge, loud on any ground. With nothing
                          left the bar is full in the outcome's tone."
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <TaskTray items={everyState().slice(0, 4)} />
                            <TaskTray items={everyState().slice(0, 5)} />
                            <TaskTray
                                items={everyState().filter(
                                    (task) => task.state === 'done' && !task.tone,
                                )}
                            />
                            <TaskTray items={[]} persistent />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A live run"
                        note="The upload moves on and finishes, the import ends, the backup fails. A
                          done task leaves five seconds after it finishes, held while the pointer
                          or focus is in the list. Outcomes are spoken, progress is not."
                    >
                        <Button className="mb-3" data-testid="task-start" onClick={startRun}>
                            Start the run
                        </Button>
                        <div className={PANEL}>
                            <TaskList items={live} clearDoneAfter={5000} {...handlers(setLive)} />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <DemoBlock
                        title="The tray in a status bar"
                        note="A popover from the status-bar button, opening above it and aligned to
                          its end. Escape and a press outside close it and return focus to the
                          trigger."
                    >
                        <div
                            data-testid="tray-frame"
                            className="ring-foreground/10 flex h-72 max-w-xl flex-col overflow-hidden rounded-xl ring-1"
                        >
                            <div className="text-muted-foreground flex-1 p-4 text-sm">
                                Job 1042, Mara Linden
                            </div>
                            <div className="border-border bg-background text-muted-foreground flex items-center justify-end gap-2 border-t px-2.5 py-1 text-xs">
                                <span className="flex-1">Saved 2 minutes ago</span>
                                <TaskTray items={tray} summaryValue={0.38} {...handlers(setTray)} />
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Docked by the caller"
                        note="The family has no docked panel: this page draws a region of its own on
                          the popover's ground around a TaskList, which keeps its head."
                    >
                        <section aria-label="Background tasks, docked" className={PANEL}>
                            <TaskList items={docked} {...handlers(setDocked)} />
                        </section>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { TaskTray } from '@noix-dev/brix-react';

<TaskTray
  items={tasks}
  summaryValue={sent / total}
  onCancel={cancel}
  onPause={pause}
  onResume={resume}
  onRetry={retry}
  onRemove={remove}
  onClearFinished={clearFinished}
/>

TaskList takes the same props without the summary, to be drawn where the page wants it.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
