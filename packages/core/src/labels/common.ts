// Type-only on purpose: a family module imports this one, and its module graph must not reach the
// module that holds the whole table of defaults.
import type { UiLabels } from '../labels';

// The words several families read, one constant each, named like the key and typed as it, with the
// English default written once. A family names each word it reads in its own constant
// (`{ dismiss, … }`), so it never carries a word it does not read. Not exported from the barrel.

/** The `dismiss` label's English default. */
export const dismiss: UiLabels['dismiss'] = 'Dismiss notice';

/** The `cancel` label's English default. */
export const cancel: UiLabels['cancel'] = 'Cancel';

/** The `search` label's English default. */
export const search: UiLabels['search'] = 'Search…';

/** The `clearSelection` label's English default. */
export const clearSelection: UiLabels['clearSelection'] = 'Clear selection';

/** The `loadingResults` label's English default. */
export const loadingResults: UiLabels['loadingResults'] = 'Loading…';

/** The `noMatches` label's English default. */
export const noMatches: UiLabels['noMatches'] = 'No matches';

/** The `resultWindowCount` label's English default. */
export const resultWindowCount: UiLabels['resultWindowCount'] = 'Results: {count}';

/** The `createOption` label's English default. */
export const createOption: UiLabels['createOption'] = 'Create “{term}”';

/** The `selectPlaceholder` label's English default. */
export const selectPlaceholder: UiLabels['selectPlaceholder'] = 'Select…';

/** The `multiSelectListName` label's English default. */
export const multiSelectListName: UiLabels['multiSelectListName'] = '{label}: {count}';

/** The `tagInputPasteDropped` label's English default. */
export const tagInputPasteDropped: UiLabels['tagInputPasteDropped'] =
    '{count} more not read: one paste adds at most {max}.';

/** The `reset` label's English default. */
export const reset: UiLabels['reset'] = 'Reset';

/** The `searchIn` label's English default. */
export const searchIn: UiLabels['searchIn'] = 'Search {label}';

/** The `variants` label's English default. */
export const variants: UiLabels['variants'] = 'variants';

/** The `tableLoading` label's English default. */
export const tableLoading: UiLabels['tableLoading'] = 'Loading data…';

/** The `descriptionEmpty` label's English default. */
export const descriptionEmpty: UiLabels['descriptionEmpty'] = 'Not set';

/** The `tableActions` label's English default. */
export const tableActions: UiLabels['tableActions'] = 'Actions';

/** The `sortableListHandle` label's English default. */
export const sortableListHandle: UiLabels['sortableListHandle'] =
    'Reorder {label}, position {position} of {count}';

/** The `sortableListInstructions` label's English default. */
export const sortableListInstructions: UiLabels['sortableListInstructions'] =
    'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.';

/** The `sortableListFixed` label's English default. */
export const sortableListFixed: UiLabels['sortableListFixed'] = '{label}, fixed in place';

/** The `sortableListPickedUp` label's English default. */
export const sortableListPickedUp: UiLabels['sortableListPickedUp'] =
    '{label} picked up, position {position} of {count}.';

/** The `sortableListMoved` label's English default. */
export const sortableListMoved: UiLabels['sortableListMoved'] = 'Position {position} of {count}.';

/** The `sortableListDropped` label's English default. */
export const sortableListDropped: UiLabels['sortableListDropped'] =
    '{label} dropped at position {position} of {count}.';

/** The `sortableListCancelled` label's English default. */
export const sortableListCancelled: UiLabels['sortableListCancelled'] =
    'Cancelled. {label} is back at position {position} of {count}.';

/** The `sortableListRemoved` label's English default. */
export const sortableListRemoved: UiLabels['sortableListRemoved'] = '{label} was removed.';

/** The `sortableListHintMove` label's English default. */
export const sortableListHintMove: UiLabels['sortableListHintMove'] = 'move';

/** The `sortableListHintDrop` label's English default. */
export const sortableListHintDrop: UiLabels['sortableListHintDrop'] = 'drop';

