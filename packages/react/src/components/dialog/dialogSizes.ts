/**
 * The dialog's named widths. Six steps, and every one of them is a width this repository
 * already draws: `md` is the confirm dialog's, `lg` is the dialog's own, `xl` is the image crop
 * dialog's, `wide` (896px, `max-w-4xl`) is the step asked for between `lg` and `xl`, by a form too
 * wide for one and too narrow for the other, `sm` is the rich-editor link dialog's (`rich-editor/RichEditorLinkDialog.vue`, which drew
 * `max-w-sm` before there was a scale), and `full` is the constrained full width the spec's
 * section 3 names. The scale was derived from those; it is not a design of its
 * own, and a step is added when something draws a width the scale lacks, not before.
 *
 * THE DEFAULT IS `lg`, AND THAT IS NOT NEGOTIABLE. `lg` is `max-w-2xl`, the width `Dialog` had
 * before there was a scale. A consumer who never heard of `size` must see the same dialog after
 * this prop landed as before, so the default is whichever step carries that width, whatever it
 * is called.
 *
 * WHY `full` IS NOT `max-w-full`. The panel is `w-[95vw]` and the step is a `max-w`, so the drawn
 * width is the smaller of the two. For `full` the two cross at a viewport of 640px (`0.95 * V`
 * equals `V - 2rem` there, at the default 16px root size). Above 640px `w-[95vw]` is the smaller
 * bound, so the step is not the binding constraint and `full` draws the same as the viewport term
 * alone (1368px at a 1440px viewport). Below 640px the step is the tighter bound and the panel is
 * narrower than 95vw: a 16px gutter each side, where 95vw would leave 9.4px at a 375px viewport
 * (343px drawn against 356.3px). That gutter on a phone is what the constrained form buys, and why
 * the step is not bare `max-w-full`. The other steps cross `w-[95vw]` elsewhere; `sm` is 384px,
 * so it is the binding bound from a viewport of about 404px up. A step sets a width and nothing
 * else: there is no height axis, because the panel already carries a maximum height.
 */
export type DialogSize = 'sm' | 'md' | 'lg' | 'wide' | 'xl' | 'full';

/** The width class each `size` step of a dialog draws, from `sm` to `full`. */
export const DIALOG_SIZES = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    wide: 'max-w-4xl',
    xl: 'max-w-5xl',
    full: 'max-w-[calc(100vw-2rem)]',
} as const satisfies Record<DialogSize, string>;

/** The `size` step a dialog takes when none is given, `lg`. */
export const DEFAULT_DIALOG_SIZE: DialogSize = 'lg';
