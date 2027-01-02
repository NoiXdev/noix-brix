// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { TaskItem } from './tasks';
import type { HTMLAttributes } from 'vue';

export interface TaskListProps {
    /** The tasks, in the order they are drawn (within their group, with `grouped`). */
    items: TaskItem[];
    /** The list's name and the head's title; "Background tasks" when not given. */
    label?: string;
    /**
     * The level of the title as a heading, 1 to 5, with the groups' headings one below it. Without it
     * the title is plain text and a group's heading is an `h3`. The look is the same at every level.
     */
    headingLevel?: 1 | 2 | 3 | 4 | 5;
    /** Draws the rows by state, failed first, each group capped at `groupLimit`. */
    grouped?: boolean;
    /** The rows a group shows before its Show all button. */
    groupLimit?: number;
    /** Removes a done task this many ms after it is first seen done. */
    clearDoneAfter?: number;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface TaskTrayProps {
    /** The tasks, passed to the list. */
    items: TaskItem[];
    /** The list's name and the head's title. */
    label?: string;
    /** The level of the list's title as a heading, as `TaskList`'s `headingLevel`. */
    headingLevel?: 1 | 2 | 3 | 4 | 5;
    /** Draws the list's rows by state. */
    grouped?: boolean;
    /** The rows a group shows before its Show all button. */
    groupLimit?: number;
    /**
     * Removes a done task this many ms after it is first seen done, whether the panel is
     * open or shut; held while the pointer or the focus is inside the open panel.
     */
    clearDoneAfter?: number;
    /** The trigger's text and the start of its name; "{count} running" when not given. */
    summary?: string;
    /** The trigger's bar, 0 to 1; indeterminate while anything runs when not given. */
    summaryValue?: number | null;
    /** Keeps the trigger drawn with no tasks. */
    persistent?: boolean;
}
