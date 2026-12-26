// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface TimeZoneSelectProps {
    /** The zone id, or `null` for none. */
    modelValue?: string | null;
    /** The zone ids on offer, in place of every zone the runtime knows. */
    zones?: readonly string[];
    /**
     * The language of the zones' generic names; without it the provided one, else the
     * document's `lang`.
     */
    locale?: string;
    /** The instant the offsets are read at; without it, the moment the list opens. */
    now?: Date;
    /** The trigger's text while no zone is chosen; the contract's `timeZonePlaceholder`. */
    placeholder?: string;
    /** Greys the field out; the list does not open. */
    disabled?: boolean;
    /** Shows a button that clears the zone. */
    clearable?: boolean;
}
