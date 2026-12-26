// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface BuildStampProps {
    /** The build's version. Absent means there is no build, and the mark says DEV. */
    version?: string;
    /** The short commit the build was cut from; null or absent where there is none to name. */
    commit?: string | null;
}
