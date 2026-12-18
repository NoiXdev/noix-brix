// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const taskList = {
    taskListName: 'Background tasks',
    taskListEmpty: 'Nothing running.',
    taskListQueued: 'Queued',
    taskListPaused: 'Paused',
    taskListDone: 'Done',
    taskListFailed: 'Failed',
    taskListCancelled: 'Cancelled',
    taskListCancel: 'Cancel',
    taskListPause: 'Pause',
    taskListResume: 'Resume',
    taskListRetry: 'Try again',
    taskListOpen: 'Open',
    taskListRemove: 'Remove from list',
    taskListCancelAll: 'Cancel all',
    taskListClearFinished: 'Clear finished',
    taskListGroupFailed: 'Needs attention',
    taskListGroupRunning: 'Running',
    taskListGroupWaiting: 'Waiting',
    taskListGroupFinished: 'Finished',
    taskListShowAll: 'Show all {count}',
    taskListShowFewer: 'Show fewer',
    taskListSummary: '{count} running',
    taskListSummaryFailed: '{count} failed',
    taskListAllDone: 'All tasks finished',
    taskTrayName: '{summary}, {failed}',
    taskListAnnounceDone: '{name} finished',
    taskListAnnounceFailed: '{name} failed',
} satisfies Partial<UiLabels>;

/** The labels the task list family reads, with their English defaults. */
export const TASK_LIST_LABELS = Object.freeze(taskList);

/** The task list family's labels. */
export type TaskListLabels = typeof TASK_LIST_LABELS;
