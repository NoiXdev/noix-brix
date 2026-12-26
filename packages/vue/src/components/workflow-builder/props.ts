// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { WorkflowCatalogue, WorkflowDocument, WorkflowRun } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import type { WorkflowBuilderAccepts } from './types';

export interface WorkflowBuilderProps {
    /** The workflow: the saved object, positions included. */
    modelValue: WorkflowDocument;
    /** The builder's name: its heading, and the name of the outline and the canvas. */
    label?: string;
    /** The caller's triggers, actions, events, kinds and rule fields. */
    catalogue?: WorkflowCatalogue<unknown>;
    /** The built-in kinds "Add a step" offers; every one when not given. */
    kinds?: readonly string[];
    /** Draws the workflow with nothing to change: no handles, buttons or menus. */
    readonly?: boolean;
    /** A run to draw on top, read from the application's own engine; never written. */
    run?: WorkflowRun;
    /** Writes the view and the shut branches into the object; with `false` they are the
     * `view` and `collapsed` models. */
    storeView?: boolean;
    /** Undo and redo, 50 changes back. */
    history?: boolean;
    /** The ground the builder sits on: a card of its own, or the page. */
    surface?: 'card' | 'page';
    /** The caller's refusal of a place, on top of the structure's. */
    accepts?: WorkflowBuilderAccepts;
    class?: HTMLAttributes['class'];
}
