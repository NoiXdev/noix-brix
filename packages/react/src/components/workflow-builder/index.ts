/**
 * A workflow builder: a trigger and its steps, with conditions, loops, waits, parallel paths and
 * an end, edited in an outline and on a canvas over one serialisable object that holds the
 * positions too. A door, because its conditions are edited with the rule builder.
 */
export { WorkflowBuilder, type WorkflowBuilderProps } from './WorkflowBuilder';
export type {
    WorkflowBuilderAccepts,
    WorkflowSettingsSlotProps,
    WorkflowStepSlotProps,
} from './types';
