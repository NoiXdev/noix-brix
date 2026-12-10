import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
} from '../rich-editor/contentRules';

/**
 * The rich editor's rules that name a physical side. They stay as they are in the editor, whose
 * drawing is pinned; Prose draws each in its logical spelling (`PROSE_LOGICAL` below), so a
 * right-to-left document needs nothing.
 */
const PHYSICAL_RULES = new Set([
    '[&_:is(ul,ol)]:pl-5',
    '[&_blockquote]:border-l-2',
    '[&_blockquote]:pl-3',
]);

/**
 * What Prose draws of the editor's content rules (`../rich-editor/contentRules.ts`): the element
 * rules, the mention chip and the picture, less the three physical rules above. Read from the
 * editor's module, so the two cannot drift; the editor's table rules are not drawn, because
 * Prose's table is the approved design's own (below).
 */
export const PROSE_SHARED_RULES = [RICH_CONTENT_RULES, RICH_MENTION_RULES, RICH_IMAGE_RULES]
    .join(' ')
    .split(' ')
    .filter((rule) => !PHYSICAL_RULES.has(rule))
    .join(' ');

/** The container, and the editor's three physical rules in their logical spelling. */
export const PROSE_ROOT = [
    'text-foreground max-w-[72ch] min-w-0 text-sm leading-relaxed wrap-break-word',
    '[&_:is(ul,ol)]:ps-5 [&_blockquote]:border-s-2 [&_blockquote]:ps-3',
].join(' ');

/**
 * What the editor cannot write: a fourth heading level, a code block on the code surface, a
 * table in its scroll box with a `--muted` head row and `--border` row rules, and the look of a
 * heading whose level an offset moved (`data-level`, written by core's `enhanceProse`), which is
 * the look the editor gives that level.
 */
export const PROSE_ADDITIONS = [
    '[&_h4]:mt-3.5 [&_h4]:mb-1 [&_h4]:text-sm [&_h4]:font-bold',
    "[&_[data-level='2']]:mt-5 [&_[data-level='2']]:mb-2 [&_[data-level='2']]:text-lg",
    "[&_[data-level='3']]:mt-4 [&_[data-level='3']]:mb-1 [&_[data-level='3']]:text-base",
    "[&_:is([data-level='4'],[data-level='5'],[data-level='6'])]:mt-3.5 [&_:is([data-level='4'],[data-level='5'],[data-level='6'])]:mb-1 [&_:is([data-level='4'],[data-level='5'],[data-level='6'])]:text-sm",
    '[&_pre]:bg-code-surface [&_pre]:text-code-foreground [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-[10px] [&_pre]:px-3.5 [&_pre]:py-3 [&_pre]:text-[12.5px]',
    '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit [&_pre_code]:text-[length:inherit]',
    '[&_[data-slot=prose-table]]:my-3 [&_[data-slot=prose-table]]:overflow-x-auto [&_[data-slot=prose-table]]:rounded-lg [&_[data-slot=prose-table]]:ring-1 [&_[data-slot=prose-table]]:ring-border',
    '[&_table]:min-w-full [&_table]:border-collapse [&_table]:text-[13px]',
    '[&_th]:bg-muted [&_th]:px-3 [&_th]:py-[7px] [&_th]:text-start [&_th]:font-semibold [&_th]:whitespace-nowrap',
    '[&_td]:border-border [&_td]:border-t [&_td]:px-3 [&_td]:py-[7px] [&_td]:whitespace-nowrap',
].join(' ');

/**
 * The focus recipe on a block that scrolls, which `enhanceProse` makes a stop only while it
 * overflows: full strength, with the gap. The ring is drawn outside the block, which clips only
 * its own content, and nothing around it in the container clips.
 */
export const PROSE_STOP =
    '[&_:is(pre,[data-slot=prose-table])]:outline-none [&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-2 [&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-ring [&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-offset-2 [&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-offset-background';
