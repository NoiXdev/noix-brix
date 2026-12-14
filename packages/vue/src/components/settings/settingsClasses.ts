/**
 * The class strings of the settings list and the settings block. Restated in the React package
 * (`packages/react/src/components/settings/settingsClasses.ts`), never shared.
 */

/** Every list: no markers, also on a page without Preflight. */
export const SETTINGS_LIST = 'list-none';
/**
 * A list of rows: no margin and no indent, also on a page without Preflight, and its first item
 * takes no rule when the list is the first thing in the card.
 */
export const SETTINGS_LIST_ROWS = 'm-0 p-0 [&:first-child>li:first-child]:border-t-0';
/** A list on a tray, inside the card's padding, tied to the row above it. Sets every margin. */
export const SETTINGS_LIST_TRAY = 'mx-[18px] -mt-1 mb-3.5 rounded-lg bg-muted/40 p-1';

/** An item of a list of rows: a settings row's padding and rule. */
export const SETTINGS_ITEM_ROWS =
    'border-border flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-[18px] py-2.5 sm:flex-nowrap';
/** An item on a tray: no rule. */
export const SETTINGS_ITEM_TRAY =
    'flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2 py-1.5 sm:flex-nowrap';

/** The glyph of an item of rows, in a tile. */
export const SETTINGS_ITEM_ICON_ROWS =
    'grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-4';
/** The glyph of an item on a tray, bare. */
export const SETTINGS_ITEM_ICON_TRAY =
    'grid shrink-0 place-items-center text-muted-foreground [&_svg]:size-4';

export const SETTINGS_ITEM_TEXT = 'min-w-0 flex-1';
export const SETTINGS_ITEM_TITLE =
    'text-[13.5px] leading-[1.35] font-medium [overflow-wrap:anywhere]';
export const SETTINGS_ITEM_META = 'mt-px text-xs text-muted-foreground';

/** The actions: below `sm` they take a line of their own under the text. */
export const SETTINGS_ITEM_ACTIONS = 'flex shrink-0 items-center gap-1.5 max-sm:basis-full';
/** Below `sm`, the actions indented to the text past a tile (32px and the 12px gap). */
export const SETTINGS_ITEM_ACTIONS_PAST_TILE = 'max-sm:ps-11';
/** Below `sm`, the actions indented to the text past a bare glyph (16px and the 10px gap). */
export const SETTINGS_ITEM_ACTIONS_PAST_GLYPH = 'max-sm:ps-[26px]';
/** Below `sm`, the actions drawn after the menu, which stays at the end of the first line. */
export const SETTINGS_ITEM_ACTIONS_UNDER_MENU = 'max-sm:order-last';
export const SETTINGS_ITEM_MENU = 'shrink-0';

/** A block: a settings row's padding and rule, and no type of its own. */
export const SETTINGS_BLOCK = 'border-border border-t px-[18px] py-3.5 first:border-t-0';
