// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { FilePreviewSize } from './frame';
import type { HTMLAttributes } from 'vue';

export interface FilePreviewProps {
    /** The picture's address, or `null` while there is none yet. */
    previewUrl: string | null;
    /** Whether there is a file at all; without one nothing is drawn. */
    hasFile?: boolean;
    /**
     * The file just picked. An image is shown at once from an object URL, until
     * `previewUrl` arrives; any file counts as having one.
     */
    file?: File | null;
    /** Circular avatar-style preview (e.g. profile images) instead of the default rectangular thumbnail. */
    round?: boolean;
    /** The picture's alternative text; empty when not given, which marks it decorative. */
    alt?: string;
    /** The words in the pending frame; at `sm`, the frame's name instead. */
    label?: string;
    /** The frame's size: `sm` 40 × 40, `md` 120 × 160 (today's), `lg` 180 × 240. */
    size?: FilePreviewSize;
    /** The file's name; its extension is the type drawn for a file with no picture. */
    name?: string;
    /** The file's MIME type; a type that is no image draws its label when there is no picture. */
    type?: string;
    /**
     * No picture is on its way: with none shown (none given, or one that failed to load) the
     * frame draws the file's type, or a file glyph, at once and never the pending frame.
     */
    settled?: boolean;
    class?: HTMLAttributes['class'];
}
