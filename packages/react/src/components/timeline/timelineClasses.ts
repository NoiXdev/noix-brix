/**
 * One constant per part of a timeline. The other package holds the same strings in its own
 * `timelineClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** A list of entries: no bullets, no indent. */
export const TIMELINE_LIST = 'm-0 grid list-none p-0';

/** An entry's list item, the box the rail hangs in. */
export const TIMELINE_ITEM = 'relative pb-4';

/** An entry's list item at compact density. */
export const TIMELINE_ITEM_COMPACT = 'relative pb-1.5';

/** The 2px rail from one marker down to the next, drawn on every item but the last. */
export const TIMELINE_RAIL = 'absolute start-[13px] top-8 bottom-0.5 w-0.5 rounded-[1px] bg-border';

/** The 1px rail at compact density. */
export const TIMELINE_RAIL_COMPACT = 'absolute start-[7.5px] top-4 -bottom-0.5 w-px bg-border';

/** One entry: the marker's column and the text's. */
export const TIMELINE_ENTRY = 'grid grid-cols-[28px_minmax(0,1fr)] gap-x-3';

/** One entry at compact density. */
export const TIMELINE_ENTRY_COMPACT = 'grid grid-cols-[16px_minmax(0,1fr)] gap-x-2';

/** The marker: a 28px circle in the entry's tone, holding a 14px glyph. */
export const TIMELINE_MARKER = 'grid size-7 place-items-center rounded-full [&_svg]:size-3.5';

/** The marker of an entry drawn with an avatar: no tone of its own. */
export const TIMELINE_MARKER_AVATAR = 'grid size-7 place-items-center';

/** The avatar inside the marker. */
export const TIMELINE_AVATAR = 'size-7 text-[10.5px]';

/** The tone's dot inside a marker that has no glyph. */
export const TIMELINE_MARKER_DOT = 'size-1.5 rounded-full';

/** The marker at compact density: a 16px column holding the dot. */
export const TIMELINE_MARKER_COMPACT = 'grid h-5 w-4 place-items-center';

/** The compact marker's 8px dot. */
export const TIMELINE_DOT_COMPACT = 'size-2 rounded-full';

/** The text of an entry: it may shrink below its content. */
export const TIMELINE_CONTENT = 'min-w-0';

/** The entry's one line: actor, action, state change and time. */
export const TIMELINE_LINE =
    'flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5';

/** The line at compact density: one line, cut with an ellipsis. */
export const TIMELINE_LINE_COMPACT = 'truncate text-[12.5px] leading-5';

/** Who did it. */
export const TIMELINE_ACTOR = 'font-semibold';

/** What they did; a link inside it is the caller's markup, drawn in the unwashed link ink. */
export const TIMELINE_ACTION =
    '[&_a]:rounded-[3px] [&_a]:font-medium [&_a]:text-primary-on-wash [&_a]:underline [&_a]:underline-offset-3';

/** The time, in the secondary ink. */
export const TIMELINE_TIME = 'text-xs text-muted-foreground';

/** A state change: two badges and an arrow. */
export const TIMELINE_TRANSITION = 'inline-flex items-center gap-1.5';

/** The arrow between the two states. */
export const TIMELINE_ARROW = 'size-3 text-muted-foreground';

/** Visually hidden, still read: the word that makes a state change a sentence. */
export const TIMELINE_SR_ONLY = 'sr-only';

/** The detail block under the line, on the copy field's 40% wash. */
export const TIMELINE_BODY =
    'mt-1.5 max-w-[60ch] rounded-lg bg-muted/40 px-2.5 py-2 text-[13px] text-foreground';

/** The heading of a day run. */
export const TIMELINE_DAY =
    'mt-4 mb-2 text-[11.5px] font-bold tracking-[0.06em] uppercase text-muted-foreground first:mt-0';

/** The row under the last list that holds "Load older activity". */
export const TIMELINE_MORE = 'mt-1';

/** The 28px circle a loading entry draws in the marker's place. */
export const TIMELINE_SKELETON_MARKER = 'size-7';

/** The lines a loading entry draws in the text's place. */
export const TIMELINE_SKELETON_LINES = 'grid gap-2 pt-1.5';

/** One entry with the actions column at its end. */
export const TIMELINE_ENTRY_END = 'grid grid-cols-[28px_minmax(0,1fr)_auto] gap-x-3';

/** One entry at compact density with one cell at its end: the group's toggle or the actions. */
export const TIMELINE_ENTRY_COMPACT_END = 'grid grid-cols-[16px_minmax(0,1fr)_auto] gap-x-2';

/** One entry at compact density with the group's toggle and the actions at its end. */
export const TIMELINE_ENTRY_COMPACT_ENDS = 'grid grid-cols-[16px_minmax(0,1fr)_auto_auto] gap-x-2';

/** The caller's actions at the end of an entry, level with its line. */
export const TIMELINE_ACTIONS = 'flex min-h-7 items-center gap-1 self-start';

/** The actions at compact density. */
export const TIMELINE_ACTIONS_COMPACT = 'flex h-5 items-center gap-1 self-start';

/**
 * A group's toggle under its line: the unwashed link ink, and the recipe's outset focus ring,
 * because nothing around it clips.
 */
export const TIMELINE_TOGGLE =
    'mt-1 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-primary-on-wash underline-offset-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-3.5';

/** The toggle at compact density, at the end of the one line: the count and the chevron. */
export const TIMELINE_TOGGLE_COMPACT =
    'inline-flex h-5 items-center gap-0.5 self-start rounded-[3px] text-[11.5px] font-medium text-primary-on-wash underline-offset-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-3';

/** The toggle's chevron while the group is shut: it points along the line. */
export const TIMELINE_CHEVRON_SHUT = '-rotate-90';

/** A group's children: indented under its text, behind a 1px guide line. */
export const TIMELINE_CHILDREN = 'm-0 mt-1.5 ms-0.5 grid list-none border-s border-border p-0 ps-3';

/** One child of a group. */
export const TIMELINE_CHILD = 'py-0.5';

/** A skeleton row while a group's children load. */
export const TIMELINE_CHILD_SKELETON = 'py-1';

/**
 * An entry's grid: the marker's column, the text's, and one column for each cell at its end (a
 * compact group's toggle, the actions).
 */
export function timelineEntryClass(compact: boolean, ends: number): string {
    if (compact) {
        if (ends === 0) return TIMELINE_ENTRY_COMPACT;
        return ends === 1 ? TIMELINE_ENTRY_COMPACT_END : TIMELINE_ENTRY_COMPACT_ENDS;
    }
    return ends === 0 ? TIMELINE_ENTRY : TIMELINE_ENTRY_END;
}
