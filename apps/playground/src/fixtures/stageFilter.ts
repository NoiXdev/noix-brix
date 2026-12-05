import type { FilterCheckOption } from '@noix-dev/brix-vue';
import { type JobStage, repairJobs, stageLabels } from './workshop';

/**
 * The job stages as a filter menu's options: one group (the jobs on the bench, which are two
 * stages), three leaves ahead of the fold and two behind it. The counts are counted from the
 * jobs, not written, so they follow the fixtures.
 */
const countOf = (stage: JobStage): number => repairJobs.filter((job) => job.stage === stage).length;

const leaf = (stage: JobStage): FilterCheckOption => ({
    key: stage,
    label: stageLabels[stage],
    values: [stage],
    count: countOf(stage),
});

const onTheBench: JobStage[] = ['in-workshop', 'waiting-for-part'];

export const stageOptions: FilterCheckOption[] = [
    {
        key: 'on-the-bench',
        label: 'On the bench',
        values: onTheBench,
        count: onTheBench.reduce((sum, stage) => sum + countOf(stage), 0),
        children: onTheBench.map(leaf),
    },
    leaf('intake'),
    leaf('ready'),
    leaf('collected'),
    leaf('cancelled'),
];

/** Everything from this index on sits behind the reveal. */
export const STAGE_FOLD = 3;
