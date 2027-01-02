import type { TaskState } from '@noix-dev/brix-core';
import type { StateTone } from '../badge';

/** One background task, as a task list draws it. */
export interface TaskItem {
    /** Stable across updates: actions are emitted with it, and focus follows it. */
    id: string;
    /** The task's name, its row's first line and its bar's name. */
    name: string;
    state: TaskState;
    /** How far the task is, out of `max`; `null` or absent is indeterminate. A queued task is 0. */
    value?: number | null;
    /** The amount of the whole task; 100 when not given. */
    max?: number;
    /** The caller's readout (`9.6 MB of 31 MB`); parts split on ` · ` stay on one line each. */
    readout?: string;
    /** The current item, under the bar (a file's name). */
    detail?: string;
    /** Why a failed task failed, drawn in place of `detail`. */
    error?: string;
    /** The bar's and the state word's tone, over the state's own. */
    tone?: StateTone;
    /** Draws an upload or a download glyph before the name. */
    kind?: 'upload' | 'download';
    /** A running task offers Pause. */
    pausable?: boolean;
    /**
     * Whether a failed or cancelled task offers Try again, `true` when not given. `false` for a failure
     * that stays one, such as a file larger than allowed: the row then offers only Remove.
     */
    retryable?: boolean;
}
