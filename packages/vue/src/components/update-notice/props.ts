// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface UpdateNoticeProps {
    /** Whether a newer build is known and not dismissed. False draws nothing. */
    available: boolean;
}
