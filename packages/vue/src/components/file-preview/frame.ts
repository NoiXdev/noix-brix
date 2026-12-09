import { fileIsImage, fileTypeLabel } from '@noix-dev/brix-core';

/** The three sizes a preview frame is drawn at; `md` is the shipped one. */
export type FilePreviewSize = 'sm' | 'md' | 'lg';

/** The rectangular frame per size; `md` is the string the family has always drawn. */
export const FRAME_SIZE: Record<FilePreviewSize, string> = {
    sm: 'size-10 rounded-[6px]',
    md: 'h-40 w-[120px] rounded-lg',
    lg: 'h-[240px] w-[180px] rounded-[10px]',
};

/** The round frame per size; `md` is the string the family has always drawn. */
export const ROUND_SIZE: Record<FilePreviewSize, string> = {
    sm: 'size-8 rounded-full',
    md: 'h-20 w-20 rounded-full',
    lg: 'size-[120px] rounded-full',
};

/** The pending frame at `sm`: the spinner alone, centred, with no edge (the mockup's). */
export const PENDING_SM = 'flex h-full w-full items-center justify-center';

/** A file's type in the frame's place, in the gated neutral pair (`--foreground` on `--muted`). */
export const TYPE_LABEL =
    'text-foreground flex h-full w-full items-center justify-center px-1 text-center font-semibold';

/**
 * The words a file with no picture draws, or `null` when it draws the pending frame: an image, or
 * a file nothing says is not one, has a picture on its way.
 */
export function typeLabel(name: string | undefined, type: string | undefined): string | null {
    return fileIsImage(name, type) === false ? fileTypeLabel(name, type) : null;
}
