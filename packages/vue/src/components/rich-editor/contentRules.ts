/**
 * How stored rich text is drawn: the rules the rich editor puts on its editable area for the
 * elements it writes, kept apart from the editor so that a viewer can draw the same text the same
 * way without the editor's library. This module imports nothing, and must not: `Prose` reads it
 * from the root barrel, where no module may reach the editor's library (ADR 0014).
 *
 * Each rule is a descendant variant on the one element that holds the content. Tailwind's reset
 * strips the markers off a list and the size off a heading, so every one of these is load-bearing
 * rather than decorative: without them a typed list has no bullets and a pasted heading reads as
 * a paragraph. The figures are the approved design's: headings at the step above body text, both
 * lists indented by one step with the marker in the muted ink, links in `--primary`, inline code
 * on a `--muted` chip, a quote behind a `--border` rule.
 *
 * What is content and what is the editor's own: these four strings describe the elements a stored
 * value holds. What the editor draws only while it edits stays in the editor: its area's padding
 * and size, the selected table cell (a class the library's view paints on a selection, never
 * written into the value) and the scroll box its table view wraps around a table.
 *
 * Not in a barrel: a later export of these is additive. The strings are restated, not shared, in
 * the React package, and `parity:check` compares them where the editor uses them.
 */

/**
 * The elements every editor writes: headings 1 to 3, paragraphs, both lists, links, inline code,
 * a quote and a rule, with the first and last block set against the container's padding. Strike
 * and the three emphasis marks keep the browser's own drawing.
 */
export const RICH_CONTENT_RULES = [
    // The first and last blocks sit against the padding rather than adding to it.
    '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
    '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
    '[&_h1]:mt-5 [&_h1]:mb-2 [&_h1]:text-xl',
    '[&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-lg',
    '[&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-base',
    '[&_p]:my-3',
    '[&_:is(ul,ol)]:my-3 [&_:is(ul,ol)]:pl-5 [&_ul]:list-disc [&_ol]:list-decimal',
    '[&_li]:my-0.5 [&_li::marker]:text-muted-foreground',
    '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2',
    '[&_code]:bg-muted [&_code]:text-foreground [&_code]:rounded-sm [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em]',
    '[&_blockquote]:border-border [&_blockquote]:text-muted-foreground [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:pl-3',
    '[&_hr]:border-border [&_hr]:my-4 [&_hr]:border-t',
].join(' ');

/** The mention atom, in the info tone: `--primary-on-wash` on a 10% `--primary` wash. */
export const RICH_MENTION_RULES =
    '[&_[data-type=mention]]:bg-primary/10 [&_[data-type=mention]]:text-primary-on-wash [&_[data-type=mention]]:rounded-md [&_[data-type=mention]]:px-1.5 [&_[data-type=mention]]:py-px [&_[data-type=mention]]:font-semibold [&_[data-type=mention]]:whitespace-nowrap';

/** A table: `--border` cells, the header row on 50% `--muted` at weight 600. */
export const RICH_TABLE_RULES = [
    '[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse',
    '[&_:is(td,th)]:border-border [&_:is(td,th)]:border [&_:is(td,th)]:px-2 [&_:is(td,th)]:py-1 [&_:is(td,th)]:text-left [&_:is(td,th)]:align-top',
    '[&_:is(td,th)>p]:my-0 [&_th]:bg-muted/50 [&_th]:font-semibold',
].join(' ');

/** A picture from an upload: as wide as the text at most. */
export const RICH_IMAGE_RULES = '[&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-md';
