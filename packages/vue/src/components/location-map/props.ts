// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AttributionPart, LocationPoint } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface LocationMapProps {
    /** The marker's point, `null` while there is none. Leave it out and the map keeps its own. */
    modelValue?: LocationPoint | null;
    /** The tile template, such as `https://tiles.example/{z}/{x}/{y}.png`. */
    tileUrl: string;
    /** The tile template drawn while the map is in dark mode. */
    tileUrlDark?: string;
    /** The tile provider's credit: text, or parts of text and links. */
    attribution: string | readonly AttributionPart[];
    /** Where a map with no point opens; read once, when the map is built. */
    center?: LocationPoint;
    /** The zoom it opens at: 15 on a point, 3 without one, unless given; read once. */
    zoom?: number;
    /** The farthest the map zooms out; read once, when the map is built. */
    minZoom?: number;
    /** The farthest the map zooms in; read once, when the map is built. */
    maxZoom?: number;
    /** The map's name; a `LocationField` hands its own label in. */
    label?: string;
    /** Where the map is drawn: in a dialog the wheel zooms; inline it needs Ctrl or Meta. */
    layout?: 'dialog' | 'inline';
    /** Shows the point and sets nothing. */
    readonly?: boolean;
    /** Sets nothing, stops panning and zooming, and fades the map, unless `readonly` is set too. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
