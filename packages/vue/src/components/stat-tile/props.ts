// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { StateTone } from '../badge';
import type { StatTileState, StatTileTrend } from './types';
import type { LinkTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface StatTileProps {
    /** What the number is. */
    label: string;
    /** The number, formatted by the caller. `null` or no value draws a dash. */
    value?: string | number | null;
    /** Drawn beside the value: `h`, `%`. */
    unit?: string;
    /** The secondary line, beside the trend. The `detail` slot wins over it. */
    detail?: string;
    /** The words a missing value is read as. Empty means the label contract's own word. */
    noValueLabel?: string;
    /** The change over time. */
    trend?: StatTileTrend;
    /** A dotted badge at the end of the label line. */
    state?: StatTileState;
    /**
     * Inks the value in the state's tone (`neutral` mutes it). Without a state, the card's
     * ink. The `tile` size's only: the `summary` size ignores it, with a development warning.
     */
    valueTone?: boolean;
    /**
     * A 3px edge on the tile's start side in this tone. At the `summary` size, a
     * 3px bar just inside the part, beside its divider. None while loading or in error.
     */
    edge?: StateTone;
    /** Draws the skeleton and sets `aria-busy`. */
    loading?: boolean;
    /** The text of the error state. Empty means the label contract's own text. */
    error?: string;
    /** Whether the `chart` slot is decoration (the default). `false` lets assistive technology read it. */
    chartDecorative?: boolean;
    /** `tile` (default) or the card-less `summary`. */
    size?: 'tile' | 'summary';
    /** Makes the tile a link to this destination, a path or a route object. */
    to?: LinkTarget;
    class?: HTMLAttributes['class'];
}

export interface StatSummaryProps {
    class?: HTMLAttributes['class'];
}
