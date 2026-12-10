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

/**
 * A file's type in the frame's place, in the gated neutral pair (`--foreground` on `--muted`); the
 * glyph above it is `--muted-foreground` on `--muted`, a graphic held at 3:1.
 */
export const TYPE_LABEL =
    'text-foreground flex h-full w-full flex-col items-center justify-center text-center';

/**
 * The type's size per frame: the page's 11px and 13px bold under a glyph at `md` and `lg`, and
 * the spec's 12px semibold at `sm`, where the page draws the word with no glyph.
 */
export const TYPE_SIZE: Record<FilePreviewSize, string> = {
    sm: 'px-0.5 text-xs font-semibold',
    md: 'gap-1 px-1 text-[11px] font-bold tracking-[.04em]',
    lg: 'gap-1 px-1 text-[13px] font-bold tracking-[.04em]',
};

/** The file glyph per frame: 22px at `md`, 32px at `lg`, and 16px where `sm` draws it alone. */
export const TYPE_GLYPH: Record<FilePreviewSize, string> = {
    sm: 'text-muted-foreground size-4',
    md: 'text-muted-foreground size-[22px]',
    lg: 'text-muted-foreground size-8',
};

/**
 * The longest word the 40px frame holds at 12px: a five-letter word (`WOFF2`) is about as wide as
 * the frame, so it draws the glyph alone instead.
 */
export const SM_WORD_MAX = 4;

/** What a frame with no picture draws in the pending frame's place: a word, or the glyph alone. */
export interface TypeMark {
    /** The type in capitals, or `null` for the glyph alone. */
    word: string | null;
}

/**
 * What a file with no picture draws, or `null` for the pending frame. Unless `settled`, an image,
 * or a file nothing says is not one, has a picture on its way and draws the pending frame; a file
 * known to be no image, or any file once `settled`, draws its type, or the glyph alone when no
 * short word names it or the word does not fit `sm`.
 */
export function typeMark(
    name: string | undefined,
    type: string | undefined,
    settled: boolean,
    size: FilePreviewSize,
): TypeMark | null {
    if (!settled && fileIsImage(name, type) !== false) return null;
    const word = fileTypeLabel(name, type);
    return { word: word !== null && (size !== 'sm' || word.length <= SM_WORD_MAX) ? word : null };
}
