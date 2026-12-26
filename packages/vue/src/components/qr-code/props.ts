// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface QrCodeProps {
    /** What the code encodes. Never written into the document. */
    value: string;
    /** The code's accessible name: what it is for ("Code for the sign-in app"). */
    label: string;
    /** The plate's outer size in CSS pixels, quiet zone included. */
    size?: 128 | 160 | 200;
    /** The error correction level. */
    level?: 'L' | 'M' | 'Q' | 'H';
    /** Where loading and cannot-draw are drawn: on the white plate, or on a themed ground. */
    placeholder?: 'plate' | 'themed';
}
