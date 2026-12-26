import type { WorkflowPlace, WorkflowScopeGroup, WorkflowStep } from '@noix-dev/brix-core';

/** What the `settings` render prop and a catalogue entry's `form` are given. */
export interface WorkflowSettingsSlotProps {
    /** The step whose settings are open. */
    step: WorkflowStep;
    /** Writes the step's settings, as one `settings` change. */
    update: (settings: Record<string, unknown>) => void;
    /** The data the step can pick: the trigger's and every earlier step's outputs on its path. */
    scope: WorkflowScopeGroup[];
}

/** What the `step` render prop is given, to draw a row's and a block's text. */
export interface WorkflowStepSlotProps {
    step: WorkflowStep;
    title: string;
    summary: string;
}

/**
 * The caller's refusal of a place on top of the structure: `true`, `false`, or the reason ("A text
 * cannot be sent inside For each"). A refused place is never offered.
 */
export type WorkflowBuilderAccepts = (step: WorkflowStep, place: WorkflowPlace) => boolean | string;

/** Private: what the outline and the canvas ask of the builder for "Add a step". */
export interface WorkflowAddRequest {
    /** The list a step goes into (`null` for the top), or `'$trigger'` for the trigger's slot. */
    parentKey: string | null;
    index: number;
    /** Where the menu opens, in the viewport. */
    at: { x: number; y: number };
    /** Where the focus goes back when the menu closes. */
    returnTo: () => HTMLElement | null;
}

/** Private: a row of the "Add a step" menu. */
export interface WorkflowAddEntry {
    label: string;
    /** A line beside its name, the catalogue entry's `description`. */
    description?: string;
    /** The heading it is listed under; none for the rows before the first heading. */
    group?: string;
    testid: string;
    handler: () => void;
}
