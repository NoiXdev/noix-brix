<script setup lang="ts">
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
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    BENCH_TWO_SHUT,
    applyChange,
    benchRows,
    benchTimeline,
    landsInShut,
    namedBenchRows,
} from '../fixtures/benchRows';
import {
    NIGHT_ZONE,
    applyNightChange,
    backJobs,
    backRows,
    forwardJobs,
    forwardRows,
    lateJobs,
    lateRows,
    nightAxis,
    nightJobs,
    nightRows,
} from '../fixtures/nightRows';

/** The planner: a change waits a moment, as a save would, and the shut half hour is refused. */
const jobs = ref<TimelineBlock[]>(benchTimeline.slice());
const answerLine = ref('');
const selected = ref<string | null>(null);
function plan(change: TimelineRowsChange): Promise<boolean | string> {
    return new Promise((resolve) => {
        setTimeout(() => {
            if (landsInShut(change)) {
                answerLine.value = `${change.block.title} was not moved: ${BENCH_TWO_SHUT}.`;
                resolve(BENCH_TWO_SHUT);
                return;
            }
            jobs.value = applyChange(jobs.value, change);
            answerLine.value = `${change.block.title}: ${change.start}–${change.end}.`;
            resolve(true);
        }, 400);
    });
}
const opened = ref('');
const openOnPress = ref(false);

const lockedJobs = benchTimeline.map((job) =>
    job.id === 'fork' ? { ...job, locked: true, title: 'Fork service (booked)' } : job,
);

const steps = [
    { value: '15', text: 'Every 15 minutes' },
    { value: '30', text: 'Every 30 minutes' },
    { value: '60', text: 'Every hour' },
] as const;
const step = ref<'15' | '30' | '60'>('15');
const formJobs = ref<TimelineBlock[]>(benchTimeline.slice(0, 3));
function keep(change: TimelineRowsChange): void {
    formJobs.value = applyChange(formJobs.value, change);
}

/** The night: every change is kept, written back as instants. */
const night = ref(nightJobs.slice());
const nightLine = ref('');
function keepNight(change: TimelineRowsChange): void {
    night.value = applyNightChange(night.value, change);
    nightLine.value = `${change.block.title}: ${change.start} to ${change.end}.`;
}
</script>

