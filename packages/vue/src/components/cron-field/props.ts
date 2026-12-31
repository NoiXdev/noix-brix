// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface CronFieldProps {
    /** The expression as typed. Leave it out and the field keeps its own. */
    modelValue?: string;
    /**
     * Reads a `?` alone in the day of the month or the day of the week as `*`, for a server that
     * stores it so; the text keeps it. Refused without this, and in every other field.
     */
    allowAny?: boolean;
    /** Draws the builder button and its dialog. */
    builder?: boolean;
    /** Draws the schedule in plain words under the box. */
    describe?: boolean;
    /** Lists the next runs under the box. */
    preview?: boolean;
    /** How many runs the preview lists: 5, at most `CRON_PREVIEW_MAX`. */
    previewCount?: number;
    /** The zone the schedule runs in and the preview is drawn in; the environment's when not given. */
    timeZone?: string;
    /**
     * The language of names and times; when not given, the provided one, else the document's.
     */
    locale?: string;
    /** The moment the preview counts from; the moment of the render when not given. */
    now?: Date;
    /** Shown while the field is empty. */
    placeholder?: string;
    /** Greys the field and its button out. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
