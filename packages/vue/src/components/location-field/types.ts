import type { LocationPoint } from '@noix-dev/brix-core';

/** What the `map` slot is given. */
export interface LocationFieldMapSlotProps {
    /** The point the map shows: the draft in the dialog, the value inline. */
    value: LocationPoint | null;
    /** Sets that point; rounded to `precision`, and ignored when it is not a holdable point. */
    update: (value: LocationPoint | null) => void;
    /** Whether the map must not set a point: the field is disabled or read-only. */
    disabled: boolean;
    /** Whether the field is read-only, for a map that shows the point rather than fading. */
    readonly: boolean;
    /** Where the map is drawn: in the field's dialog, or under its boxes. */
    layout: 'dialog' | 'inline';
    /** The field's label text, for the map's own name. */
    label: string;
}
