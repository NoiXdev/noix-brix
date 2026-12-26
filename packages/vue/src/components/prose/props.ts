// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { MergeField } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface ProseProps {
    /** Added to every heading's level, for what it is announced and drawn as. 0 to 5. */
    headingOffset?: number;
    /**
     * Draws `{{token}}` in stored HTML as a merge field's chip: `true` draws the token, a
     * list draws each field's label and marks a token the list does not hold. Opt-in; only
     * HTML through `v-html` is touched, as with tables. Live.
     */
    mergeFields?: boolean | readonly MergeField[];
    class?: HTMLAttributes['class'];
}

/** It declares no props of its own: what it takes are the attributes it hands on. */
export type ProseTableProps = Record<never, never>;
