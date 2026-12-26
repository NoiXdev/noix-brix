// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { LocationFieldLabels, LocationPoint } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface LocationFieldProps {
    /** The place, `null` while empty. Leave it out and the field keeps its own. */
    modelValue?: LocationPoint | null;
    /** Decimal places written and emitted, 0 to 8. */
    precision?: number;
    /** Draws "Use my location" where the browser offers geolocation, after mount. */
    locate?: boolean;
    /** Handed to the browser's geolocation as they are; `timeout` is 10000 unless given. */
    locateOptions?: { timeout?: number; maximumAge?: number; highAccuracy?: boolean };
    /** Where the `map` slot is drawn: behind a button in a dialog, or under the boxes. */
    mapLayout?: 'dialog' | 'inline';
    /** Greys the field out and draws its actions disabled. */
    disabled?: boolean;
    /** Shows the place without letting it change, and draws no actions. */
    readonly?: boolean;
    /** Shown in an empty box. */
    placeholder?: { lat?: string; lng?: string };
    /** Posts `name[lat]` and `name[lng]` through hidden inputs. */
    name?: string;
    /** The form the hidden inputs post into, by its id. */
    form?: string;
    /** Replaces words of the label contract, member by member. */
    labels?: Partial<LocationFieldLabels>;
    class?: HTMLAttributes['class'];
}
