import { useState } from 'react';
import {
    Card,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    TimelineRows,
    type TimelineBlock,
    type TimelineRowsChange,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    BENCH_TWO_SHUT,
    applyChange,
    benchRows,
    benchTimeline,
    landsInShut,
} from '../../../playground/src/fixtures/benchRows';

const lockedJobs: TimelineBlock[] = benchTimeline.map((job) =>
    job.id === 'fork' ? { ...job, locked: true, title: 'Fork service (booked)' } : job,
);

const steps = [
    { value: '15', text: 'Every 15 minutes' },
    { value: '30', text: 'Every 30 minutes' },
    { value: '60', text: 'Every hour' },
] as const;

export function TimelineRowsView() {
    const [jobs, setJobs] = useState<TimelineBlock[]>(benchTimeline);
    const [answerLine, setAnswerLine] = useState('');
    const [selected, setSelected] = useState<string | null>(null);
    const [opened, setOpened] = useState('');
    const [step, setStep] = useState<'15' | '30' | '60'>('15');
    const [formJobs, setFormJobs] = useState<TimelineBlock[]>(benchTimeline.slice(0, 3));

    /** The planner: a change waits a moment, as a save would, and the shut half hour is refused. */
    const plan = (change: TimelineRowsChange): Promise<boolean | string> =>
        new Promise((resolve) => {
            setTimeout(() => {
                if (landsInShut(change)) {
                    setAnswerLine(`${change.block.title} was not moved: ${BENCH_TWO_SHUT}.`);
                    resolve(BENCH_TWO_SHUT);
                    return;
                }
                setJobs((all) => applyChange(all, change));
                setAnswerLine(`${change.block.title}: ${change.start}–${change.end}.`);
                resolve(true);
            }, 400);
        });

    return (
        <FamilyPage
            family="timeline-rows"
            crumb="Date & time · Timeline rows"
            title="Timeline rows"
            lead="Rows of one day's time, each open in a window of its own, with blocks to move and
              resize. One row per bench, the hours across the top, and the jobs on each bench in
              lanes where they overlap."
            variants={
                <>
                    <DemoBlock
                        title="Two benches"
                        note="Bench 1 is open 09:00 to 15:00 and Bench 2 13:00 to 17:00; outside its window
                      a row is the muted ground with a 1px edge, and no job can go there. Wheel
                      truing and the brake bleed overlap, so Bench 1 draws two lanes. Drag a job,
                      or a selected job's edges; or focus one, press Space and use the arrows.
                      Every change is answered after a moment, and one that lands in Bench 2's shut
                      half hour (15:00 to 15:30) is refused with a reason."
                    >
                        <div className="grid gap-2">
                            <TimelineRows
                                selected={selected}
                                onSelectedChange={setSelected}
                                rows={benchRows}
                                blocks={jobs}
                                data-testid="timeline-rows-planner"
                                onChange={plan}
                                onOpen={(job) => setOpened(job.title)}
                            />
                            <p
                                className="text-sm text-muted-foreground"
                                data-testid="timeline-rows-answer"
                            >
                                {answerLine || 'Move a job to see the answer.'}
                            </p>
                            <p
                                className="text-sm text-muted-foreground"
                                data-testid="timeline-rows-opened"
                            >
                                {opened ? `Opened: ${opened}` : 'Press Enter on a job to open it.'}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Its own content"
                        note="The block prop draws a job's content in place of its title and its time; the
                      name a screen reader says stays the title, the bench and the times."
                    >
                        <TimelineRows
                            rows={benchRows}
                            blocks={benchTimeline}
                            readonly
                            block={({ block, start, end }) => (
                                <>
                                    <span className="truncate font-bold">{block.title}</span>
                                    <span className="truncate tabular-nums">
                                        {start} · {end}
                                    </span>
                                </>
                            )}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Read only"
                        note="`readonly`: nothing moves, and a job still selects and opens."
                    >
                        <TimelineRows rows={benchRows} blocks={benchTimeline} readonly />
                    </DemoBlock>
                    <DemoBlock
                        title="A locked job"
                        note="A job with `locked` keeps its place and draws no handles; the others move."
                    >
                        <TimelineRows rows={benchRows} blocks={lockedJobs} />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a step select"
                    note="The step is what a move snaps to, by pointer and by key."
                >
                    <div className="grid gap-4">
                        <Select
                            value={step}
                            onValueChange={(value) => setStep(value as '15' | '30' | '60')}
                        >
                            <SelectTrigger className="w-56" aria-label="Snap to">
                                <SelectValue placeholder="Snap to" />
                            </SelectTrigger>
                            <SelectContent>
                                {steps.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.text}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Card className="p-4">
                            <TimelineRows
                                rows={benchRows}
                                blocks={formJobs}
                                step={Number(step)}
                                onChange={(change) => {
                                    setFormJobs((all) => applyChange(all, change));
                                }}
                            />
                        </Card>
                    </div>
                </DemoBlock>
            }
        />
    );
}
