/**
 * How stored rich text is drawn: the rules the rich editor puts on its editable area for the
 * elements it writes, kept in the `prose` family so that a viewer can draw the same text the same
 * way without the editor's library. The editor, a door family, imports this module from here;
 * this module, and the family, never import the editor (ADR 0014's amendment of 2026-12-10).
 * It imports nothing at all.
 *
 * Each rule is a descendant variant on the one element that holds the content. Tailwind's reset
 * strips the markers off a list and the size off a heading, so every one of these is load-bearing
 * rather than decorative: without them a typed list has no bullets and a pasted heading reads as
 * a paragraph. The figures are the approved design's: headings at the step above body text, both
 * lists indented by one step with the marker in the muted ink, links in `--primary`, inline code
 * on a `--muted` chip, a quote behind a `--border` rule, a code block on `--code-surface`.
 *
 * What is content and what is the editor's own: these strings describe the elements a
 * stored value holds. What the editor draws only while it edits, and its table, stay in the
 * editor: its area's padding and size, its table rules, the selected table cell (a class the
 * library's view paints on a selection, never written into the value) and the scroll box its table
 * view wraps around a table.
 *
 * Not in a barrel: a later export of these is additive. The strings are restated, not shared, in
 * the React package, and `parity:check` compares them in the `prose` family, where `Prose` draws
 * them all.
 */

/**
 * The elements every editor writes: headings 1 to 3, paragraphs, both lists, links, inline code,
 * a quote, a rule and a code block, with the first and last block set against the container's padding. Strike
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
    '[&_pre]:bg-(--code-surface) [&_pre]:text-(--code-foreground) [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-[10px] [&_pre]:px-3.5 [&_pre]:py-3 [&_pre]:text-[12.5px]',
    '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit [&_pre_code]:text-[length:inherit]',
    // A link in a code block keeps its underline and takes the block's `--code-foreground`, which
    // reads on `--code-surface` (a gated pair); `--primary` does not, in light mode.
    '[&_pre_a]:text-inherit',
].join(' ');

/** The mention atom, in the info tone: `--info-on-wash` on a 10% `--info` wash. */
export const RICH_MENTION_RULES =
    '[&_[data-type=mention]]:bg-info/10 [&_[data-type=mention]]:text-info-on-wash [&_[data-type=mention]]:rounded-md [&_[data-type=mention]]:px-1.5 [&_[data-type=mention]]:py-px [&_[data-type=mention]]:font-semibold [&_[data-type=mention]]:whitespace-nowrap';

/**
 * A merge field's chip: the label in `--foreground` on `--muted` with the braces glyph in
 * `--muted-foreground`; an unknown token outlined in `--destructive`; a token drawn as itself in the
 * code font. The hidden name is the chip's accessible text.
 */
export const RICH_MERGE_FIELD_RULES = [
    '[&_[data-type=merge-field]]:bg-muted [&_[data-type=merge-field]]:text-foreground [&_[data-type=merge-field]]:inline-flex [&_[data-type=merge-field]]:items-center [&_[data-type=merge-field]]:gap-[3px] [&_[data-type=merge-field]]:rounded-md [&_[data-type=merge-field]]:border [&_[data-type=merge-field]]:border-transparent [&_[data-type=merge-field]]:px-1.5 [&_[data-type=merge-field]]:py-px [&_[data-type=merge-field]]:font-medium [&_[data-type=merge-field]]:whitespace-nowrap',
    '[&_[data-type=merge-field]_svg]:text-muted-foreground [&_[data-type=merge-field]_svg]:size-[0.9em] [&_[data-type=merge-field]_svg]:shrink-0',
    '[&_[data-merge-field-name]]:sr-only',
    '[&_[data-type=merge-field][data-unknown]]:border-destructive [&_[data-type=merge-field][data-unknown]]:text-destructive [&_[data-type=merge-field][data-unknown]]:bg-transparent [&_[data-type=merge-field][data-unknown]_svg]:text-destructive',
    '[&_[data-type=merge-field][data-raw]]:font-mono [&_[data-type=merge-field][data-raw]]:text-[0.88em]',
].join(' ');

/** A picture from an upload: as wide as the text at most. */
export const RICH_IMAGE_RULES = '[&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-md';
