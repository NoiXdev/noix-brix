// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PointMapPoint } from './pointMapPoint';
import type { AttributionPart, LocationPoint } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface PointMapProps {
    /** The places, drawn and reached in this order. */
    points: readonly PointMapPoint[];
    /** The tile template, such as `https://tiles.example/{z}/{x}/{y}.png`. */
    tileUrl: string;
    /** The tile template drawn while the map is in dark mode. */
    tileUrlDark?: string;
    /** The tile provider's credit: text, or parts of text and links. */
    attribution: string | readonly AttributionPart[];
    /** Where a map with no points opens, at zoom 3. */
    center?: LocationPoint;
    /** The farthest the map zooms out; read once, when the map is built. */
    minZoom?: number;
    /** The farthest the map zooms in; read once, when the map is built. */
    maxZoom?: number;
    /** The map's name. */
    label?: string;
    class?: HTMLAttributes['class'];
}