/** The `sortableListHintCancel` label's English default. */
export const sortableListHintCancel: UiLabels['sortableListHintCancel'] = 'cancel';

/** The `sortableListKeySpace` label's English default. */
export const sortableListKeySpace: UiLabels['sortableListKeySpace'] = 'Space';

/** The `tableSelectedCount` label's English default. */
export const tableSelectedCount: UiLabels['tableSelectedCount'] = 'Selected: {count} of {total}';

/** The `tableClearSelection` label's English default. */
export const tableClearSelection: UiLabels['tableClearSelection'] = 'Clear selection';

/** The `moreActions` label's English default. */
export const moreActions: UiLabels['moreActions'] = 'More actions';

/** The `uploadPreviewPending` label's English default. */
export const uploadPreviewPending: UiLabels['uploadPreviewPending'] = 'Creating preview…';

/** The `uploadTooLarge` label's English default. */
export const uploadTooLarge: UiLabels['uploadTooLarge'] =
    '“{name}” is too large ({size}) – the maximum is {max}.';

/**
 * The `moveTo` label's English default: the word for the caller's own row or selection action
 * that moves items, the keyboard way to what a drag does. No family draws it.
 */
export const moveTo: UiLabels['moveTo'] = 'Move to…';

/** The `close` label's English default. */
export const close: UiLabels['close'] = 'Close';

/** The `copied` label's English default. */
export const copied: UiLabels['copied'] = 'Copied';

/** The `copyFailed` label's English default. */
export const copyFailed: UiLabels['copyFailed'] = 'Copying did not work.';

/** The `changeTo` label's English default. */
export const changeTo: UiLabels['changeTo'] = 'to';

/** The `calendarViewToday` label's English default. */
export const calendarViewToday: UiLabels['calendarViewToday'] = 'today';

/** The `calendarViewTodayLabel` label's English default. */
export const calendarViewTodayLabel: UiLabels['calendarViewTodayLabel'] = 'Today';

/** The `calendarViewPreviousDay` label's English default. */
export const calendarViewPreviousDay: UiLabels['calendarViewPreviousDay'] = 'Previous day';

/** The `calendarViewNextDay` label's English default. */
export const calendarViewNextDay: UiLabels['calendarViewNextDay'] = 'Next day';

/** The `calendarViewPreviousMonth` label's English default. */
export const calendarViewPreviousMonth: UiLabels['calendarViewPreviousMonth'] = 'Previous month';

/** The `calendarViewNextMonth` label's English default. */
export const calendarViewNextMonth: UiLabels['calendarViewNextMonth'] = 'Next month';

/** The `calendarViewPreviousWeek` label's English default. */
export const calendarViewPreviousWeek: UiLabels['calendarViewPreviousWeek'] = 'Previous week';

/** The `calendarViewNextWeek` label's English default. */
export const calendarViewNextWeek: UiLabels['calendarViewNextWeek'] = 'Next week';

/** The `calendarViewWeekNumber` label's English default. */
export const calendarViewWeekNumber: UiLabels['calendarViewWeekNumber'] = 'Week {n}';

/** The `calendarViewWeek` label's English default. */
export const calendarViewWeek: UiLabels['calendarViewWeek'] = 'Week';

/** The `calendarViewEvents` label's English default. */
export const calendarViewEvents: UiLabels['calendarViewEvents'] = 'events: {count}';

/** The `calendarViewEvent` label's English default. */
export const calendarViewEvent: UiLabels['calendarViewEvent'] = '1 event';

/** The `mergeFieldName` label's English default. */
export const mergeFieldName: UiLabels['mergeFieldName'] = '{label}, field';

/** The `mergeFieldUnknown` label's English default. */
export const mergeFieldUnknown: UiLabels['mergeFieldUnknown'] = '{token}, unknown field';

/** The `presenceAvailable` label's English default. */
export const presenceAvailable: UiLabels['presenceAvailable'] = 'Available';

/** The `presenceBusy` label's English default. */
export const presenceBusy: UiLabels['presenceBusy'] = 'Busy';

/** The `presenceMeeting` label's English default. */
export const presenceMeeting: UiLabels['presenceMeeting'] = 'In a meeting';

