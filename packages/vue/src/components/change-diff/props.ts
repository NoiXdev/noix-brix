// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ChangeEntry } from './changeEntry';
import type { HTMLAttributes } from 'vue';

export interface ChangeDiffProps {
    /**
     * The changed fields, in order. A side is drawn as text when it is a string, a number, a bigint
     * or a boolean; `null`, `undefined`, `''` and any other kind are drawn as empty and never throw.
     */
    changes: ChangeEntry[];
    /** `rows` puts each field left of its values; `inline` runs them on one line. */
    layout?: 'rows' | 'inline';
    /** How many drawn entries to show; the rest becomes "and N more", alone at 0. All when unset. */
    limit?: number;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
