// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ColourTone, StateTone } from '../badge';

export interface StatusDotProps {
    /**
     * What the state is of: "Server". Required unless `bare` or `decorative`, which ignore
     * it; with a colour tone it names the item in every form but `decorative`.
     */
    label?: string;
    /**
     * The state, as a semantic tone: fine, slow, down, unknown, or active as `info`. Or a
     * colour tone, `{ colour }` or a derived tone, which says no state word.
     */
    tone?: StateTone | ColourTone;
    /** The state word, in place of the label contract's word for the tone; not with a colour tone. */
    state?: string;
    /** A detail drawn in a tooltip; the item then becomes a tab stop. */
    title?: string;
    /** `sm` is the 6px dot for the build stamp's 10px line; `lg` the 10px dot beside a page heading; `xl` the 20px swatch beside text of 24px and up. */
    size?: 'default' | 'sm' | 'lg' | 'xl';
    /** Draws the dot alone, as an image named by the state word, or by the label for a colour. */
    bare?: boolean;
    /** Draws the dot alone and hides it from assistive technology; implies `bare`. */
    decorative?: boolean;
}