/** The `presenceAway` label's English default. */
export const presenceAway: UiLabels['presenceAway'] = 'Away';

/** The `presenceDoNotDisturb` label's English default. */
export const presenceDoNotDisturb: UiLabels['presenceDoNotDisturb'] = 'Do not disturb';

/** The `presenceUnknown` label's English default. */
export const presenceUnknown: UiLabels['presenceUnknown'] = 'Unknown';

/** The `presenceHidden` label's English default. */
export const presenceHidden: UiLabels['presenceHidden'] = 'Status hidden';

/**
 * The `locationMapZoomIn` label's English default, read by the location map, the point map, the tree
 * diagram and the network graph.
 */
export const locationMapZoomIn: UiLabels['locationMapZoomIn'] = 'Zoom in';

/**
 * The `locationMapZoomOut` label's English default, read by the location map, the point map, the tree
 * diagram and the network graph.
 */
export const locationMapZoomOut: UiLabels['locationMapZoomOut'] = 'Zoom out';

/** The `locationMapLoading` label's English default, read by the location map and the point map. */
export const locationMapLoading: UiLabels['locationMapLoading'] = 'Loading the map…';

// The tree carry's words, read by the tree navigation and the sortable tree (stage 20).

/** The `treeNavMove` label's English default. */
export const treeNavMove: UiLabels['treeNavMove'] = 'Move';

/** The `treeNavPickedUpIn` label's English default. */
export const treeNavPickedUpIn: UiLabels['treeNavPickedUpIn'] =
    '{label} picked up, in {folder}, {position} of {count}.';

/** The `treeNavPickedUpTop` label's English default. */
export const treeNavPickedUpTop: UiLabels['treeNavPickedUpTop'] =
    '{label} picked up, at the top, {position} of {count}.';

/** The `treeNavMovedIn` label's English default. */
export const treeNavMovedIn: UiLabels['treeNavMovedIn'] = 'In {folder}, {position} of {count}.';

/** The `treeNavMovedTop` label's English default. */
export const treeNavMovedTop: UiLabels['treeNavMovedTop'] = 'At the top, {position} of {count}.';

/** The `treeNavDroppedIn` label's English default. */
export const treeNavDroppedIn: UiLabels['treeNavDroppedIn'] =
    '{label} dropped in {folder}, {position} of {count}.';

/** The `treeNavDroppedTop` label's English default. */
export const treeNavDroppedTop: UiLabels['treeNavDroppedTop'] =
    '{label} dropped at the top, {position} of {count}.';

/** The `treeNavCancelledIn` label's English default. */
export const treeNavCancelledIn: UiLabels['treeNavCancelledIn'] =
    'Cancelled. {label} is back in {folder}, {position} of {count}.';

/** The `treeNavCancelledTop` label's English default. */
export const treeNavCancelledTop: UiLabels['treeNavCancelledTop'] =
    'Cancelled. {label} is back at the top, {position} of {count}.';

/** The `treeNavRefused` label's English default. */
export const treeNavRefused: UiLabels['treeNavRefused'] = '{label} was not moved: {reason}';

/** The `treeNavHintPlace` label's English default. */
export const treeNavHintPlace: UiLabels['treeNavHintPlace'] = 'place';

/** The `treeNavHintOut` label's English default. */
export const treeNavHintOut: UiLabels['treeNavHintOut'] = 'out';

/** The `treeNavHintCancel` label's English default. */
export const treeNavHintCancel: UiLabels['treeNavHintCancel'] = 'put back';

/** The `statTileRetry` label's English default. */
export const statTileRetry: UiLabels['statTileRetry'] = 'Try again';

/** The `chartOther` label's English default. */
export const chartOther: UiLabels['chartOther'] = 'Other';

/** The `chartShowChart` label's English default. */
export const chartShowChart: UiLabels['chartShowChart'] = 'Chart';

/** The `chartShowTable` label's English default. */
export const chartShowTable: UiLabels['chartShowTable'] = 'Table';