<template>
    <FamilyPage
        family="timeline-rows"
        crumb="Date & time · Timeline rows"
        title="Timeline rows"
        lead="Rows of one day's time, each open in a window of its own, with blocks to move and
              resize. One row per bench, the hours across the top, and the jobs on each bench in
              lanes where they overlap."
    >
        <template #variants>
            <DemoBlock
                title="Two benches"
                note="Bench 1 is open 09:00 to 15:00 and Bench 2 13:00 to 17:00; outside its window
                      a row is the muted ground with a 1px edge, and no job can go there. Wheel
                      truing and the brake bleed overlap, so Bench 1 draws two lanes. Drag a job,
                      or a selected job's edges; or focus one, press Space and use the arrows.
                      Every change is answered after a moment, and one that lands in Bench 2's shut
                      half hour (15:00 to 15:30) is refused with a reason."
            >
                <div class="grid gap-2">
                    <TimelineRows
                        v-model:selected="selected"
                        :rows="benchRows"
                        :blocks="jobs"
                        data-testid="timeline-rows-planner"
                        :open-on="openOnPress ? 'press' : 'double'"
                        @change="plan"
                        @open="(job: TimelineBlock) => (opened = job.title)"
                    />
                    <label class="flex items-center gap-2 text-sm">
                        <input v-model="openOnPress" type="checkbox" />
                        Open a job on one press
                    </label>
                    <p class="text-sm text-muted-foreground" data-testid="timeline-rows-answer">
                        {{ answerLine || 'Move a job to see the answer.' }}
                    </p>
                    <p class="text-sm text-muted-foreground" data-testid="timeline-rows-opened">
                        {{ opened ? `Opened: ${opened}` : 'Press Enter on a job to open it.' }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Its own content"
                note="The block slot draws a job's content in place of its title and its time; the
                      name a screen reader says stays the title, the bench and the times."
            >
                <TimelineRows :rows="benchRows" :blocks="benchTimeline" readonly>
                    <template #block="{ block, start, end }">
                        <span class="truncate font-bold">{{ block.title }}</span>
                        <span class="truncate tabular-nums">{{ start }} · {{ end }}</span>
                    </template>
                </TimelineRows>
            </DemoBlock>

            <DemoBlock
                title="A night across midnight"
                note="Instants read in `timeZone`, drawn in the availability grid's box: the names
                      hold at the start, each day's name stands over its hours and a 2px rule marks
                      midnight. The endurance test runs over midnight as one block; carry the night
                      check past midnight and the change comes back as instants."
            >
                <div class="grid gap-2">
                    <TimelineRows
                        :rows="nightRows"
                        :blocks="night"
                        :axis="nightAxis"
                        :time-zone="NIGHT_ZONE"
                        locale="en-GB"
                        data-testid="timeline-rows-night"
                        @change="keepNight"
                    />
                    <p
                        class="text-sm text-muted-foreground"
                        data-testid="timeline-rows-night-answer"
                    >
                        {{ nightLine || 'Move a job to see the instants it is written back as.' }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A short night"
                note="Three hours over midnight fill the box: 40px an hour is the least, or
                      `hour-width`, which gives the phone's rows 120px an hour. A day too short for
                      its whole name shows the short one, cut at its own end."
            >
                <div class="grid gap-6">
                    <TimelineRows
                        :rows="lateRows"
                        :blocks="lateJobs"
                        :time-zone="NIGHT_ZONE"
                        locale="en-GB"
                        readonly
                        data-testid="timeline-rows-late"
                    />
                    <div class="w-[360px] max-w-full" data-testid="timeline-rows-late-phone">
                        <TimelineRows
                            :rows="lateRows"
                            :blocks="lateJobs"
                            :hour-width="120"
                            :time-zone="NIGHT_ZONE"
                            locale="en-GB"
                            layout="compact"
                            readonly
                        />
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="The night the clocks go back"
                note="Eleven real hours: 02:00 comes twice, each label with the zone's short name,
                      and the alarm check inside it says both."
            >
                <TimelineRows
                    :rows="backRows"
                    :blocks="backJobs"
                    :time-zone="NIGHT_ZONE"
                    locale="en-GB"
                    readonly
                    data-testid="timeline-rows-back"
                />
            </DemoBlock>

            <DemoBlock
                title="The night the clocks go forward"
                note="One day, in the grid's one-day head at 56px an hour: 02:00 is skipped, with no
                      label and no width."
            >
                <TimelineRows
                    :rows="forwardRows"
                    :blocks="forwardJobs"
                    :time-zone="NIGHT_ZONE"
                    locale="en-GB"
                    readonly
                    data-testid="timeline-rows-forward"
                />
            </DemoBlock>

            <DemoBlock
                title="At 360px"
                note="The name column holds at the start while the night scrolls under it; right to
                      left, the rows mirror."
            >
                <div class="flex flex-wrap gap-6">
                    <div class="w-[360px] max-w-full" data-testid="timeline-rows-phone">
                        <TimelineRows
                            :rows="nightRows"
                            :blocks="nightJobs"
                            :axis="nightAxis"
                            :time-zone="NIGHT_ZONE"
                            locale="en-GB"
                            readonly
                        />
                    </div>
                    <div
                        dir="rtl"
                        class="w-[360px] max-w-full"
                        data-testid="timeline-rows-phone-rtl"
                    >
                        <TimelineRows
                            :rows="nightRows"
                            :blocks="nightJobs"
                            :axis="nightAxis"
                            :time-zone="NIGHT_ZONE"
                            locale="en-GB"
                            readonly
                        />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Read only"
                note="`readonly`: nothing moves, and a job still selects and opens."
            >
                <TimelineRows :rows="benchRows" :blocks="benchTimeline" readonly />
            </DemoBlock>

            <DemoBlock
                title="A locked job"
                note="A job with `locked` keeps its place and draws no handles; the others move."
            >
                <TimelineRows :rows="benchRows" :blocks="lockedJobs" />
            </DemoBlock>

            <DemoBlock
                title="A long label"
                note="A label cut short in its column shows whole in a tooltip on hover; the row's name is the whole label."
            >
                <TimelineRows :rows="namedBenchRows" :blocks="benchTimeline" readonly />
            </DemoBlock>

            <DemoBlock
                title="The label above its row"
                note="With `layout` set to `compact`, which `auto` draws below `compactBelow` (`sm`), each label wraps on a line above its row and the hours take the box's width, at least 40px an hour."
            >
                <TimelineRows
                    :rows="namedBenchRows"
                    :blocks="benchTimeline"
                    layout="compact"
                    readonly
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a step select"
                note="The step is what a move snaps to, by pointer and by key."
            >
                <div class="grid gap-4">
                    <Select v-model="step">
                        <SelectTrigger class="w-56" aria-label="Snap to">
                            <SelectValue placeholder="Snap to" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem v-for="item in steps" :key="item.value" :value="item.value">
                                {{ item.text }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <Card class="p-4">
                        <TimelineRows
                            :rows="benchRows"
                            :blocks="formJobs"
                            :step="Number(step)"
                            @change="keep"
                        />
                    </Card>
                </div>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
