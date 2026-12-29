import { useEffect, useRef, useState } from 'react';
import {
    Button,
    Card,
    FormField,
    IdleTimer,
    Input,
    SwitchField,
    TimerChip,
} from '@noix-dev/brix-react';
import type { TimerChipState } from '@noix-dev/brix-react';
import { formatTimerElapsed, timerElapsedMs } from '@noix-dev/brix-core';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { followRow, hrefFor } from '../lib/navigation';

// The chip's infinite dot pulse does not hold the instrument's walk: `stillSettling` skips an
// infinite animation and waits only for a finite one (CLAUDE.md, "Measuring this system in a
// browser"). The seconds still move, but a reading never lands on a tick, because it reads ink
// and ground, not the text.

const HERE = hrefFor('/timer-chip');
const noop = () => undefined;
const HOUR_AND_A_HALF = 5_047_000;
// One reading of the clock for the fixed chips, so the page does not drift between renders.
const BASE = Date.now();
const spanAgo = (ms: number) => BASE - ms;
const FIXED_START = spanAgo(HOUR_AND_A_HALF);
const FORM_START = spanAgo(2_712_000);
const STOP_MS = 2500;

export function TimerChipView() {
    // A chip the reader drives. The caller owns the state, so pausing folds the span into `elapsed`.
    const [state, setState] = useState<TimerChipState>('running');
    const [startedAt, setStartedAt] = useState(FIXED_START);
    const [elapsed, setElapsed] = useState(0);

    const begin = () => {
        setStartedAt(Date.now());
        setState('running');
    };
    const pause = () => {
        setElapsed((earlier) => earlier + Date.now() - startedAt);
        setState('paused');
    };
    const stop = () => {
        setElapsed(0);
        setState('idle');
    };

    // A stop that takes time: 2.5 s as a slow request would, which works or fails. The page keeps
    // `stopping` on until the new state is there, and says the reason of a failure itself.
    const [slowState, setSlowState] = useState<TimerChipState>('running');
    const [slowStarted, setSlowStarted] = useState(FIXED_START);
    const [slowElapsed, setSlowElapsed] = useState(0);
    const [stopping, setStopping] = useState(false);
    const [stopFails, setStopFails] = useState(false);
    const [stopError, setStopError] = useState('');

    const slowBegin = () => {
        setSlowStarted(Date.now());
        setSlowState('running');
    };
    const slowPause = () => {
        setSlowElapsed((earlier) => earlier + Date.now() - slowStarted);
        setSlowState('paused');
    };
    const answer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const slowStop = () => {
        setStopError('');
        setStopping(true);
        answer.current = setTimeout(() => {
            if (stopFails) {
                setStopError('The workshop server did not answer. The timer is still running.');
            } else {
                setSlowElapsed(0);
                setSlowState('idle');
            }
            setStopping(false);
        }, STOP_MS);
    };
    useEffect(() => () => clearTimeout(answer.current), []);

    // The focus state: the chip's own pause button, focused by hand for the picture.
    const focusHost = useRef<HTMLDivElement>(null);
    const focusPause = () =>
        focusHost.current
            ?.querySelector<HTMLElement>('[data-slot="timer-chip-pause"]')
            ?.focus({ preventScroll: true });

    // The form: a work log whose submit stops the chip and fills the duration.
    const [job, setJob] = useState('Job #1042');
    const [duration, setDuration] = useState('');
    const [note, setNote] = useState('');
    const [logged, setLogged] = useState('');
    const [formState, setFormState] = useState<TimerChipState>('running');
    const [formStarted, setFormStarted] = useState(FORM_START);
    const [formElapsed, setFormElapsed] = useState(0);

    const formSpent = () =>
        timerElapsedMs({
            state: formState,
            startedAt: formStarted,
            elapsed: formElapsed,
            now: Date.now(),
        });
    const formPause = () => {
        setFormElapsed(formSpent());
        setFormState('paused');
    };
    const formResume = () => {
        setFormStarted(Date.now());
        setFormState('running');
    };
    const formStop = () => {
        const text = formatTimerElapsed(formSpent(), 'minutes');
        setDuration(text);
        setFormElapsed(0);
        setFormState('idle');
        return text;
    };
    const submit = () => {
        const text = formState !== 'idle' ? formStop() : duration;
        setLogged(`Logged ${text || '0:00'} on ${job}`);
    };

    return (
        <FamilyPage
            family="timer-chip"
            crumb="Application · Timer chip"
            title="Timer chip"
            lead="A chip with a running clock for a piece of work, with pause and stop. It shares the idle
              chip's size, radius, figures and resting look, and counts up from a start time the
              caller owns, so the time survives a reload."
            variants={
                <>
                    <DemoBlock
                        title="In a top bar, beside the idle chip"
                        note="The running chip and, to its right, the shipped idle-timer chip at rest: the two
                      sit in one bar and read as one family. Running takes the info tone, the idle
                      chip's warning tone is the other."
                    >
                        <div className="bg-card ring-foreground/10 flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5 ring-1">
                            <span className="me-auto text-sm font-semibold">Workshop</span>
                            <TimerChip
                                state="running"
                                startedAt={FIXED_START}
                                label="Job #1042"
                                onPause={noop}
                                onStop={noop}
                            />
                            <IdleTimer remainingMs={6_720_000} />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Running, paused, idle"
                        note="Running: a dot, the time, what it is for, pause and stop. Paused: the resting
                      ground, a pause glyph and the word. Idle: one button that starts. A control is
                      drawn only when its callback is given."
                    >
                        <div className="flex flex-wrap items-center gap-6">
                            <TimerChip
                                state="running"
                                startedAt={FIXED_START}
                                label="Job #1042"
                                to={HERE}
                                onNavigate={followRow}
                                onPause={noop}
                                onStop={noop}
                            />
                            <TimerChip
                                state="paused"
                                elapsed={HOUR_AND_A_HALF}
                                label="Job #1042"
                                onResume={noop}
                                onStop={noop}
                            />
                            <TimerChip state="idle" onStart={noop} />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Drive it"
                        note="The page owns the state, as an application would: pausing folds the running
                      span into the earlier time, resuming starts a new span, stopping clears it."
                    >
                        <TimerChip
                            data-testid="timer-chip-driven"
                            state={state}
                            startedAt={startedAt}
                            elapsed={elapsed}
                            label="Job #1042"
                            onStart={begin}
                            onPause={pause}
                            onResume={begin}
                            onStop={stop}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A stop that takes time"
                        note="Stop asks a server that answers after 2.5 seconds. Meanwhile the stop button
                      holds a spinner and refuses a second press, pause waits and the clock runs on.
                      A stop that fails brings the square back; the reason is the page's to say.
                      The hint is the second line of stop's tooltip and its description."
                    >
                        <div className="grid gap-3">
                            <TimerChip
                                data-testid="timer-chip-stopping"
                                state={slowState}
                                startedAt={slowStarted}
                                elapsed={slowElapsed}
                                stopping={stopping}
                                stopHint="Logs the time on the job"
                                label="Front suspension service and seal replacement"
                                onStart={slowBegin}
                                onPause={slowPause}
                                onResume={slowBegin}
                                onStop={slowStop}
                            />
                            <SwitchField
                                value={stopFails}
                                onValueChange={setStopFails}
                                label="Let the stop fail"
                                data-testid="timer-chip-fails"
                            />
                            <p
                                role="alert"
                                className="text-destructive min-h-4 text-xs"
                                data-testid="timer-chip-error"
                            >
                                {stopError}
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="In a list row, and with a long label"
                        note="Without a label or controls the chip is only the time, here in hours and
                      minutes. A label is cut at 16 characters: hover it, tab to it or tap it for
                      the whole of it. With stop alone the chip has one control."
                    >
                        <div className="flex flex-wrap items-center gap-6">
                            <TimerChip
                                state="running"
                                startedAt={spanAgo(7_000)}
                                precision="minutes"
                            />
                            <TimerChip
                                state="running"
                                startedAt={spanAgo(45_602_000)}
                                label="Front suspension service and seal replacement"
                                onStop={noop}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Focus"
                        note="Tab into the chip: the ring has its gap, as every control's does. The button
                      focuses the pause control by hand, which draws no keyboard ring in a browser;
                      use Tab to see it."
                    >
                        <div ref={focusHost} className="flex flex-wrap items-center gap-4">
                            <TimerChip
                                state="running"
                                startedAt={FIXED_START}
                                label="Job #1042"
                                to={HERE}
                                onNavigate={followRow}
                                onPause={noop}
                                onStop={noop}
                            />
                            <Button variant="outline" size="sm" onClick={focusPause}>
                                Focus pause
                            </Button>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A start time in the future"
                        note="The span never counts backwards: a start time that has not come shows zero."
                    >
                        <TimerChip
                            state="running"
                            startedAt={BASE + 600_000}
                            label="Job #1043"
                            onStop={noop}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Log work"
                    note="The chip counts while the form is filled in. Submitting stops it and fills the
                      duration."
                >
                    <Card className="max-w-xl gap-4 p-4">
                        <TimerChip
                            data-testid="timer-chip-form"
                            state={formState}
                            startedAt={formStarted}
                            elapsed={formElapsed}
                            label={job}
                            onStart={formResume}
                            onPause={formPause}
                            onResume={formResume}
                            onStop={() => void formStop()}
                        />
                        <form
                            className="grid gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                submit();
                            }}
                        >
                            <FormField label="Job">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        value={job}
                                        onChange={(event) => setJob(event.target.value)}
                                    />
                                )}
                            </FormField>
                            <FormField label="Duration (h:mm)">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        data-testid="timer-chip-duration"
                                        value={duration}
                                        onChange={(event) => setDuration(event.target.value)}
                                    />
                                )}
                            </FormField>
                            <FormField label="Note">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        value={note}
                                        onChange={(event) => setNote(event.target.value)}
                                    />
                                )}
                            </FormField>
                            <div className="flex items-center gap-3">
                                <Button type="submit">Log work</Button>
                                <span
                                    className="text-muted-foreground text-xs"
                                    data-testid="timer-chip-logged"
                                >
                                    {logged}
                                </span>
                            </div>
                        </form>
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { TimerChip } from '@noix-dev/brix-react';

<TimerChip
  state={state}
  startedAt={startedAt}
  elapsed={elapsed}
  label="Job #1042"
  onPause={pause}
  onStop={stop}
/>

You own \`state\` (\`idle\`, \`running\`, \`paused\`), \`startedAt\` (when the running span began, a Date or
epoch milliseconds) and \`elapsed\` (milliseconds from earlier spans): the chip changes none of them,
so the time survives a reload. The chip shows \`elapsed\` plus the time since \`startedAt\` from the
clock, never from counted ticks, and stops its interval in a hidden tab. A control is drawn only
when its callback is given. With \`to\` the label is a link (a plain anchor; route it in
\`onNavigate\`). It says "Timer running", "Timer paused" or "Timer stopped" once per change of
state, and never on a tick.

Turn \`stopping\` on with the request of a stop that takes time, and off once the new state is
there: stop holds a spinner, and pause waits. \`stopHint\` is one sentence under stop's tooltip.
After a stop keep the chip mounted with \`state="idle"\`, so "Timer stopped" is heard.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