/** The `chartViewLabel` label's English default. */
export const chartViewLabel: UiLabels['chartViewLabel'] = 'Show as';

/** The `chartEmptyTitle` label's English default. */
export const chartEmptyTitle: UiLabels['chartEmptyTitle'] = 'No data';

/** The `chartLoading` label's English default. */
export const chartLoading: UiLabels['chartLoading'] = 'Loading the chart';

/** The `chartMarkPosition` label's English default. */
export const chartMarkPosition: UiLabels['chartMarkPosition'] = '{index} of {count}';

/** The `chartTableCaption` label's English default. */
export const chartTableCaption: UiLabels['chartTableCaption'] = '{label}: the data';
/**
 * The `treeDiagramFit` label's English default, read by the tree diagram, the workflow builder and the network
 * graph.
 */
export const treeDiagramFit: UiLabels['treeDiagramFit'] = 'Fit to the box';

/**
 * The `treeDiagramZoom` label's English default, read by the tree diagram, the workflow builder and the network
 * graph.
 */
export const treeDiagramZoom: UiLabels['treeDiagramZoom'] = 'Zoom {percent}%';

/** The `sortableTreeHintInto` label's English default, read by the sortable tree and the workflow builder. */
export const sortableTreeHintInto: UiLabels['sortableTreeHintInto'] = 'into the row above';

/** The `ruleBuilderEmptyRule` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderEmptyRule: UiLabels['ruleBuilderEmptyRule'] = 'Field: Not set';

/** The `ruleBuilderAnd` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderAnd: UiLabels['ruleBuilderAnd'] = 'and';

/** The `ruleBuilderOr` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderOr: UiLabels['ruleBuilderOr'] = 'or';

/** The `ruleBuilderYes` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderYes: UiLabels['ruleBuilderYes'] = 'Yes';

/** The `ruleBuilderNo` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderNo: UiLabels['ruleBuilderNo'] = 'No';

/** The `ruleBuilderField` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderField: UiLabels['ruleBuilderField'] = 'Field';

/** The `ruleBuilderIs` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIs: UiLabels['ruleBuilderIs'] = 'is';

/** The `ruleBuilderIsNot` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsNot: UiLabels['ruleBuilderIsNot'] = 'is not';

/** The `ruleBuilderContains` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderContains: UiLabels['ruleBuilderContains'] = 'contains';

/** The `ruleBuilderIsMoreThan` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsMoreThan: UiLabels['ruleBuilderIsMoreThan'] = 'is more than';

/** The `ruleBuilderIsLessThan` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsLessThan: UiLabels['ruleBuilderIsLessThan'] = 'is less than';

/** The `ruleBuilderIsBefore` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsBefore: UiLabels['ruleBuilderIsBefore'] = 'is before';

/** The `ruleBuilderIsAfter` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsAfter: UiLabels['ruleBuilderIsAfter'] = 'is after';

/** The `ruleBuilderHasAnyOf` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderHasAnyOf: UiLabels['ruleBuilderHasAnyOf'] = 'has any of';

/** The `ruleBuilderIsEmpty` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsEmpty: UiLabels['ruleBuilderIsEmpty'] = 'is empty';

/** The `ruleBuilderIsNotEmpty` label's English default, read by the rule builder and the workflow builder. */
export const ruleBuilderIsNotEmpty: UiLabels['ruleBuilderIsNotEmpty'] = 'is not empty';

/** The `tableSelectRow` label's English default, read by the data table and the tile grid. */
export const tableSelectRow: UiLabels['tableSelectRow'] = 'Select row';

/** The `tableSelectRowNamed` label's English default, read by the data table and the tile grid. */
export const tableSelectRowNamed: UiLabels['tableSelectRowNamed'] = 'Select {row}';

/** The `tableRowActionsNamed` label's English default, read by the data table and the tile grid. */
export const tableRowActionsNamed: UiLabels['tableRowActionsNamed'] = 'Actions for {row}';

/** The `dataTableDragCount` label's English default, read by the data table and the tile grid. */
export const dataTableDragCount: UiLabels['dataTableDragCount'] = 'Items: {count}';
