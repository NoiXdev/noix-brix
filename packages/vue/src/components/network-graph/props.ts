// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { GraphDocument, GraphLayoutName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface NetworkGraphProps {
    /**
     * The graph: its nodes, its edges and their stored positions (written `v-model`). Read only,
     * unless `editable`: then every edit writes a new document, with its `GraphChange` second.
     */
    modelValue: GraphDocument;
    /** The graph's name, as a screen reader hears it. */
    label: string;
    /**
     * The layout (written `v-model:layout`, the head's choice): `free` (the default) keeps every
     * stored position, `force` and `layered` lay the graph out again, the pinned nodes kept.
     */
    layout?: GraphLayoutName;
    /** The layered layout's direction: `down` (the default) or `across`. */
    orientation?: 'down' | 'across';
    /** The force layout's seed: 1. */
    seed?: number;
    /** The selected nodes (written `v-model:selected`). */
    selected?: string[];
    /** `single` (the default), `multiple` or `none`. */
    selection?: 'single' | 'multiple' | 'none';
    /** The drawn path's two ends (written `v-model:path`), or `null`. */
    path?: [string, string] | null;
    /** The path drawn: the fewest `links` (the default) or the lightest by `weight`. */
    pathBy?: 'links' | 'weight';
    /** The filter's text (written `v-model:query`). */
    query?: string;
    /** Draw the minimap in the box's bottom end corner. */
    minimap?: boolean;
    /** Draw the head (the filter and the legend) and the zoom plate. */
    toolbar?: boolean;
    /**
     * `hidden` (the default) keeps the table of the nodes and their links behind the canvas for
     * a screen reader; `toggle` adds the Chart and Table choice that draws it in the canvas's place.
     */
    table?: 'hidden' | 'toggle';
    /** Fit the graph into the box when it is first drawn: on. */
    fit?: boolean;
    /** The ground the graph sits on: on `card`, the plate, the minimap and the label plates take it. */
    surface?: 'page' | 'card';
    /**
     * Edit the graph (N-9): add, rename and remove nodes, link and unlink them, move and pin them,
     * by the head, the menus, a drag and the keyboard. Off.
     */
    editable?: boolean;
    /** Undo and redo, 50 changes back, while `editable`; `false` leaves them to the application. */
    history?: boolean;
    /** Draw the skeleton in the box's place, `aria-busy`. */
    loading?: boolean;
    /** Draw this line in the box's place, with Try again while `retry` is listened to. */
    error?: string | null;
    class?: HTMLAttributes['class'];
}
