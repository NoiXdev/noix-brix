import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../src/css';

/**
 * The hit-target test the touch size owes (`Refs #52`: "at least 48 px hit targets … pinned by
 * a test"): every interactive part `control-size.css` reaches declares a box of at least
 * 48 x 48 CSS pixels under `[data-brix-control-size='touch']` — its own box, or the row it sits in
 * where the row is what a press lands on.
 *
 * This is a STATIC test over the declared sizes, because the suites run in jsdom, which lays
 * nothing out. What it holds is the stylesheet's promise: each target's height (or minimum
 * height), and its width wherever the width is fixed by this file. What only a browser can show
 * is listed in `docs/residuals.md`: the width of a text button or a chip, which comes from its
 * label and padding; that an unlayered rule really beats the utility beside it in the shipped
 * cascade; and that the reached element is the one a press lands on.
 *
 * Every selector in the file is classified below, as a target, a part the row carries, or
 * something that is not a target at all; a new rule that is none of these fails here, so a new
 * target cannot arrive without its size being read.
 */
const css = normalise(
    readFileSync(resolve(import.meta.dirname, '../src/control-size.css'), 'utf8'),
);
const MIN = 48;
const PREFIX = "[data-brix-control-size='touch'] ";

/** Selector (without the prefix) to the declarations every rule naming it gives it, merged. */
const declared = new Map<string, Map<string, string>>();
for (const [, prelude, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    for (const raw of splitTopLevel(prelude!.trim())) {
        // The formatter breaks a long `:is()` over lines; its inner edges are read without the space.
        const selector = raw.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
        // The tab bar's height, set where the attribute is: a length, not a part
        // (`control-size-css.test.ts` pins it). The bar's entries below declare their floor.
        if (selector === PREFIX.trim()) continue;
        expect(selector.startsWith(PREFIX), selector).toBe(true);
        const key = selector.slice(PREFIX.length);
        const into = declared.get(key) ?? new Map<string, string>();
        for (const declaration of body!.split(';')) {
            const colon = declaration.indexOf(':');
            if (colon < 0) continue;
            into.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
        }
        declared.set(key, into);
    }
}

/** A length this file writes, in CSS pixels at the default 16px root. */
function px(value: string | undefined): number {
    if (value === undefined) return Number.NaN;
    const rem = /^(-?[\d.]+)rem$/.exec(value);
    if (rem) return Number(rem[1]) * 16;
    const plain = /^(-?[\d.]+)px$/.exec(value);
    if (plain) return Number(plain[1]);
    return Number.NaN;
}

const DATES =
    ":is([data-slot='date-picker'], [data-slot='date-time-picker'], [data-slot='date-range-picker'])";
const SEARCH_CLEAR = "[data-slot='search-select'] > [data-slot='search-select-clear']";
const MONTH = "[data-slot='calendar-view'][data-view='month']";
const WEEK = "[data-slot='calendar-view'][data-view='week']";
const WORKWEEK = "[data-slot='calendar-view'][data-view='workweek']";
const DAY_VIEW = "[data-slot='calendar-view'][data-view='day']";
const DAYS_VIEW = "[data-slot='calendar-view'][data-view='days']";
const THREE_ROW = "[data-slot='calendar-view-event'][data-kind='timed'][data-lines='3']";
const BAR = "[data-slot='calendar-view-event'][data-kind='bar']";
const NOTIFICATION_READ_ALL = "[data-slot='popover-panel'] [data-testid='notification-read-all']";
const NOTIFICATION_HEAD =
    "[data-slot='popover-panel']:has(> [data-testid='notification-status']) > div:first-child";

/**
 * The parts a press lands on, each with its height and, where this file fixes one, its width. A
 * part that is a narrower case of another (an icon button, a PinField box) takes its height from
 * that one's rule, which `from` names: both selectors match the element.
 */
const TARGETS: Record<string, { from?: string; width?: true }> = {
    // A sortable list's handle, 48 x 48 inside its 56px row (stage 12's page, decision 7).
    "[data-slot='sortable-list-handle']": { width: true },
    "[data-slot='button']": {},
    "[data-slot='button'][data-size^='icon']": {
        from: "[data-slot='button']",
        width: true,
    },
    "[data-slot='input']": {},
    // A row of the calendar's compact day list (stage 12's page), a 48px row.
    "[data-slot='calendar-view-event'][data-kind='day']": {},
    "[data-slot='select-trigger']": {},
    "[data-slot='textarea']": {},
    // The trigger takes its height from the rule both of the slot's buttons take (below).
    "[data-slot='search-select'] > button[role='combobox']": {
        from: "[data-slot='search-select'] > button",
    },
    [`${DATES} > div`]: {},
    "[data-slot='form-field'] > [role='group'] > [data-slot='input']": {
        from: "[data-slot='input']",
        width: true,
    },
    "[data-slot='input'][data-pin-box]": {
        from: "[data-slot='input']",
        width: true,
    },
    "[data-slot='select-item']": {},
    "[data-slot='menu-item']": {},
    "[data-slot='menu-checkbox-item']": {},
    "[data-slot='menu-radio-item']": {},
    "[data-slot='menu-sub-trigger']": {},
    "[data-slot='search-select'] [role='option']": {},
    "[data-slot='chip']:is([data-kind='toggle'], [data-kind='removable'])": {},
    // A recipient chip with a remove button, which a press on the chip does not remove: the
    // button inside it is the target, and the chip is as high as the removable chip.
    "[data-slot='recipient-field-chip'][data-removable]": {},
    "[data-slot='tabs-trigger']": {},
    "[data-slot='copy-button']": {},
    "[data-slot='copy-field-reveal']": {},
    "[data-slot='copy-button'][data-size^='icon']": {
        from: "[data-slot='copy-button']",
        width: true,
    },
    "[data-slot='copy-field-reveal'][data-size^='icon']": {
        from: "[data-slot='copy-field-reveal']",
        width: true,
    },
    "[data-slot='combobox-field']": {},
    "[data-slot='combobox-option']": {},
    "[data-slot='choice-card']": {},
    // The colour and icon pickers' trigger stretches to its field box, the input rule's 48px.
    "[data-slot='input']:not(:has(> input)) > button": { from: "[data-slot='input']" },
    // A split button is one control: its arrow is a 48 x 48 part of it.
    "[data-slot='split-button'] > [data-slot='split-button-trigger']": { width: true },
    // The switch and the radio circle are smaller than a target; their row is the target.
    "[data-slot='switch-field']": {},
    // The checkbox is 28px; its row is the target, as the radio option's is.
    "[data-slot='checkbox-field']": {},
    // A press anywhere on the slider's row moves the nearest thumb there.
    "[data-slot='slider-control']": {},
    // An editable slider's number field: a field box, 48px high and wider than that.
    "[data-slot='slider-field']": {},
    "[data-slot='radio-option']": {},
    // The calendar's parts, in its popover and its phone sheet: a day 48 x 48 (the panel grows to
    // hold seven), the month buttons 48 x 48, the two selects and the footer's buttons.
    "[data-slot='calendar-day']": { width: true },
    "[data-slot='calendar-nav']": { width: true },
    "[data-slot='calendar-select']": {},
    "[data-slot='calendar-footer-button']": {},
    // The until picker's open-end button, joined to the date box or the open-end label.
    "[data-slot='until-date-picker-toggle']": {},
    // The time picker's hour and minute rows, in its popover; their width is the column's.
    "[data-slot='time-picker-option']": {},
    // The Clear and Done under the time picker's columns; "OK"-short words still get 48px.
    "[data-slot='time-picker-footer-button']": { width: true },
    // The list fields' boxes (a press hands the caret to the input) and their rows.
    "[data-slot='multi-select-box']": {},
    "[data-slot='multi-select-option']": {},
    "[data-slot='tag-input-box']": {},
    "[data-slot='tag-input-suggestion']": {},
    "[data-slot='recipient-field-box']": {},
    "[data-slot='recipient-field-suggestion']": {},
    // The location field's box (a press hands the caret to the number inside it).
    "[data-slot='location-field-box']": {},
    // A location map's zoom buttons, 48 x 48.
    "[data-slot='location-map-zoom']": { width: true },
    // A point map's zoom and Show all buttons, 48 x 48.
    "[data-slot='point-map-zoom']": { width: true },
    "[data-slot='point-map-fit']": { width: true },
    // The search field's box; its clear button is in `UNDER`.
    "[data-slot='search-field']": {},
    // The folded filter bar's Filter button; its width is its label's.
    "[data-slot='filter-bar-fold']": {},
    // A PinField's second row (`confirm`), the first row's 64 x 48 box.
    "[data-slot='pin-field-repeat'] > [role='group'] > [data-slot='input']": {
        from: "[data-slot='input']",
        width: true,
    },
    // A navigation row and a group's row, in the column, a drawer and a flyout panel; their width
    // is the column's. In the rail each is a 48 x 48 cell.
    "[data-slot='nav-item']": {},
    "[data-slot='nav-group-trigger']": {},
    "[data-rail] [data-slot='nav-item']": { from: "[data-slot='nav-item']", width: true },
    // A phone tab bar's entry and its More entry: the whole cell, 63px high in the 64px bar less
    // its 1px top edge, at least 64px wide on a 320px phone with five; the rule names the floor.
    "[data-slot='nav-tab']": {},
    "[data-slot='nav-tab-more']": {},
    "[data-rail] [data-slot='nav-group-trigger']": {
        from: "[data-slot='nav-group-trigger']",
        width: true,
    },
    // A tree navigation row, in the column and a drawer; its width is the column's. In the rail
    // it is a 48 x 48 cell.
    "[data-slot='tree-nav-row']": {},
    "[data-rail] [data-slot='tree-nav-row']": { from: "[data-slot='tree-nav-row']", width: true },
    // The user menu's two triggers: the row as wide as its column, the avatar 48 x 48.
    "[data-slot='user-menu-trigger'][data-trigger='row']": {},
    "[data-slot='user-menu-trigger'][data-trigger='avatar']": { width: true },
    // The row kebab, in a row-actions list and in a data table's actions cell, and the sort head's
    // button, which fills its head. In a table the kebab's twin keeps its glyph beside a dense table.
    "[data-slot='row-actions-trigger']": { width: true },
    "[data-slot='table-cell'] [data-slot='row-actions'] > [data-slot='row-actions-trigger']": {
        from: "[data-slot='row-actions-trigger']",
    },
    "[data-slot='data-table-sort']": {},
    // A column head's hint (issue #267): its info button 48 x 48.
    "[data-slot='data-table-hint']": { width: true },
    // A long data table's Back to top pill (stage 13): 48px high, its width from its words.
    "[data-slot='data-table-back-to-top']": {},
    // A data table's cards (stage 10): the card's box label 48 x 48, the kebab in a card the row
    // kebab's, a caret 48 x 48, the select-all row at least 48px high and the compact column menu
    // trigger 48 x 48.
    "[data-slot='data-table-card-select']": { width: true },
    // A tile's box is pressed on its plate, 48 x 48 of which 36px are drawn; its menu button is
    // 48 x 48.
    "[data-slot='tile-grid-plate']": { width: true },
    "[data-slot='tile-grid-menu']": { width: true },
    "[data-slot='data-table-card-head'] [data-slot='row-actions-trigger']": {
        from: "[data-slot='row-actions-trigger']",
    },
    "[data-slot='data-table-card-caret'] > button": { width: true },
    "[data-slot='data-table-select-all']": {},
    "[data-slot='column-menu-trigger']": { width: true },
    // The selector is the trigger AND the clear button beside it; the trigger is the target, and
    // the clear button's own rule (`UNDER`) takes the height back to the trigger's inside.
    "[data-slot='search-select'] > button": {},
    // The line chart's legend buttons, the filter bar's Reset, the colour picker's mix well and the
    // range picker's presets (the time picker option's look), as stage 4's page draws them.
    "[data-slot='line-chart-series']": {},
    "[data-slot='filter-bar-reset']": {},
    "[data-slot='colour-picker-well']": { width: true },
    "[data-slot='date-range-picker-preset']": {},
    // The notification list, as stage 5's page draws it: the bell 48 x 48, the chips, the
    // mark-all button and "Try again" at least 48px high (their width is their label's), a row's
    // open button at least 48px high and each row action 48px wide and as high as its row. The
    // mark-all button has no slot of its own (its markup is pinned), so it is reached from the
    // panel by its test id.
    "[data-slot='notification-list-trigger']": { width: true },
    // The task list (stage 12, T4): a row action 48 x 48, the head's actions, a group's Show all
    // and the tray's trigger at least 48px high (their width is their label's).
    "[data-slot='task-list-action']": { width: true },
    "[data-slot='task-list-head-action']": {},
    "[data-slot='task-list-group-more']": {},
    "[data-slot='task-tray-trigger']": {},
    // A result window's search trigger: the full form is a text button, whose width is its own; the
    // square's side is the property its class strings read, held on its own below.
    "[data-slot='result-window-trigger']": {},
    "[data-slot='notification-chip']": {},
    [NOTIFICATION_READ_ALL]: {},
    "[data-slot='notification-retry']": {},
    "[data-slot='notification-row'] > button:first-child": {},
    "[data-slot='notification-row'] > button:not(:first-child)": { width: true },
    // The month navigator, as stage 10's page draws it: a day 48px high (its width is the root's
    // seventh, 48 at the root's 352px and under it in a narrower column, `docs/residuals.md`) and
    // the chevrons 48 x 48.
    "[data-slot='month-navigator-day']": {},
    "[data-slot='month-navigator-nav']": { width: true },
    // The numeric keypad (stage 12): every key 72 x 72, OK and a caller's control in OK's cell
    // 72px high, as wide as the grid's column (at least 72px, `minmax(4.5rem, 1fr)`).
    // A conversation row (stage 13): 64px high, the option a press lands on.
    "[data-slot='conversation-list-row']": {},
    // A panel stack's bar (its name is the button a press opens it by) and its "+N" button.
    "[data-slot='panel-stack-bar-name']": {},
    "[data-slot='panel-stack-more']": { width: true },
    // The button an idle timer chip draws, a 48px chip of its own.
    "[data-slot='timer-chip-start']": {},
    "[data-slot='numeric-keypad-key']": { width: true },
    "[data-slot='numeric-keypad-key'][data-key='submit']": {},
    "[data-slot='numeric-keypad'] > [data-slot='numeric-keypad-action'] > *": {},
};

/**
 * Parts a press lands on that are smaller than 48 by the approved scale, each with the box it
 * declares and the reason. Pinned by figure, so a change to either is a visible edit.
 */
const UNDER: Record<string, { declares: Record<string, string>; fixed?: true; why: string }> = {
    "[data-slot='funnel-chart-step']": {
        declares: { 'min-height': '2.75rem' },
        why: "44 high, the approved page's touch row (F-3 A), the chart's own pitch rather than a control's",
    },
    "[data-slot='gantt-chart-grip']": {
        declares: { width: '1.5rem' },
        fixed: true,
        why: "the approved page's 24px grip past a bar's end (G-12): it stands on the bar's 24px, and the row's menu carries every edit a grip makes",
    },
    "[data-slot='availability-grid-bar']": {
        declares: { height: '1.75rem' },
        fixed: true,
        why: "the approved page's 28px bar: a press on it places the range, and the 48px buttons under the box are a phone's controls",
    },
    "[data-slot='chat-reactions'] [data-slot='chip'][data-kind]": {
        declares: { 'min-height': '2.25rem' },
        why: "36 high, the approved page's reaction chip (stage 13, C6), kept on one line",
    },
    "[data-slot='dashboard-grid-move']": {
        declares: { 'min-width': '2.75rem', 'min-height': '2.75rem' },
        why: "the approved page's 44px, so the strip fits a 3-column widget on a tablet (whether it should be 48 is recorded in docs/residuals.md)",
    },
    "[data-slot='dashboard-grid-chrome'] > :is(button, a)": {
        declares: { 'min-width': '2.75rem', 'min-height': '2.75rem' },
        why: "the approved page's 44px, so the strip fits a 3-column widget on a tablet (whether it should be 48 is recorded in docs/residuals.md)",
    },
    "[data-slot='dashboard-grid-resize']": {
        declares: { 'min-width': '2.75rem', 'min-height': '2.75rem' },
        why: "the approved page's 44px, so the strip fits a 3-column widget on a tablet (whether it should be 48 is recorded in docs/residuals.md)",
    },
    ":is([data-slot='timer-chip-pause'], [data-slot='timer-chip-resume'], [data-slot='timer-chip-stop'])":
        {
            declares: { 'min-width': '3rem', 'min-height': '2.875rem' },
            why: "48 x 46, the approved page's figure (issue #272, 4-1 A): the 48px chip's height less its 1px edges",
        },
    "[data-slot='chip-remove']": {
        declares: { 'min-width': '2rem', 'min-height': '2rem' },
        why: "32 x 32, the approved remove button, inside the chip's 48px",
    },
    "[data-slot='recipient-field-remove']": {
        declares: { 'min-width': '2rem', 'min-height': '2rem' },
        why: "32 x 32, the chip's remove button, inside the recipient chip's 48px",
    },
    "[data-slot='recipient-field-expand']": {
        declares: { 'min-width': '2rem', 'min-height': '2rem' },
        why: "32 x 32, a group chip's expand button, beside its remove button",
    },
    [`${DATES} > div > button`]: {
        declares: { 'min-width': '3rem', height: 'auto', 'align-self': 'stretch' },
        why: "48 x 46: 48px wide and the box's height less its 1px edges",
    },
    // The clear button sits over the trigger's end, 48 wide and the trigger's height less its 1px
    // edges, as the stage 4 page draws it; beside a page density its height stays the box's.
    [SEARCH_CLEAR]: {
        declares: { 'min-width': '3rem', 'min-height': '0', height: 'auto' },
        why: "48 x 46: 48px wide and the trigger's height less its 1px edges",
    },
    "[data-slot='combobox-clear']": {
        declares: { 'min-width': '3rem', 'align-self': 'stretch' },
        why: "48 x 46, flush with the field box's end: the box's height less its 1px edges",
    },
    // Drawn over the field box's end (`absolute inset-y-0 right-0`), so its height is the box's.
    "[data-slot='time-picker-trigger']": {
        declares: { 'min-width': '3rem' },
        why: "48 x 46, over the field box's end: the box's height less its 1px edges",
    },
    // Inside the search field's box, top to foot of its inside, so it overhangs nothing.
    "[data-slot='search-field-clear']": {
        declares: { 'min-width': '3rem', 'min-height': '2.875rem' },
        why: "48 x 46: 48px wide and the box's height less its 1px edges",
    },
    "[data-slot='checkbox']": {
        declares: { 'min-width': '1.75rem', 'min-height': '1.75rem' },
        why: '28 x 28, the approved box; its 48px hit target is the label row the consumer draws',
    },
    // A message row's box is a picture of the checkbox: a press on it checks the row alone, and the
    // row around it (the option) is the target a press on anything else in it reaches.
    "[data-slot='message-list-check']": {
        declares: { 'min-width': '1.75rem', 'min-height': '1.75rem' },
        why: "28 x 28, the checkbox's touch box; the row it sits in is the option's target",
    },
    // Text inside a line of names: its height is the hit target, its width its words.
    "[data-slot='message-header-more']": {
        declares: { 'min-height': '3rem' },
        why: '48 high, as wide as its words ("and 3 more"); the line of names grows with it',
    },
    // In the sheet (below 640px for a date picker, 768px for a range picker) the panel is the
    // screen's width and a day takes its seventh: 48 from a 384px screen (7 x 48, the grid's
    // 8 x 2px spacing, the sheet's 2 x 16px padding), 46.7 at 375.
    "[data-slot='calendar-panel'][data-layout='sheet'] [data-slot='calendar-day']": {
        declares: { 'min-width': '0' },
        why: "the phone sheet's seventh: 46.7 wide at a 375px screen, 48 from 384px",
    },
    "[data-slot='segmented-choice-option']": {
        declares: { 'min-height': '2.75rem' },
        why: 'the approved 44px option, in a track at least 48px (50: 2px inset, 1px edge)',
    },
    // A nested row keeps a step below its parent (stage 4's page): 44 clears WCAG 2.5.8's 24px
    // nearly twice. Its width is the column's.
    "[data-slot='nav-group-kids'] [data-slot='nav-item']": {
        declares: { 'min-height': '2.75rem' },
        why: "the approved 44px nested row, a step below its parent's 48",
    },
    "[data-slot='nav-group-kids'] [data-slot='nav-group-trigger']": {
        declares: { 'min-height': '2.75rem' },
        why: "the approved 44px nested row, a step below its parent's 48",
    },
    // A tree row inside an open folder keeps the nested navigation row's 44px.
    "[data-slot='tree-nav-group'] [data-slot='tree-nav-row']": {
        declares: { 'min-height': '2.75rem' },
        why: "the navigation's 44px nested row, a step below its parent's 48",
    },
    // A sortable tree's row and its buttons (stage 20's page, decision S1-11): the row is the
    // target a finger presses, its handle and chevron keep their box, and the buttons and the
    // kebab that folds them are 36 x 36 inside it. 36 clears WCAG 2.5.8's 24px.
    "[data-slot='sortable-tree-row']": {
        declares: { 'min-height': '2.75rem' },
        why: "the approved 44px row (stage 20, decision S1-11), the nested navigation row's height",
    },
    // A workflow builder's outline row (stage 24's page): 52px at the touch size whatever the
    // table density, whose rows run from 36 to 56px.
    "[data-slot='workflow-row']": {
        declares: { 'min-height': '3.25rem' },
        why: 'the approved 52px row of the workflow outline (stage 24)',
    },
    "[data-slot='sortable-tree-action']": {
        declares: { 'min-width': '2.25rem', 'min-height': '2.25rem' },
        why: '36 x 36, the approved row button (stage 20, decision S1-11), inside the 44px row',
    },
    "[data-slot='sortable-tree-more']": {
        declares: { 'min-width': '2.25rem', 'min-height': '2.25rem' },
        why: '36 x 36, the kebab that folds the row buttons (stage 20, decision S1-11)',
    },
    // The calendar view's events (stage 4's page): 32px, kept under 48 on purpose, because three
    // 48px events would need a 170px week and a month of six weeks would no longer fit a screen.
    // 32 clears WCAG 2.5.8's 24px. A month row and the "+n more" panel's rows are `timed`.
    "[data-slot='calendar-view-event'][data-kind='timed']": {
        declares: { 'min-height': '2rem' },
        why: "32px, the approved event row: a month's three rows at 48 would not fit a screen",
    },
    // An all-day bar, in a month's day and in the week's all-day row alike.
    [BAR]: {
        declares: { 'min-height': '2rem' },
        why: "32px, the approved event row: a month's three rows at 48 would not fit a screen",
    },
    "[data-slot='calendar-view-more']": {
        declares: { 'min-height': '2rem' },
        why: '32px, the height of the event rows it stands among',
    },
    // A week's hour block keeps the height its time computes, with this floor; a short one that
    // grows overlaps what follows it in its column, as a long one already does.
    "[data-slot='calendar-view-event'][data-kind='block']": {
        declares: { 'min-height': '2rem' },
        why: "a 32px floor under the block's computed height",
    },
    // An editable block's resize grip (stage 13's page): a 24px zone across the block's foot,
    // reaching 12px below it, a part of the block, which is the target the grip sits in.
    "[data-slot='calendar-view-grip']": {
        declares: { height: '1.5rem', bottom: '-0.75rem' },
        fixed: true,
        why: "24px, WCAG 2.5.8's figure: a zone on the foot of a block that is itself at least 32px",
    },
    // A day of the calendar's compact strip (stage 12's page): 68px high, under 48 by its width.
    "[data-slot='calendar-view-strip-day']": {
        declares: { 'min-height': '4.25rem' },
        why: 'a seventh of the compact box: 47.9 wide at 375px, 45.7 at 360',
    },
    // A pressable week number, 48 high in the week column the page draws 40px wide.
    "[data-slot='month-navigator-week']": {
        declares: { 'min-height': '3rem', 'font-size': '0.8125rem' },
        why: "48 x 40: 48px high in the approved page's 40px week column",
    },
    "[data-slot='switch']": {
        declares: { width: '3.5rem', height: '2rem' },
        fixed: true,
        why: "56 x 32, exact because the thumb's travel is computed from it; its hit target is a SwitchField's 48px row or the consumer's label row",
    },
};

/**
 * Targets the stylesheet does not reach at all, each with what it measures at touch size and
 * the slot the follow-up gives it. A rule that starts naming that slot fails the last case here,
 * so the entry has to move into the tables above with its figure.
 */
const UNREACHED: Record<string, { slot: string; figure: string }> = {};

/** Parts drawn inside a target, which take a size but are not themselves pressed apart from it. */
const INSIDE = new Set([
    // The system picker fills the mix well, past its edges as it does at the normal size.
    "[data-slot='colour-picker-well'] > input",
    "[data-slot='switch-field'] > [data-slot='switch']",
    "[data-slot='switch-thumb']",
    "[data-slot='switch-thumb'][data-state='checked']",
    // The segmented choice's track: the options inside it are what a press lands on.
    "[data-slot='segmented-choice']",
    // The move pair's box: the two buttons inside it are what a press lands on.
    "[data-slot='repeatable-rows-move']",
    "[data-slot='radio-indicator']",
    "[data-slot='radio-dot']",
]);

const FIELD = "[data-brix-page-shape] [data-slot='form-section'] [data-slot='form-field']";

/** Type, glyphs, edges and the inner inputs: nothing here is a box a press is aimed at. */
const NOT_A_TARGET = new Set([
    // The empty place a tree's card without children keeps for a caret.
    "[data-slot='data-table-card-leaf']",
    // A location map's zoom plate takes the touch radius; the buttons on it are the targets.
    "[data-slot='location-map'] > :has(> [data-slot='location-map-zoom'])",
    "[data-slot='point-map'] > :has(> [data-slot='point-map-zoom'])",
    "[data-slot='chat-composer'] [contenteditable]",
    "[data-slot='form-field-hint']",
    // The value at the end of a field's label line is read, not pressed.
    "[data-slot='form-field-label-end']",
    // The slider sets its thumb's size and its track's thickness for its parts; its value and its
    // end labels are read, not pressed.
    "[data-slot='slider']",
    "[data-slot='slider-value']",
    "[data-slot='slider-bounds']",
    // The repeatable rows set their tracks for their rows; the buttons in them are the targets.
    "[data-slot='repeatable-rows']",
    "[data-slot='copy-button'] svg:not([class*='size-'])",
    "[data-slot='copy-field-reveal'] svg:not([class*='size-'])",
    // The copy field's box is read, not pressed; the two buttons in it are the targets. A box
    // whose value wraps, and that value, are placed so the buttons and a one-line value sit where
    // they sit without wrapping (the case at the end).
    "[data-slot='copy-field-box']",
    "[data-slot='copy-field-box'][data-wrap]",
    "[data-slot='copy-field-warning'] + [data-slot='copy-field-box'][data-wrap]",
    "[data-slot='copy-field-value'][data-wrap]",
    // A description list's wrapped value is read, not pressed; it is placed so a one-line value sits
    // on its copy button as the unwrapped one does (the case at the end).
    "[data-slot='description-value'][data-wrap]:has(+ [data-slot='copy-button'])",
    "[data-slot='checkbox-indicator'] svg",
    "[data-slot='message-list-check'] svg",
    // A panel stack's lengths for its script, its header and a bar's box: the buttons in them are
    // the targets.
    "[data-slot='panel-stack']",
    "[data-slot='panel-stack-head']",
    "[data-slot='panel-stack-title']",
    "[data-slot='panel-stack-bar']",
    // The selection bar's place keeps its buttons' 48px, and its count is read, not pressed.
    "[data-slot='selection-bar-toolbar']",
    "[data-slot='selection-bar-selection-count']",
    // A tile's two lines are read, not pressed: the tile around them is the target.
    "[data-slot='tile-grid-title']",
    "[data-slot='tile-grid-secondary']",
    // The twins that keep the touch type beside a page density (control-size-css.test.ts).
    `${FIELD} [data-slot='input'][data-slot]`,
    `${FIELD} [data-slot='select-trigger'][data-slot]`,
    `${FIELD} [data-slot='search-select'][data-slot] > button`,
    `${FIELD} ${DATES}[data-slot] > div`,
    `${FIELD} [data-slot='label'][data-slot]`,
    `${FIELD} > [role='group'] > [data-slot='input'][data-slot]`,
    `${FIELD} [data-slot='input'][data-pin-box][data-slot]`,
    `${FIELD} [data-slot='pin-field-repeat'] > [role='group'] > [data-slot='input'][data-slot]`,
    "[data-brix-page-shape] [data-slot='tabs-list'][data-variant] [data-slot='tabs-trigger'][data-slot]",
    "[data-slot='split-button'] > [data-slot='button']:not(:last-child)",
    // The until picker's open-end label is read, not pressed (48px high beside its toggle), and
    // its date box's end corners are the join.
    "[data-slot='until-date-picker-label']",
    // The calendar panel's width, which holds seven 48px days, and the two-month header's spacers.
    "[data-slot='calendar-panel'][data-layout='one']",
    "[data-slot='calendar-panel'][data-layout='two']",
    "[data-slot='calendar-nav-spacer']",
    "[data-slot='until-date-picker'] > [data-slot='date-picker'] > div",
    "input[data-slot='input']",
    "[data-slot='input'] > input",
    "[data-slot='location-field-box'] > input",
    // The time picker's text: 16px in, and clear of the 48px clock at its end.
    "[data-slot='input']:has(> [data-slot='time-picker-trigger']) > input",
    // The time picker's columns above its footer: a height that leaves the footer in view.
    ":has(+ [data-slot='time-picker-footer']) [role='listbox']",
    `${DATES} > div > input`,
    "[data-slot='label']",
    "[data-slot='button'] svg:not([class*='size-'])",
    "[data-slot='chip'][data-kind='toggle'][aria-pressed='false']",
    // The timer chip's box, 48px high round its controls, its end padding, its glyphs and its dot:
    // the controls and the start button are the targets.
    "[data-slot='timer-chip'] > [role='timer']",
    "[data-slot='timer-chip'] > [role='timer']:has(> [data-slot='timer-chip-controls'])",
    "[data-slot='timer-chip'] > [role='timer'] > svg",
    "[data-slot='timer-chip-start'] > svg",
    ":is([data-slot='timer-chip-pause'], [data-slot='timer-chip-resume'], [data-slot='timer-chip-stop']) > svg",
    "[data-slot='timer-chip-dot']",
    "[data-slot='chip-remove'] svg",
    "[data-slot='chip-icon'] svg",
    "[data-slot='chip-lock']",
    // A recipient chip's width cap, its face, a group's glyph and a suggestion row's face: read
    // inside a target, not pressed apart from it.
    "[data-slot='recipient-field-remove'] svg",
    "[data-slot='recipient-field-expand'] svg",
    "[data-slot='recipient-field-chip-icon'] svg",
    "[data-slot='recipient-field-chip']",
    "[data-slot='recipient-field-box'] [data-slot='recipient-field-chip'] > [data-slot='record-avatar']",
    "[data-slot='recipient-field-group-glyph']",
    "[data-slot='recipient-field-group-glyph'] svg",
    "[data-slot='recipient-field'] [data-slot='recipient-field-suggestion'] > :is([data-slot='record-avatar'], [data-slot='recipient-field-row-group'])",
    "[data-slot='switch-field'] > label",
    "[data-slot='switch-field-description']",
    "[data-slot='checkbox-field'] > label",
    "[data-slot='checkbox-field-description']",
    "[data-slot='checkbox-field-reason']",
    "[data-slot='radio-label']",
    "[data-slot='radio-description']",
    "[data-slot='radio-reason']",
    // The navigation's glyphs, the current row's bar, a section's header and title, and the rail's
    // width, which holds a 48px cell and its two 6px gutters. The count pill is read, not pressed,
    // and no rule names it.
    "[data-slot='nav-item']::before",
    "[data-slot='nav-group-trigger']::before",
    "[data-slot='nav-icon']",
    "[data-slot='nav-icon'] > svg",
    "[data-slot='nav-group-chevron']",
    "[data-slot='nav-section-header']",
    "[data-slot='nav-section-title']",
    ":is([data-slot='nav-sidebar'], [data-slot='nav-sidebar-column'])[data-rail]",
    "[data-slot='nav-sidebar-column'][data-rail] > [data-slot='nav-sidebar']",
    "[data-rail] [data-slot='nav-item']::before",
    "[data-rail] [data-slot='nav-group-trigger']::before",
    // The tab bar's pill and its glyph, inside the entry that is the target.
    "[data-slot='nav-tab-pill']",
    "[data-slot='nav-tab-pill'] > svg",
    // The tree navigation's glyphs, the current row's bar and a section's heading and title.
    "[data-slot='tree-nav-row']::before",
    "[data-slot='tree-nav-icon']",
    "[data-slot='tree-nav-icon'] > svg",
    "[data-slot='tree-nav-toggle']",
    "[data-slot='tree-nav-toggle-spacer']",
    "[data-slot='tree-nav-section-head']",
    "[data-slot='tree-nav-section-title']",
    "[data-rail] [data-slot='tree-nav-row']::before",
    // A month's day cell is far over 48 both ways; only its three event slots grow, to 34px, on
    // the week row whose tracks the cells take as a subgrid. The dot of a timed row is 8px.
    `${MONTH} [data-slot='calendar-view-week']`,
    // A two-line month's six slots, and a two-line row's line spacing and second line: the row's
    // height is the timed row's rule.
    `${MONTH}[data-lines='2'] [data-slot='calendar-view-week']`,
    "[data-slot='calendar-view-event'][data-lines='2']",
    "[data-slot='calendar-view-event'][data-lines='2'] > span:last-child",
    // A three-line row's line spacing and its second and third lines, in the month's auto rows.
    THREE_ROW,
    `${THREE_ROW} > span:nth-child(n + 3)`,
    // The week's all-day lane, which the component's row, tracks, hour head and run-on titles read,
    // and a run-on title, which is read, not pressed (`pointer-events-none`). The work week, the
    // day and a span of days take the week's lane.
    WEEK,
    WORKWEEK,
    DAY_VIEW,
    DAYS_VIEW,
    "[data-slot='calendar-view-run-on']",
    "[data-slot='calendar-view-event'][data-kind='timed'] > span:first-child",
    // An inactive block's grip, which the touch size hides, and the active grip's bar, which is
    // drawn, not pressed: the zone around it is.
    "[data-slot='calendar-view-event']:not([data-active]) [data-slot='calendar-view-grip']",
    "[data-slot='calendar-view-grip'] > span",
    // A compact strip day's weekday and number, and a compact day row's time: read, not pressed.
    "[data-slot='calendar-view-strip-day'] > span:first-child",
    "[data-slot='calendar-view-strip-day'] > span:nth-child(2)",
    "[data-slot='calendar-view-event'][data-kind='day'] > span:nth-child(3)",
    // A card's head line, which holds the 48px box, title, status and kebab; the compact column
    // menu trigger's glyph.
    "[data-slot='data-table-card-head']",
    "[data-slot='column-menu-trigger'] svg",
    // A data table's actions cell drops its block padding, so its row is the kebab's 48px.
    "[data-slot='table-cell'][data-actions-cell]",
    // The search select's chevron and clear glyph at 20px, and the value's room for the clear
    // button and its 6px gap (54px), and the clear button's height beside a page density.
    "[data-slot='search-select'] > button[role='combobox'] > span:last-child > svg",
    "[data-slot='search-select'] > [data-slot='search-select-clear'] > svg",
    "[data-slot='search-select']:has(> [data-slot='search-select-clear']) > button[role='combobox'] > span:not([data-slot]):nth-last-child(2)",
    `${FIELD} [data-slot='search-select'][data-slot] > [data-slot='search-select-clear']`,
    // A trailing hint or unavailable tag, last before the chevron, keeps the clear button's room.
    "[data-slot='search-select']:has(> [data-slot='search-select-clear']) > button[role='combobox'] > :is([data-slot='search-select-trigger-hint'], [data-slot='search-select-unavailable']):nth-last-child(2)",
    // A legend button's line, the count beside Reset, and the custom row around the mix well: its
    // 56px row, its divider and the hex field's type.
    "[data-slot='line-chart-series'] > svg",
    "[data-slot='filter-bar-status']",
    "div:has(> [data-slot='colour-picker-well'])",
    "[data-slot='colour-picker-well'] + span",
    "[data-slot='colour-picker-well'] ~ input",
    // The notification list's glyphs (the bell's, a row action's, the chevron's), the head that
    // wraps when its controls no longer fit one line, and the after section's heading, which is
    // read, not pressed.
    "[data-slot='notification-list-trigger'] > svg",
    "[data-slot='notification-row'] > button:not(:first-child) > svg",
    "[data-slot='notification-chevron'] > svg",
    NOTIFICATION_HEAD,
    "[data-slot='notification-list-after'] > h3",
    // The bell's marker, a dot that is read, not pressed.
    "[data-slot='notification-list-marker']",
    // The task list's type, a row's padding, its name, readout, second line and error, and a row
    // action's glyph: read, not pressed.
    "[data-slot='task-list']",
    "[data-slot='task-list-item']",
    "[data-slot='task-list-name']",
    "[data-slot='task-list-readout']",
    "[data-slot='task-list'] [data-slot='progress-bar-detail']",
    "[data-slot='task-list-error']",
    "[data-slot='task-list-action'] > svg",
    // The search trigger's glyph, and its keycaps, dropped in the button and in its tooltip.
    "[data-slot='result-window-trigger'] > svg",
    "[data-slot='result-window-trigger'] > [data-slot='keycap']",
    "[data-slot='result-window-trigger-keys']",
    // The month navigator's width, its week column, its title, a mark's dot and a day's number:
    // read, not pressed.
    "[data-slot='month-navigator']",
    "[data-slot='month-navigator']:has([data-slot='month-navigator-week-col'])",
    "[data-slot='month-navigator-week-col']",
    "[data-slot='month-navigator-title']",
    "[data-slot='month-navigator-mark']",
    "[data-slot='month-navigator-number']",
    // A dashboard grid's widget in edit mode, which sets the strip's row, the strip itself and the
    // glyphs of its handles and of a caller's control: read inside a target, not pressed apart.
    "[data-slot='dashboard-grid-item']:has(> [data-slot='dashboard-grid-strip']:not([data-over]))",
    "[data-slot='dashboard-grid-strip']:not([data-over])",
    "[data-slot='dashboard-grid-strip']",
    "[data-slot='dashboard-grid-move'] svg",
    "[data-slot='dashboard-grid-chrome'] > :is(button, a) svg",
    "[data-slot='dashboard-grid-resize'] svg",
    // A sortable list's row and its pointer copy, which carry the 48px handle; the fixed lock,
    // which takes the handle's box and is not pressed; an empty list's line and a drag's empty
    // slot; and a nested list's indent: read, not pressed.
    "[data-slot='sortable-list-item']",
    "[data-slot='sortable-list-copy']",
    "[data-slot='sortable-list-fixed']",
    "[data-slot='sortable-list-empty']",
    "[data-slot='sortable-list-slot']",
    "[data-slot='sortable-list-nested']",
    // The availability grid sets its handles' size and its head row's height for its parts; the
    // handles are the slider's thumbs, and the head band beside them takes the same press.
    "[data-slot='availability-grid']",
    "[data-slot='availability-grid'][data-days='several']",
    // The timeline rows set their blocks' hit width for their hit areas, which are drawn under
    // the blocks and take the block's own press.
    "[data-slot='timeline-rows']",
    // The numeric keypad's grid, which sets its columns and gap, and the backspace glyph: neither
    // is pressed on its own.
    "[data-slot='numeric-keypad']",
    "[data-slot='numeric-keypad-key'][data-key='backspace'] > svg",
    // The Gantt chart sets its rows' height for its parts: a row is read, its tree item pressed
    // through the row's full height.
    "[data-slot='gantt-chart'][data-scale]",
    // Where a grip stands past a bar's end, and the link dots a finger never sees.
    "[data-slot='gantt-chart-grip'][data-edge='start']",
    "[data-slot='gantt-chart-grip'][data-edge='end']",
    "[data-slot='gantt-chart-link-dot']",
    // The heatmaps set the scale they draw at: a day or a cell is the drawing's own rect, sized by
    // it, and the hidden table's buttons are the equivalent at the normal size.
    "[data-slot='calendar-heatmap']",
    "[data-slot='matrix-heatmap']",
    // A sortable head's gap for its hint button is room, not a target: the button over it is.
    "[data-slot='data-table-hint-gap']",
]);

describe('touch hit targets', () => {
    it('classifies every selector in the stylesheet', () => {
        const known = new Set([
            ...Object.keys(TARGETS),
            ...Object.keys(UNDER),
            ...INSIDE,
            ...NOT_A_TARGET,
        ]);
        expect([...declared.keys()].filter((selector) => !known.has(selector))).toEqual([]);
        expect([...known].filter((selector) => !declared.has(selector))).toEqual([]);
    });

    for (const [selector, { from, width }] of Object.entries(TARGETS)) {
        it(`${selector} is at least ${MIN}px ${width ? 'square' : 'high'}`, () => {
            const box = declared.get(selector)!;
            const tall = from === undefined ? box : declared.get(from)!;
            expect(px(tall.get('min-height')), `${selector} min-height`).toBeGreaterThanOrEqual(
                MIN,
            );
            if (width)
                expect(px(box.get('min-width')), `${selector} min-width`).toBeGreaterThanOrEqual(
                    MIN,
                );
        });
    }

    /**
     * A target's size is a floor, never a fixed size: `Button size="xl"` (52px) stays 52, and a
     * consumer's own taller control (`h-14`) stays taller, while nothing goes under 48.
     */
    it('declares every target as a minimum, so a larger control stays larger', () => {
        const floors = Object.entries(UNDER).filter(([, { fixed }]) => !fixed);
        for (const selector of [...Object.keys(TARGETS), ...floors.map(([selector]) => selector)]) {
            const box = declared.get(selector)!;
            expect(box.has('width'), `${selector} width`).toBe(false);
            if (box.get('height') !== 'auto')
                expect(box.has('height'), `${selector} height`).toBe(false);
        }
    });

    it('keeps the parts under 48 at their approved figures', () => {
        for (const [selector, figure] of Object.entries(UNDER)) {
            const box = declared.get(selector)!;
            for (const [property, value] of Object.entries(figure.declares))
                expect(box.get(property), `${selector} ${property}`).toBe(value);
        }
    });

    it('names none of the unreached targets, so each is moved here when a rule reaches it', () => {
        for (const [part, { slot }] of Object.entries(UNREACHED)) {
            const naming = [...declared.keys()].filter((s) => s.includes(`[data-slot='${slot}']`));
            expect(naming, part).toEqual([]);
        }
    });

    it("the sortable list's handle is 48 × 48 at the touch size", () => {
        const handle = declared.get("[data-slot='sortable-list-handle']")!;
        expect([px(handle.get('min-width')), px(handle.get('min-height'))]).toEqual([48, 48]);
        // Its 56px row holds it, and the fixed lock takes the same box.
        expect(px(declared.get("[data-slot='sortable-list-item']")!.get('min-height'))).toBe(56);
        const lock = declared.get("[data-slot='sortable-list-fixed']")!;
        expect([px(lock.get('min-width')), px(lock.get('min-height'))]).toEqual([48, 48]);
    });

    it('puts the parts drawn inside a row in a row that is itself a target', () => {
        // The switch and the radio circle sit in rows the table above holds at 48.
        expect(px(declared.get("[data-slot='switch-field']")!.get('min-height'))).toBe(MIN);
        expect(px(declared.get("[data-slot='radio-option']")!.get('min-height'))).toBe(MIN);
        expect(px(declared.get("[data-slot='checkbox-field']")!.get('min-height'))).toBe(MIN);
        // The approved figures for what is drawn inside them: a 56 x 32 switch, a 28px circle.
        const control = declared.get("[data-slot='switch']")!;
        expect([px(control.get('width')), px(control.get('height'))]).toEqual([56, 32]);
        const circle = declared.get("[data-slot='radio-indicator']")!;
        expect([px(circle.get('width')), px(circle.get('height'))]).toEqual([28, 28]);
    });

    it('squares the inner corners of a split button and rounds the outer ones', () => {
        const main = declared.get(
            "[data-slot='split-button'] > [data-slot='button']:not(:last-child)",
        )!;
        expect([main.get('border-start-end-radius'), main.get('border-end-end-radius')]).toEqual([
            '0',
            '0',
        ]);
        const arrow = declared.get(
            "[data-slot='split-button'] > [data-slot='split-button-trigger']",
        )!;
        expect([
            arrow.get('border-start-start-radius'),
            arrow.get('border-end-start-radius'),
            arrow.get('border-start-end-radius'),
            arrow.get('border-end-end-radius'),
        ]).toEqual(['0', '0', '0.75rem', '0.75rem']);
    });

    it("squares the until picker's join and rounds its outer corners", () => {
        const corners = (selector: string) => {
            const box = declared.get(selector)!;
            return [
                box.get('border-start-start-radius'),
                box.get('border-end-start-radius'),
                box.get('border-start-end-radius'),
                box.get('border-end-end-radius'),
            ];
        };
        // The date box takes the field's 12px radius from the date rule; its end corners are the join.
        expect(declared.get(`${DATES} > div`)!.get('border-radius')).toBe('0.75rem');
        const box = declared.get(
            "[data-slot='until-date-picker'] > [data-slot='date-picker'] > div",
        )!;
        expect([...box.keys()]).toEqual(['border-start-end-radius', 'border-end-end-radius']);
        expect([box.get('border-start-end-radius'), box.get('border-end-end-radius')]).toEqual([
            '0',
            '0',
        ]);
        expect(corners("[data-slot='until-date-picker-label']")).toEqual([
            '0.75rem',
            '0.75rem',
            '0',
            '0',
        ]);
        expect(corners("[data-slot='until-date-picker-toggle']")).toEqual([
            '0',
            '0',
            '0.75rem',
            '0.75rem',
        ]);
        expect(px(declared.get("[data-slot='until-date-picker-label']")!.get('min-height'))).toBe(
            MIN,
        );
    });

    it('widens the calendar panel to seven 48px days and the grid spacing', () => {
        // `border-spacing-0.5`: 2px between and around the 7 columns, so 8 gaps a grid.
        const grid = 7 * MIN + 8 * 2;
        const width = (layout: string) =>
            px(
                declared
                    .get(`[data-slot='calendar-panel'][data-layout='${layout}']`)!
                    .get('min-width'),
            );
        expect(width('one')).toBe(grid);
        // Two grids and the 14px gap between them (`gap-3.5`). The range picker draws one month
        // at the touch size, beside its presets' column (about 174px), which fits a 768px screen;
        // two are drawn only when the root takes the size while its calendar is open.
        expect(width('two')).toBe(2 * grid + 14);
        // The header's spacers are as wide as the month buttons they stand in for.
        expect(px(declared.get("[data-slot='calendar-nav-spacer']")!.get('min-width'))).toBe(
            px(declared.get("[data-slot='calendar-nav']")!.get('min-width')),
        );
    });

    it("fits the rail's 48px cell inside its 60px, its 1px edge and its two gutters", () => {
        const RAIL = ":is([data-slot='nav-sidebar'], [data-slot='nav-sidebar-column'])[data-rail]";
        const rail = declared.get(RAIL)!;
        const cell = px(declared.get("[data-rail] [data-slot='nav-item']")!.get('min-width'));
        const gutter = px(rail.get('padding-inline'));
        // `border-e` is 1px, inside the border box the width sets: 60 - 2 x 5.5 - 1 = 48.
        expect(px(rail.get('width'))).toBe(60);
        expect(gutter).toBe(5.5);
        expect(px(rail.get('width')) - 2 * gutter - 1).toBe(cell);
        // A framed rail scrolls its rows in the <nav> inside it, which reaches back over the
        // column's gutter and restores it as its own padding: its content is the cell's 48 too.
        const scroller = declared.get(
            "[data-slot='nav-sidebar-column'][data-rail] > [data-slot='nav-sidebar']",
        )!;
        expect(px(scroller.get('margin-inline'))).toBe(-gutter);
        expect(px(scroller.get('padding-inline'))).toBe(gutter);
        const scrollerWidth = px(rail.get('width')) - 2 * gutter - 1 + 2 * gutter;
        expect(scrollerWidth - 2 * px(scroller.get('padding-inline'))).toBe(cell);
        // The current cell's bar hangs into the gutter and no further, so no scroller clips it.
        for (const row of ['nav-item', 'nav-group-trigger'])
            expect(
                px(
                    declared
                        .get(`[data-rail] [data-slot='${row}']::before`)!
                        .get('inset-inline-start'),
                ),
            ).toBe(-gutter);
        // The rail cell's inline padding is gone: the icon is centred in the 48px.
        expect(declared.get("[data-rail] [data-slot='nav-item']")!.get('padding-inline')).toBe('0');
        // The glyphs are 20px, the bar 28px in a 48px row (10px clear above and below).
        expect(px(declared.get("[data-slot='nav-icon'] > svg")!.get('width'))).toBe(20);
        expect(px(declared.get("[data-slot='nav-item']::before")!.get('top'))).toBe(10);
        // The avatar trigger holds the unchanged 32px avatar, centred.
        const avatar = declared.get("[data-slot='user-menu-trigger'][data-trigger='avatar']")!;
        expect(avatar.get('place-items')).toBe('center');
    });

    it("grows a month's three event slots to hold a 32px row and its 1px margins", () => {
        const rows = px(
            declared.get("[data-slot='calendar-view-event'][data-kind='timed']")!.get('min-height'),
        );
        // The week row carries the tracks: a head of at least 24px that grows to the tallest day
        // header, three slots and a filler. Its cells are a subgrid of them.
        expect(
            declared.get(`${MONTH} [data-slot='calendar-view-week']`)!.get('grid-template-rows'),
        ).toBe('minmax(1.75rem, auto) repeat(3, 2.125rem) minmax(0.25rem, 1fr)');
        expect(px('2.125rem')).toBe(rows + 2);
        // With `showAllEvents` the component writes the week's tracks inline through the lane,
        // which an inline style reads; the month sets it to the same slot.
        expect(
            declared.get(`${MONTH} [data-slot='calendar-view-week']`)!.get('--brix-calendar-lane'),
        ).toBe('2.125rem');
        expect(declared.has(`${MONTH} [data-slot='calendar-view-day']`)).toBe(false);
        // The head's 28px floor (4px above the 24px number's row), three 34px slots and the
        // filler's 4px floor, the cell's foot: 134px, the tracks' own, with no cell padding.
        expect(px('1.75rem') + 3 * (rows + 2) + px('0.25rem')).toBe(134);
        for (const selector of [
            "[data-slot='calendar-view-event'][data-kind='timed']",
            BAR,
            "[data-slot='calendar-view-more']",
        ])
            expect(px(declared.get(selector)!.get('font-size')), selector).toBe(15);
    });

    it('grows a two-line month to six slots of the same size, the second line at 13px', () => {
        const one = declared.get(`${MONTH} [data-slot='calendar-view-week']`)!;
        const two = declared.get(`${MONTH}[data-lines='2'] [data-slot='calendar-view-week']`)!;
        expect(two.get('grid-template-rows')).toBe(
            'minmax(1.75rem, auto) repeat(6, 2.125rem) minmax(0.25rem, 1fr)',
        );
        // The lane `showAllEvents` writes through comes from the one-line rule, which matches it too.
        expect(two.has('--brix-calendar-lane')).toBe(false);
        expect(one.get('--brix-calendar-lane')).toBe('2.125rem');
        // A row over two slots: 68px, of which its two 20px lines take 40.
        expect(
            declared.get("[data-slot='calendar-view-event'][data-lines='2']")!.get('row-gap'),
        ).toBe('0');
        expect(
            px(
                declared
                    .get("[data-slot='calendar-view-event'][data-lines='2'] > span:last-child")!
                    .get('font-size'),
            ),
        ).toBe(13);
        // A row over three slots: no gap, and its second and third lines at 13px.
        expect(declared.get(THREE_ROW)!.get('row-gap')).toBe('0');
        expect(px(declared.get(`${THREE_ROW} > span:nth-child(n + 3)`)!.get('font-size'))).toBe(13);
    });

    it("puts the search select's clear button 48px wide between the value and the chevron", () => {
        const clear = declared.get(SEARCH_CLEAR)!;
        const trigger = declared.get("[data-slot='search-select'] > button[role='combobox']")!;
        const chevron = px(
            declared
                .get(
                    "[data-slot='search-select'] > button[role='combobox'] > span:last-child > svg",
                )!
                .get('width'),
        );
        // The trigger's 16px padding, the 20px chevron and the trigger's 6px gap.
        expect(px(clear.get('right'))).toBe(px(trigger.get('padding-inline')) + chevron + 6);
        expect(px(clear.get('top'))).toBe(1);
        expect(px(clear.get('bottom'))).toBe(1);
        expect(clear.get('translate')).toBe('none');
        const value = declared.get(
            "[data-slot='search-select']:has(> [data-slot='search-select-clear']) > button[role='combobox'] > span:not([data-slot]):nth-last-child(2)",
        )!;
        // The value clears the clear button and the gap before the chevron: 48 + 6.
        expect(px(value.get('padding-right'))).toBe(px(clear.get('min-width')) + 6);
        // A trailing hint or tag in its place keeps the same room after it, so the clear button
        // covers none of it and takes none of its presses.
        const trail = declared.get(
            "[data-slot='search-select']:has(> [data-slot='search-select-clear']) > button[role='combobox'] > :is([data-slot='search-select-trigger-hint'], [data-slot='search-select-unavailable']):nth-last-child(2)",
        )!;
        // Physical, as the clear button's `right` and the value's `padding-right` are.
        expect(trail.get('margin-right')).toBe(value.get('padding-right'));
        expect(trail.has('margin-inline-end')).toBe(false);
    });

    it("fits the search field's clear button inside the box's 1px edges", () => {
        const box = px(declared.get("[data-slot='search-field']")!.get('min-height'));
        const clear = declared.get("[data-slot='search-field-clear']")!;
        expect(px(clear.get('min-height'))).toBe(box - 2);
        expect(px(clear.get('min-width'))).toBe(MIN);
    });

    it("sets the week's lane to a 32px bar and its 1px margins, its titles centred on it", () => {
        const bar = px(declared.get(BAR)!.get('min-height'));
        const lane = px(declared.get(WEEK)!.get('--brix-calendar-lane'));
        expect(lane).toBe(bar + 2);
        // The work week, the day and a span of days are the same hours and take the same lane.
        for (const view of [WORKWEEK, DAY_VIEW, DAYS_VIEW])
            expect(declared.get(view)!.get('--brix-calendar-lane')).toBe(
                declared.get(WEEK)!.get('--brix-calendar-lane'),
            );
        // The month's event slots and the week's lanes are one figure.
        expect(
            declared.get(`${MONTH} [data-slot='calendar-view-week']`)!.get('grid-template-rows'),
        ).toBe(
            `minmax(1.75rem, auto) repeat(3, ${declared.get(WEEK)!.get('--brix-calendar-lane')}) minmax(0.25rem, 1fr)`,
        );
        expect(
            declared.get(`${MONTH} [data-slot='calendar-view-week']`)!.get('--brix-calendar-lane'),
        ).toBe(declared.get(WEEK)!.get('--brix-calendar-lane'));
        // A run-on title stands where its bar's top is; its 20px line drops to the bar's middle.
        const title = declared.get("[data-slot='calendar-view-run-on']")!;
        const line = px(title.get('line-height'));
        expect(line).toBe(px(declared.get(BAR)!.get('line-height')));
        expect(px(title.get('margin-top'))).toBe((bar - line) / 2);
        expect(px(title.get('font-size'))).toBe(15);
    });

    it("draws the custom row 56px around the 48px well, 4px clear of the row's edges", () => {
        const row = declared.get("div:has(> [data-slot='colour-picker-well'])")!;
        const well = px(declared.get("[data-slot='colour-picker-well']")!.get('min-height'));
        expect(px(row.get('min-height'))).toBe(56);
        // 3px of padding and the row's 1px edge above and below the well.
        expect(px(row.get('min-height'))).toBe(well + 2 * 3 + 2 * 1);
        expect(row.get('padding')).toBe('0.1875rem 0.75rem 0.1875rem 0.1875rem');
        // The system picker keeps its 8px overhang past the well on every side.
        const input = declared.get("[data-slot='colour-picker-well'] > input")!;
        expect(px(input.get('width'))).toBe(well + 2 * 8);
        // The preset rows take the time picker option's look.
        const preset = declared.get("[data-slot='date-range-picker-preset']")!;
        const option = declared.get("[data-slot='time-picker-option']")!;
        expect([...preset]).toEqual([...option]);
    });

    it("starts the time picker's text 16px in and clears its 48px clock", () => {
        const text = declared.get(
            "[data-slot='input']:has(> [data-slot='time-picker-trigger']) > input",
        )!;
        expect(px(text.get('padding-left'))).toBe(16);
        expect(px(text.get('padding-right'))).toBe(
            px(declared.get("[data-slot='time-picker-trigger']")!.get('min-width')),
        );
    });

    // Fails if: the footer's buttons grow and the columns do not make room for them, so Done sits
    // below the fold of a panel that scrolls.
    it("leaves the time picker's footer in view under columns no taller than before", () => {
        const columns = declared.get(":has(+ [data-slot='time-picker-footer']) [role='listbox']")!;
        const height = columns.get('max-height')!;
        expect(height).toContain('var(--reka-popover-content-available-height, 100vh) -');
        const [least, most, rest] = height.match(/[\d.]+rem/g)!;
        // The columns' own `max-h-44`, and one whole row at the least.
        expect(px(most)).toBe(176);
        expect(px(least)).toBe(MIN);
        // The panel's padding and edges, a heading and its margin, and the footer: its margin,
        // its rule, its padding and a button.
        const button = px(
            declared.get("[data-slot='time-picker-footer-button']")!.get('min-height'),
        );
        const around = 2 * 8 + 2 * 1 + (16 + 4) + (8 + 1 + 8 + button);
        expect(px(rest)).toBeGreaterThanOrEqual(around);
        expect(px(rest)).toBeLessThan(around + 8);
    });

    it('draws the PinField box at 64 x 48 and the type at 18px', () => {
        const box = declared.get("[data-slot='input'][data-pin-box]")!;
        expect(px(box.get('min-width'))).toBe(64);
        // The second row's box is the first row's, declaration for declaration.
        expect(
            declared.get("[data-slot='pin-field-repeat'] > [role='group'] > [data-slot='input']"),
        ).toEqual(declared.get("[data-slot='form-field'] > [role='group'] > [data-slot='input']"));
        expect(px(declared.get("[data-slot='input']")!.get('min-height'))).toBe(48);
        for (const selector of [
            "[data-slot='button']",
            "[data-slot='input']",
            "[data-slot='select-item']",
            "[data-slot='calendar-day']",
            "[data-slot='calendar-select']",
            "[data-slot='calendar-footer-button']",
            "[data-slot='until-date-picker-toggle']",
            "[data-slot='until-date-picker-label']",
            "[data-slot='time-picker-option']",
            "[data-slot='time-picker-footer-button']",
            "[data-slot='multi-select-box']",
            "[data-slot='multi-select-option']",
            "[data-slot='tag-input-box']",
            "[data-slot='tag-input-suggestion']",
            "[data-slot='recipient-field-box']",
            "[data-slot='recipient-field-suggestion']",
            "[data-slot='location-field-box']",
            "[data-slot='search-field']",
            "[data-slot='filter-bar-fold']",
            "[data-slot='nav-item']",
            "[data-slot='nav-group-trigger']",
            "[data-slot='notification-chip']",
            NOTIFICATION_READ_ALL,
            "[data-slot='notification-retry']",
        ]) {
            expect(px(declared.get(selector)!.get('font-size')), selector).toBe(18);
        }
    });

    it('draws the search trigger 48px high, a 48px square when compact, with a 20px glyph', () => {
        const trigger = declared.get("[data-slot='result-window-trigger']")!;
        expect(px(trigger.get('--brix-result-window-square'))).toBe(MIN);
        expect(px(trigger.get('font-size'))).toBe(18);
        expect(px(trigger.get('border-radius'))).toBe(12);
        // The full form keeps its own least width and padding: a width here would take them away.
        for (const name of ['min-width', 'padding', 'padding-inline'])
            expect(trigger.has(name), name).toBe(false);
        const glyph = declared.get("[data-slot='result-window-trigger'] > svg")!;
        expect([px(glyph.get('width')), px(glyph.get('height'))]).toEqual([20, 20]);
        for (const caps of [
            "[data-slot='result-window-trigger'] > [data-slot='keycap']",
            "[data-slot='result-window-trigger-keys']",
        ])
            expect(declared.get(caps)!.get('display'), caps).toBe('none');
    });

    it("draws the task list at the page's sizes", () => {
        const size = (selector: string, property: string) =>
            px(declared.get(selector)!.get(property));
        expect(size("[data-slot='task-list']", 'font-size')).toBe(18);
        expect(size("[data-slot='task-list-name']", 'font-size')).toBe(18);
        expect(size("[data-slot='task-list-item']", 'padding-block')).toBe(12);
        for (const read of [
            "[data-slot='task-list-readout']",
            "[data-slot='task-list'] [data-slot='progress-bar-detail']",
            "[data-slot='task-list-error']",
        ]) {
            expect(size(read, 'font-size'), read).toBe(14);
        }
        expect(size("[data-slot='task-list-action']", 'border-radius')).toBe(12);
        expect(size("[data-slot='task-list-action'] > svg", 'width')).toBe(18);
        expect(size("[data-slot='task-list-action'] > svg", 'height')).toBe(18);
        expect(size("[data-slot='task-list-head-action']", 'font-size')).toBe(16);
        expect(size("[data-slot='task-list-group-more']", 'font-size')).toBe(16);
        expect(declared.get("[data-slot='task-list-group-more']")!.get('display')).toBe('flex');
        expect(size("[data-slot='task-tray-trigger']", 'font-size')).toBe(18);
        expect(size("[data-slot='task-tray-trigger']", 'border-radius')).toBe(12);
    });

    it("draws the notification list's glyphs at the page's sizes and wraps its head", () => {
        const square = (selector: string) => {
            const box = declared.get(selector)!;
            return [px(box.get('width')), px(box.get('height'))];
        };
        expect(square("[data-slot='notification-list-trigger'] > svg")).toEqual([24, 24]);
        expect(square("[data-slot='notification-row'] > button:not(:first-child) > svg")).toEqual([
            20, 20,
        ]);
        expect(square("[data-slot='notification-chevron'] > svg")).toEqual([20, 20]);
        expect(declared.get(NOTIFICATION_HEAD)!.get('flex-wrap')).toBe('wrap');
        // The marker keeps its 8px and moves with the 48px bell's bottom start corner: 6px in.
        const marker = declared.get("[data-slot='notification-list-marker']")!;
        expect([...marker.keys()]).toEqual(['left', 'bottom']);
        expect([px(marker.get('left')), px(marker.get('bottom'))]).toEqual([6, 6]);
        // A row action is as high as its row, and its own floor is the row's.
        const action = declared.get("[data-slot='notification-row'] > button:not(:first-child)")!;
        expect(action.get('padding')).toBe('0');
        expect(
            px(declared.get("[data-slot='notification-list-after'] > h3")!.get('font-size')),
        ).toBe(15);
    });

    /**
     * A copy field whose value wraps keeps a one-line value where the field without `wrap` draws
     * it: the same box height, the same button position and the same text position. Its box sets
     * its items at the top and pads its block (3px, or 4px in the edgeless shown-once frame), and
     * its value pads its block to centre its first line on a 28px button: at the touch size the
     * buttons are 48px, so both paddings are restated here. The edges are the copy family's class
     * strings: a 1px `border`, and `border-0` in the shown-once frame, which is the box right
     * after the warning strip.
     */
    it("keeps a wrapping copy field's one-line value where the one-line field draws it", () => {
        const length = (value: string | undefined) => (value === '0' ? 0 : px(value));
        const box = declared.get("[data-slot='copy-field-box']")!;
        const button = px(declared.get("[data-slot='copy-button']")!.get('min-height'));
        const reveal = px(declared.get("[data-slot='copy-field-reveal']")!.get('min-height'));
        expect(reveal).toBe(button);
        const floor = px(box.get('min-height'));
        const valuePad = declared.get("[data-slot='copy-field-value'][data-wrap]")!;
        // The value centres its first line on the 48px button, whatever its line height.
        expect(valuePad.get('padding-block')).toBe('calc((3rem - 1lh) / 2)');
        expect(px('3rem')).toBe(button);
        const frames = [
            {
                edge: 1,
                pad: length(
                    declared.get("[data-slot='copy-field-box'][data-wrap]")!.get('padding-block'),
                ),
            },
            {
                edge: 0,
                pad: length(
                    declared
                        .get(
                            "[data-slot='copy-field-warning'] + [data-slot='copy-field-box'][data-wrap]",
                        )!
                        .get('padding-block'),
                ),
            },
        ];
        for (const { edge, pad } of frames) {
            for (const lineHeight of [16, 18.75, 20]) {
                // Without wrap: items centred in the box, which the floor holds at 50px.
                const oneHeight = Math.max(floor, 2 * edge + button);
                const oneButtonTop = edge + (oneHeight - 2 * edge - button) / 2;
                const oneLineCentre = oneHeight / 2;
                // With wrap: items at the top of the padded box; the value is a button high.
                const valueHeight = 2 * ((button - lineHeight) / 2) + lineHeight;
                const wrapHeight = Math.max(
                    floor,
                    2 * edge + 2 * pad + Math.max(button, valueHeight),
                );
                const wrapButtonTop = edge + pad;
                const wrapLineCentre = edge + pad + (button - lineHeight) / 2 + lineHeight / 2;
                expect([wrapHeight, wrapButtonTop, wrapLineCentre], `edge ${edge}`).toEqual([
                    oneHeight,
                    oneButtonTop,
                    oneLineCentre,
                ]);
            }
        }
        expect(floor).toBe(50);
    });

    /**
     * A description list's wrapped value keeps a one-line value on its copy button where the
     * unwrapped value sits. The details element centres its items without `wrap` and sets them at
     * its top with it. The copy button is pulled 4px into the line on each side by its class
     * string, so at the touch size it takes 40px of its row and its centre is 20px down from the
     * row's top whichever way the row aligns it; the wrapped value pads its block to put its
     * first line's centre there too.
     */
    it("keeps a wrapped description value's first line on its copy button", () => {
        const button = px(declared.get("[data-slot='copy-button']")!.get('min-height'));
        const pulled = 4;
        const taken = button - 2 * pulled;
        const pad = declared.get(
            "[data-slot='description-value'][data-wrap]:has(+ [data-slot='copy-button'])",
        )!;
        expect(pad.get('padding-block')).toBe('calc((2.5rem - 1lh) / 2)');
        expect(px('2.5rem')).toBe(taken);
        for (const lineHeight of [16, 20.25, 24]) {
            // Without wrap: the value and the button centred in a row of the taller of the two.
            const oneHeight = Math.max(lineHeight, taken);
            const oneGap = oneHeight / 2 - oneHeight / 2;
            // With wrap: both at the row's top; the value padded to the button's taken height.
            const padding = (taken - lineHeight) / 2;
            const wrapHeight = Math.max(lineHeight + 2 * padding, taken);
            const wrapButtonCentre = -pulled + button / 2;
            const wrapLineCentre = padding + lineHeight / 2;
            expect([wrapHeight, wrapButtonCentre - wrapLineCentre], `line ${lineHeight}`).toEqual([
                oneHeight,
                oneGap,
            ]);
        }
        expect(button).toBe(48);
    });
});
