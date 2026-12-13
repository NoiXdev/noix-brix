/**
 * Every string the shared building blocks render, so an application can supply its own
 * wording. The defaults are English; `catalogues/en.json` mirrors them and
 * `catalogues/de.json` carries a German set with the same keys.
 */
export interface UiLabels {
    tableLoading: string;
    /** What a table says when it has no rows to show. */
    tableEmpty: string;
    /** A row's caret while the row's panel is closed; also the name of the caret column's heading, which holds nothing else. */
    tableExpandRow: string;
    /** A row's caret while the row's panel is open. */
    tableCollapseRow: string;
    /** A tree row's caret while its children are hidden, when the table can name the row; `{row}` is filled in. */
    tableExpandRowNamed: string;
    /** A tree row's caret while its children are drawn, when the table can name the row; `{row}` is filled in. */
    tableCollapseRowNamed: string;
    /** A group header's caret while the group is folded. */
    tableExpandGroup: string;
    /** A group header's caret while the group is open. */
    tableCollapseGroup: string;
    /** The name of the trailing actions column's heading, which holds only controls and no text. */
    tableActions: string;
    /** The accessible name of a row's own selection box, which has no visible text beside it. */
    tableSelectRow: string;
    /** A row's own selection box when the table can name the row; `{row}` is filled in. */
    tableSelectRowNamed: string;
    /** The kebab of a row's menu when the table can name the row; `{row}` is filled in. */
    tableRowActionsNamed: string;
    /** The accessible name of the header's selection box, which picks or clears the rows of the page drawn. */
    tableSelectAllRows: string;
    /** The column menu's trigger text, and the name of its panel. */
    tableColumns: string;
    /** The column menu's button that shows every column. */
    tableColumnsShowAll: string;
    /** Why the last visible column in the column menu cannot be unchecked. */
    tableColumnsKeepOne: string;
    /** The tooltip and accessible description of a column the table hides until it is asked for. */
    tableColumnHiddenByDefault: string;
    /** The short tag beside a column that is hidden by default. */
    tableColumnOff: string;
    /** The column menu's button that puts the visible columns back in definition order. */
    tableColumnsResetOrder: string;
    /** The heading of a column header's sort menu. */
    tableSortBy: string;
    /** The sort menu's entry that removes the sort. */
    tableSortClear: string;
    /** Follows a sort choice's name in the sort menu: the ascending entry. */
    tableSortAscending: string;
    /** Follows a sort choice's name in the sort menu: the descending entry. */
    tableSortDescending: string;
    /** The build stamp's tooltip for a known build; `{version}` is the version. */
    buildStampTitle: string;
    /** The build stamp's tooltip when there is no build behind it. */
    buildStampDev: string;
    /** The notification bell's accessible name when nothing is unread. */
    notificationsName: string;
    /** The notification bell's accessible name with unread items; `{count}` is the unread count. One key, so a language reorders the sentence. */
    notificationsNameUnread: string;
    /** The notification panel's button that marks every notification read. */
    notificationsReadAll: string;
    /** A notification row's button that marks that one row read. */
    notificationsReadOne: string;
    /** A read notification row's button that marks that one row unread again. */
    notificationsUnreadOne: string;
    /** A notification row's button that dismisses that one row. */
    notificationsDismissOne: string;
    /** What the notification panel's status line says when its notifications failed to load. */
    notificationsError: string;
    /** The notification panel's button, after the error line, that asks to load again. */
    notificationsRetry: string;
    /** What the notification panel says when it has no rows. */
    notificationsEmpty: string;
    /** What the notification panel says while it loads. */
    notificationsLoading: string;
    /** Announced when loading ends and there are rows; `{count}` is the number of rows. */
    notificationsCount: string;
    /** The notification panel's foot line when more are unread than it lists: `{shown}` and `{total}`. */
    notificationsShowing: string;
    /** The same foot line when it lists one unread row: `{total}`. */
    notificationsShowingOne: string;
    /** The result window's visually hidden dialog title. */
    resultWindowName: string;
    /** The result window's search field accessible name. */
    resultWindowField: string;
    /** The placeholder in the result window's field. */
    resultWindowPlaceholder: string;
    /** What the result window says when nothing matches. */
    resultWindowEmpty: string;
    /** What the result window says when the answer could not be loaded. */
    resultWindowFailed: string;
    /** Announced when an answer arrives; `{count}` is the number of rows. */
    resultWindowCount: string;
    /** Announced after the count when the set of headings changed; `{scope}` is the headings, comma separated. */
    resultWindowScope: string;
    /** The keyboard hint beside the arrow keys. */
    resultWindowHintMove: string;
    /** The keyboard hint beside the Enter key. */
    resultWindowHintOpen: string;
    /** The keyboard hint beside the Escape key. */
    resultWindowHintClose: string;
    /** Shown and announced under the result window's minimum query; `{count}` is the minimum. */
    resultWindowMinQuery: string;
    /** The result window's loading row while an answer is pending. Not announced. */
    resultWindowSearching: string;
    /** The button after the result window's failure line that asks for the answer again. */
    resultWindowRetry: string;
    /** The accessible name of a comment's unread dot, which carries no text of its own. */
    commentsUnread: string;
    /** What a comment thread says while it loads. */
    commentsLoading: string;
    /** What a comment thread says when it holds nothing at all. */
    commentsEmpty: string;
    /** What a comment thread says when its level filter matches nothing — not the same as empty. */
    commentsEmptyFiltered: string;
    /** The level filter's first option, which takes the filter off. */
    commentsAllLevels: string;
    /** Names the level filter for a screen reader; it has no visible label of its own. */
    commentsFilterName: string;
    /** Names the composer's level switch for a screen reader, for the same reason. */
    commentsLevelName: string;
    /**
     * The warning a level marked `external` raises; `{label}` is that level's own label. One
     * key rather than two halves, so a language reorders the sentence and the consumer's
     * wording lands inside it.
     */
    commentsExternalWarning: string;
    /** Why a level wider than the comment being answered is disabled in the composer. */
    commentsNoEscalation: string;
    /** The composer's send button. */
    commentsSend: string;
    /** The composer's send button while its re-entry latch is shut. */
    commentsSending: string;
    /** The accessible name of the composer's writing area. */
    commentsBody: string;
    /** The empty state's title for `variant="empty"`: nothing has been added yet. */
    emptyStateEmptyTitle: string;
    /** The empty state's description for `variant="empty"`. */
    emptyStateEmptyText: string;
    /** The empty state's title for `variant="no-results"`: the filters match nothing. */
    emptyStateNoResultsTitle: string;
    /** The empty state's description for `variant="no-results"`. */
    emptyStateNoResultsText: string;
    /** The built-in button of `variant="no-results"`, drawn when the caller listens for reset. */
    emptyStateResetFilters: string;
    /** The empty state's title for `variant="error"`: loading failed. */
    emptyStateErrorTitle: string;
    /** The empty state's description for `variant="error"`, where the caller gives no message. */
    emptyStateErrorText: string;
    /** The built-in button of `variant="error"`, drawn when the caller listens for retry. */
    emptyStateRetry: string;
    /** The empty state's title for `variant="no-access"`: the reader may not see this. */
    emptyStateNoAccessTitle: string;
    /** The empty state's description for `variant="no-access"`. */
    emptyStateNoAccessText: string;
    /** The empty state's title for `variant="not-found"`: what was asked for does not exist. */
    emptyStateNotFoundTitle: string;
    /** The empty state's description for `variant="not-found"`. */
    emptyStateNotFoundText: string;
    /** What a skeleton group's hidden status line says when the caller gives no `label`. */
    skeletonLoading: string;
    /** The accessible name of a breadcrumb trail's navigation landmark. */
    breadcrumbsLabel: string;
    /** The accessible name of a breadcrumb trail's "…" button; `{count}` is the number of levels it folds. */
    breadcrumbsMore: string;
    /** The accessible name of the top bar's menu button that opens the navigation drawer. */
    navMenu: string;
    /** Ends the menu button's name while rows in the menu carry counts; `{count}` is their sum. */
    navMenuWaiting: string;
    /** The accessible name of the close button in a navigation drawer's header. */
    navCloseMenu: string;
    /** The hidden suffix of a menu link row that opens in a new tab. */
    menuLinkNewTab: string;
    /** The hidden prefix of a done step's label in a stepper. Keep the trailing space. */
    stepperDone: string;
    /** The hidden prefix of the current step's label in a stepper. Keep the trailing space. */
    stepperCurrent: string;
    /** The hidden prefix of an upcoming step's label in a stepper. Keep the trailing space. */
    stepperUpcoming: string;
    /** The hidden prefix of an error step's label in a stepper. Keep the trailing space. */
    stepperError: string;
    /** The visible word printed before an error step's message in a stepper. */
    stepperErrorWord: string;
    /** The compact stepper's count; `{current}` and `{total}` are the position and the number of steps. */
    stepperCount: string;
    /** The accessible name of a stepper's list, or of its compact group. */
    stepperLabel: string;
    /** A sparkline's computed summary; `{min}` and `{max}` are the smallest and largest value. */
    sparklineRangeText: string;
    /** A sparkline's computed summary when every value is the same; `{value}` is that value. */
    sparklineFlatText: string;
    /** A sparkline's computed summary when it has fewer than two values to draw. */
    sparklineEmpty: string;
    /** A line chart's computed summary; `{start}` and `{end}` are the window's ends, `{count}` its series. */
    lineChartSummary: string;
    /** The accessible name of a line chart's legend, the group of series toggles. */
    lineChartSeries: string;
    /** The title of a line chart's empty state, when it has no data in its window. */
    lineChartEmptyTitle: string;
    /** What a line chart says as keys move its crosshair; `{time}`, then `{values}` (label and value). */
    lineChartReadout: string;
    /** One part of a segmented bar as it is read; `{label}`, `{value}` (with its unit), `{share}`. */
    segmentedBarPart: string;
    /** The calendar view's Today button, and the badge on today's agenda heading. */
    calendarViewTodayLabel: string;
    /** Read in a day cell's name on today, between the date and the count. */
    calendarViewToday: string;
    /** The calendar view's previous button in the month view. */
    calendarViewPreviousMonth: string;
    /** The calendar view's next button in the month view. */
    calendarViewNextMonth: string;
    /** The calendar view's previous button in the week and agenda views. */
    calendarViewPreviousWeek: string;
    /** The calendar view's next button in the week and agenda views. */
    calendarViewNextWeek: string;
    /** An ISO week number beside a week's title, and the week column's heading; `{n}` is the number. */
    calendarViewWeekNumber: string;
    /** The name of the calendar view's view switch. */
    calendarViewViews: string;
    /** The view switch's month option. */
    calendarViewMonth: string;
    /** The view switch's week option. */
    calendarViewWeek: string;
    /** The view switch's agenda option. */
    calendarViewAgenda: string;
    /** The time of an all-day event, in its name, the week's all-day row and the agenda. */
    calendarViewAllDay: string;
    /** The button of a crowded day that opens the rest; `{count}` is how many are not drawn. */
    calendarViewMore: string;
    /** Read in a day cell's name; `{count}` is the number of events, two or more. */
    calendarViewEvents: string;
    /** Read in a day cell's name when it holds one event. */
    calendarViewEvent: string;
    /** The title of an agenda with no events in its range. */
    calendarViewEmptyTitle: string;
    /** The text of an empty agenda; `{start}` and `{end}` are the range's first and last day. */
    calendarViewEmptyText: string;
    /** Read in the name of an event over more than one day; `{start}` and `{end}` are its days. */
    calendarViewSpan: string;
    /** Read at the end of the name of an event's piece on a later day than its first. */
    calendarViewContinued: string;
    /** The name of a crowded day's "+n more"; `{count}` is how many are not drawn, `{day}` the day. */
    calendarViewMoreName: string;
    /** The hidden word beside a stat tile's dash when it has no value. */
    statTileNoValue: string;
    /** What a loading stat tile announces; takes `{label}`, the tile's own label. */
    statTileLoading: string;
    /** The error text of a stat tile given an empty one. */
    statTileError: string;
    /** The retry button of a stat tile in its error state. */
    statTileRetry: string;
    /** The hidden word before a stat tile's trend when it went up. */
    statTileUp: string;
    /** The hidden word before a stat tile's trend when it went down. */
    statTileDown: string;
    /** The hidden word before a stat tile's trend when nothing changed. */
    statTileFlat: string;
    /** The timer chip's name while it runs on a named piece of work. Takes `{label}` and `{time}`. */
    timerChipRunning: string;
    /** The timer chip's name while it runs on nothing named. Takes `{time}`. */
    timerChipRunningUnnamed: string;
    /** The timer chip's name while it is paused on a named piece of work. Takes `{label}`. */
    timerChipPausedName: string;
    /** The timer chip's name while it is paused on nothing named. */
    timerChipPausedUnnamed: string;
    /** The visible word a paused timer chip draws beside its time. */
    timerChipPausedWord: string;
    /** The start button of a timer chip that is not running. */
    timerChipStart: string;
    /** The name of a timer chip's pause button. */
    timerChipPause: string;
    /** The name of a timer chip's resume button. */
    timerChipResume: string;
    /** The name of a timer chip's stop button. */
    timerChipStop: string;
    /** What a timer chip announces when it starts or resumes. */
    timerChipAnnounceRunning: string;
    /** What a timer chip announces when it is paused. */
    timerChipAnnouncePaused: string;
    /** What a timer chip announces when it is stopped. */
    timerChipAnnounceStopped: string;
    /** A removable chip's remove button name; `{label}` is the chip's text. */
    chipRemove: string;
    /** The start of the reason a locked chip gives to assistive technology. */
    chipLocked: string;
    /** The name of a search field's clear button. */
    searchFieldClear: string;
    /** The folded filter bar's disclosure button. */
    filterBarFold: string;
    /** The folded filter bar's button while filters are on; `{count}` is how many. */
    filterBarFoldCount: string;
    /** An active filter's remove button name; `{label}` is the filter's whole text. */
    filterRemove: string;
    /** The button that turns every filter off. */
    filterReset: string;
    /** How many results a filter leaves; `{shown}`, `{total}` and `{noun}` ("jobs"). */
    resultCount: string;
    /** What assistive technology reads for an empty value of a description list. */
    descriptionEmpty: string;
    /** The name of a description list's copy button; `{label}` is the item's label as written. */
    descriptionCopy: string;
    /** The hidden word before the old value of a change: "from Waiting for part to Ready". */
    changeFrom: string;
    /** The hidden word before the new value of a change. */
    changeTo: string;
    /** What a change prints for a side that has no value, where a dash would read as punctuation. */
    changeEmpty: string;
    /** The hidden word before an item a list change took out. */
    changeRemoved: string;
    /** The hidden word before an item a list change put in. */
    changeAdded: string;
    /** The button that lifts the two-line cut of a long changed value. */
    changeShowMore: string;
    /** The same button while the value is whole. */
    changeShowLess: string;
    /** What follows the entries a change list shows; `{count}` is how many it left out. */
    changeRest: string;
    /** The hidden word after a removed line's marker in a diff. */
    diffViewRemoved: string;
    /** The hidden word after an added line's marker in a diff. */
    diffViewAdded: string;
    /** A diff's button that opens a folded run; `{count}` is how many lines it holds. */
    diffViewShowUnchanged: string;
    /** Announced after a folded run opened; `{count}` is how many lines it drew. */
    diffViewLinesShown: string;
    /** Under a diff cut at its visible-line limit; `{shown}` and `{total}` count its lines. */
    diffViewShowing: string;
    /** The button that lifts a diff's visible-line limit. */
    diffViewShowAll: string;
    /** The title of the warning above a diff past its hard cap. */
    diffViewTooLarge: string;
    /** The text of that warning; `{total}` is the changed lines, `{max}` the cap they pass. */
    diffViewTooLargeText: string;
    /** What a diff draws when the two texts are equal or none was given. */
    diffViewNoChanges: string;
    /** The name of a diff's layout switch. */
    diffViewLayout: string;
    /** The layout switch's option that draws one column. */
    diffViewUnified: string;
    /** The layout switch's option that draws old and new side by side. */
    diffViewSplit: string;
    /** The count beside a diff's layout switch. */
    diffViewCounts: string;
    /** The button that draws the next rows of a diff held back past its cap; `{count}` of them. */
    diffViewShowMore: string;
    /** The title of the note above a diff whose search gave up and drew a coarser result. */
    diffViewSimplified: string;
    /** The text of that note, saying what the coarser result is. */
    diffViewSimplifiedText: string;
    /** The hidden word that names the old side of a split diff's row. */
    diffViewOld: string;
    /** The hidden word that names the new side of a split diff's row. */
    diffViewNew: string;
    /** The hidden word on an unchanged line of a split diff, which is read once for both sides. */
    diffViewBoth: string;
    /** The name of a log viewer's search field. */
    logViewerSearch: string;
    /** A log viewer's search count; `{current}` is the current hit and `{total}` all of them. */
    logViewerMatches: string;
    /** A log viewer's search count when nothing was found. */
    logViewerNoMatches: string;
    /** A log viewer's button that moves to the previous hit. */
    logViewerPrevious: string;
    /** A log viewer's button that moves to the next hit. */
    logViewerNext: string;
    /** A log viewer's toggle that keeps the view at the newest line. */
    logViewerFollow: string;
    /** A log viewer's button that copies every line. */
    logViewerCopy: string;
    /** A log viewer's button that saves every line as a file. */
    logViewerDownload: string;
    /** A log viewer's button that scrolls to the newest line and follows again. */
    logViewerJump: string;
    /** Beside Jump to latest; `{count}` is how many lines arrived since following stopped. */
    logViewerNewLines: string;
    /** The name a JSON viewer gives the document's root in its button names. */
    jsonViewerRoot: string;
    /** A JSON viewer's fold button while its node is open; `{path}` is the node's path. */
    jsonViewerCollapse: string;
    /** A JSON viewer's fold button while its node is folded; `{path}` is the node's path. */
    jsonViewerExpand: string;
    /** A folded array's size; `{count}` is how many items it holds. */
    jsonViewerItems: string;
    /** A folded array's size when it holds one item. */
    jsonViewerItem: string;
    /** A folded object's size; `{count}` is how many keys it holds. */
    jsonViewerKeys: string;
    /** A folded object's size when it holds one key. */
    jsonViewerKey: string;
    /** The word a JSON viewer draws in place of a value it never shows. */
    jsonViewerMasked: string;
    /** A JSON viewer's button that copies a value; `{path}` is its path. */
    jsonViewerCopyValue: string;
    /** A JSON viewer's button that copies a path; `{path}` is the path. */
    jsonViewerCopyPath: string;
    /** A JSON viewer's button on the root line that copies the whole document. */
    jsonViewerCopyDocument: string;
    /** Drawn in place of a value met again on its own ancestor chain. */
    jsonViewerCircular: string;
    /** The words beside a JSON node nested past the depth the viewer draws. */
    jsonViewerTooDeep: string;
    /** The JSON viewer toolbar's button that unfolds every node. */
    jsonViewerExpandAll: string;
    /** The JSON viewer toolbar's button that folds every node below the root. */
    jsonViewerCollapseAll: string;
    /** The name of the JSON viewer's switch between its search and its filter. */
    jsonViewerMode: string;
    /** The search side of that switch. */
    jsonViewerModeSearch: string;
    /** The filter side of that switch. */
    jsonViewerModeFilter: string;
    /** The JSON viewer's search field: its name and its placeholder. */
    jsonViewerSearch: string;
    /** The JSON viewer's search count; `{current}` is the current hit, `{total}` how many there are. */
    jsonViewerMatches: string;
    /** The JSON viewer's search count when nothing matches. */
    jsonViewerNoMatches: string;
    /** The JSON viewer's button that goes to the previous hit. */
    jsonViewerPrevious: string;
    /** The JSON viewer's button that goes to the next hit. */
    jsonViewerNext: string;
    /** The JSON viewer's filter field: its name and its placeholder. */
    jsonViewerFilter: string;
    /** How many results a JSON viewer's filter gave; `{count}` is the number. */
    jsonViewerResults: string;
    /** A JSON viewer's filter count when it gave one result. */
    jsonViewerResult: string;
    /** A JSON viewer's filter count when it gave none. */
    jsonViewerNoResults: string;
    /** Under a JSON viewer's filter that stopped at its limit; `{count}` is the limit. */
    jsonViewerTooManyResults: string;
    /** A filter expression with text no expression has there; `{position}` counts characters from 1. */
    jsonViewerFilterUnexpected: string;
    /** A filter expression that stops where more is needed. */
    jsonViewerFilterEnd: string;
    /** A filter expression that uses a part of the language this filter does not read; `{position}` counts from 1. */
    jsonViewerFilterUnsupported: string;
    /** A filter expression with a string that is not closed; `{position}` is where it opens, from 1. */
    jsonViewerFilterString: string;
    /** A filter expression with parentheses nested too deeply; `{position}` counts from 1. */
    jsonViewerFilterDepth: string;
    /** The copy button's name. */
    copy: string;
    /** The name of a code snippet's copy button. */
    copyCode: string;
    /** What a copy button says for two seconds after a copy worked. */
    copied: string;
    /**
     * What a copy button announces and shows when the clipboard refused and nothing was selected
     * for the user. It names no keys: with nothing selected, pressing them copies nothing.
     */
    copyFailed: string;
    /** The hint under a field whose text was selected for a manual copy; `{keys}` is the shortcut. */
    copyPressKeys: string;
    /** The hint under a masked field that could not be copied; `{keys}` is the shortcut. */
    copyRevealFirst: string;
    /** The name of a masked field's reveal toggle. */
    copyReveal: string;
    /** What assistive technology reads for a masked value. */
    copyMasked: string;
    /** The bold first line of a shown-once field's strip. */
    copyOnceTitle: string;
    /** The rest of a shown-once field's strip. */
    copyOnceText: string;
    /** The name of a code snippet that scrolls, which is a tab stop. */
    codeSnippet: string;
    updateTitle: string;
    updateText: string;
    updateReload: string;
    dismiss: string;
    idleTimerPrefix: string;
    idleTimerTitle: string;
    idleTimerMinutes: string;
    idleTimerSeconds: string;
    warningTitle: string;
    warningText: string;
    warningLogout: string;
    warningStay: string;
    endedTitle: string;
    endedIdle: string;
    endedExpired: string;
    endedElsewhere: string;
    endedSignIn: string;
    /** A blocking screen's action that probes again at once. */
    blockingRetry: string;
    /** A blocking screen's countdown line; `{seconds}` is filled in. Never announced. */
    blockingRetryIn: string;
    /** Announced through a blocking screen's status when a retry starts. */
    blockingReconnecting: string;
    /** Announced through a blocking screen's status once, on recovery. */
    blockingConnected: string;
    /** The ended dialog's sign-out button, drawn beside the primary when the dialog holds a sign-in body. */
    endedSignOut: string;
    /** The ended dialog's title once the person signed in again in place. */
    endedAgainTitle: string;
    /** The ended dialog's text once the person signed in again in place. */
    endedAgainText: string;
    /** The warning's line while the session is checked at zero, in place of the countdown. */
    warningChecking: string;
    /** Said in the warning when the check at zero failed or timed out; it is asked again shortly. */
    warningCheckFailed: string;
    toastOpen: string;
    /** What an error toast says when the error it reports carries no message of its own. */
    writeError: string;
    /** `{from}`, `{to}` and `{total}` are filled in. */
    pagerRange: string;
    pagerEmpty: string;
    /** `{size}` is filled in. */
    pagerPerPage: string;
    pagerPerPageName: string;
    pagerShowAll: string;
    pagerShowAllActive: string;
    pagerShowAllTitle: string;
    pagerShowAllText: string;
    pagerShowAllConfirm: string;
    pagerShowAllCancel: string;
    pagerShowAllHint: string;
    /** `{current}` and `{last}` are filled in. */
    pagerPage: string;
    /** The accessible names of the two arrow buttons, which show only a glyph. */
    pagerPrevious: string;
    pagerNext: string;
    /** The name of the row of numbered page buttons. */
    pagerPages: string;
    /** The accessible name of one numbered page button; `{page}` is filled in. */
    pagerPageButton: string;
    datePlaceholder: string;
    dateTimePlaceholder: string;
    dateRangePlaceholder: string;
    dateOpen: string;
    /** The calendar grid's accessible name (reka appends the month on show). */
    dateCalendar: string;
    dateClear: string;
    dateToday: string;
    /** The open-end label of `UntilDatePicker`: the period has no end date and runs to the present. */
    dateOpenEnd: string;
    dateInvalid: string;
    /**
     * The date fields' error for a typed format other than `DD.MM.YYYY`; `{format}` is filled in
     * with the placeholder built from the three part labels below. The default format keeps
     * `dateInvalid`.
     */
    dateInvalidFormat: string;
    /**
     * The day, month and year parts a placeholder is built from for a typed format other than
     * `DD.MM.YYYY` (`MM/DD/YYYY`); the default format keeps `datePlaceholder`.
     */
    datePlaceholderDay: string;
    datePlaceholderMonth: string;
    datePlaceholderYear: string;
    /** The time part a date and time placeholder appends after a space, for such a format. */
    datePlaceholderTime: string;
    datePrevMonth: string;
    dateNextMonth: string;
    dateMonth: string;
    dateYear: string;
    dateTime: string;
    /**
     * The description a date and time field's input takes when it shows its zone; `{city}` is the
     * zone's city and `{offset}` its offset at the value, as `UTC+02:00`.
     */
    dateTimeZone: string;
    /**
     * `{date}` is filled in. The range field shows this text and reads it back when it is typed:
     * the words before and after `{date}`, as well as the built-in `ab` / `from`.
     */
    dateRangeFrom: string;
    /**
     * `{date}` is filled in. Read back the same way as `dateRangeFrom`, as well as the built-in
     * `bis` / `until`.
     */
    dateRangeTo: string;
    dateRangePickEnd: string;
    datePresetToday: string;
    datePresetThisWeek: string;
    datePresetThisMonth: string;
    datePresetLastMonth: string;
    datePresetLast30Days: string;
    datePresetThisYear: string;
    datePresetLastYear: string;
    /** A file over the upload limit; `{name}`, `{size}` and `{max}` are filled in. */
    uploadTooLarge: string;
    /**
     * The helper line under the dropzone headline; `{max}` is filled in with the size limit
     * the component derives from its own `maxBytes`. The accepted types are plain wording:
     * the component's `accept` is an extension or MIME list, and turning it into prose is
     * editorial, not derivable. A consumer whose types differ overrides the label or the
     * component's `hint` prop.
     */
    uploadHint: string;
    /**
     * The image upload's helper line when it has no PDF converter and so offers images only;
     * `{max}` as in `uploadHint`, which stays the line of an upload that does take a PDF.
     */
    uploadHintImages: string;
    uploadRecrop: string;
    uploadRemove: string;
    uploadConverting: string;
    /** What a failed PDF conversion says when the error it reports carries no message of its own. */
    uploadConvertError: string;
    /** What an image upload with no PDF converter says when a PDF is picked or dropped. */
    uploadPdfUnsupported: string;
    /** The dropzone headline. */
    uploadDropzone: string;
    /** Shown in place of the thumbnail while it is still being generated. */
    uploadPreviewPending: string;
    /** The dropzone headline while an upload runs, and what its status region announces. */
    uploadUploading: string;
    /** The dropzone headline while a stored file is shown above it: dropping or picking replaces it. */
    uploadReplace: string;
    /** The stored file's link that opens it in a new tab. */
    uploadOpen: string;
    /** The open link's name; `{name}` is the file's. */
    uploadOpenName: string;
    /** The stored file's download link. */
    uploadDownload: string;
    /** The download link's name; `{name}` is the file's. */
    uploadDownloadName: string;
    /** The stored file's remove button; `{name}` is the file's. */
    uploadRemoveName: string;
    /** Announced once the caller has dropped a removed file; `{name}` is its name. */
    uploadRemoved: string;
    /** Announced when a stored file arrives after an upload. */
    uploadDone: string;
    /** A stored file's name when its own name is empty once the reordering controls are dropped. */
    uploadUnnamed: string;
    /** The dropzone's description when the field is required (it takes no `aria-required`). */
    uploadRequired: string;
    cancel: string;
    close: string;
    confirm: string;
    /** The title of the question a dialog with `confirmDiscard` asks before it closes. */
    dialogDiscardTitle: string;
    /** That question's way back: it keeps the dialog open, and holds the focus as it opens. */
    dialogDiscardKeep: string;
    /** That question's destructive answer: it drops the unsaved input and closes the dialog. */
    dialogDiscardConfirm: string;
    reset: string;
    /** Accessible name of a split button's menu trigger, which has no text of its own. */
    moreActions: string;
    /** Reveals the collapsed tail of a list; the hidden count is appended in brackets. */
    revealMore: string;
    hideMore: string;
    search: string;
    /** Accessible name of a search field; `{label}` is the list it filters. */
    searchIn: string;
    nothingFound: string;
    /** Noun after a group's child count: "3 variants". */
    variants: string;
    cropTitle: string;
    cropZoomIn: string;
    cropZoomOut: string;
    cropRotateLeft: string;
    cropRotateRight: string;
    cropFlip: string;
    cropProcessing: string;
    cropApply: string;
    /** Shown instead of the stage when the source image cannot be loaded. */
    cropLoadError: string;
    cropLoadErrorHint: string;
    cropVariants: string;
    cropAspectRatio: string;
    /** Takes `{ratio}`: the one ratio a variant allows. */
    cropRatioOnly: string;
    /** Stated where a variant allows no ratio at all, so the row never falls silent. */
    cropRatioFree: string;
    cropVariantAuto: string;
    /** Takes `{set}` and `{total}`: how many variants have a chosen crop. */
    cropVariantsStatus: string;
    /** Takes `{names}`: the variants without a chosen crop. */
    cropVariantsPending: string;
    /** Takes `{count}`: the number of crops about to be applied. */
    cropApplyAll: string;
    /** The crop dialog's button that finishes with the whole picture, uncropped (`allowOriginal`). */
    cropUseOriginal: string;
    /** The sentence that describes that button: what the picture keeps and what it does not. */
    cropUseOriginalHint: string;
    /**
     * The appearance picker. The four group titles each come with a one-line explanation
     * (`…Text`), shown in the rows layout; the popover layout shows the titles alone and
     * puts the two density axes under `appearanceDensity` as `appearanceDensityTables`
     * and `appearanceDensityPages`.
     *
     * A theme's own name is deliberately not here: the names are the consumer's data
     * (`themes` on the component), and no catalogue shipped with this package can know
     * them.
     */
    appearanceTitle: string;
    /**
     * Accessible name of the popover trigger; `{theme}` is filled in with the current
     * theme's display name. It is a template rather than a plain name because the
     * trigger's visible text IS that theme name, and an accessible name that left it out
     * would be a name the visible label is not part of (WCAG 2.5.3).
     */
    appearanceOpen: string;
    appearanceTheme: string;
    appearanceThemeText: string;
    appearanceMode: string;
    appearanceModeText: string;
    appearanceModeLight: string;
    appearanceModeDark: string;
    appearanceModeSystem: string;
    /** Heading over both density axes, used where they share one group. */
    appearanceDensity: string;
    appearanceTableDensity: string;
    appearanceTableDensityText: string;
    appearancePageDensity: string;
    appearancePageDensityText: string;
    /** Names the table axis where `appearanceDensity` is the heading. */
    appearanceDensityTables: string;
    /** Names the page axis where `appearanceDensity` is the heading. */
    appearanceDensityPages: string;
    /** The table axis's roomiest step; the page axis has no such step. */
    appearanceDensityComfortable: string;
    appearanceDensityNormal: string;
    appearanceDensityCompact: string;
    appearanceDensityDense: string;
    /** A limited text field at its limit. */
    textLimitReached: string;
    /** A limited text field over its limit; `{excess}` is the number of characters over. */
    textLimitOver: string;
    /**
     * The four strings a searching control draws around its list. They are named for the
     * job and not for a family: both of the controls that search today read all four, and a
     * key called after one of them is the wrong name as soon as a second one needs it.
     *
     * A component may still take a prop that beats the catalogue for one call site, the way
     * `LimitedTextarea` does — the contract is the wording for everything that does not.
     */
    /** Accessible name of a clear button, which carries only a glyph. */
    clearSelection: string;
    /** The row drawn in place of the options while results are being fetched. */
    loadingResults: string;
    /** The row drawn when nothing in the list matches what was typed. */
    noMatches: string;
    /** The quick-create row of a searching control; `{term}` is what the user typed. */
    createOption: string;
    /** Accessible name of the entry field of a morph select, which a form label cannot also name. */
    entryLabel: string;
    entryPlaceholder: string;
    /** The resting text of a morph select's type half, the control in front of the entry. */
    typePlaceholder: string;
    /** The resting text of a select drawn from an options array, while nothing is chosen. */
    selectPlaceholder: string;
    /** The tag beside a kept value no option of a search select holds any longer. */
    selectUnavailable: string;
    /** The time picker's hour column heading, which is also the column's accessible name. */
    timePickerHour: string;
    /** The time picker's minute column heading, which is also the column's accessible name. */
    timePickerMinute: string;
    /**
     * The time picker's trigger name. It is also the panel's name, which reka-ui takes from the
     * trigger, so it has to read as a purpose ("Choose a time") and not as an action ("Open").
     */
    timePickerChoose: string;
    /** The time picker footer's Clear, which empties the field. The words of `dateClear`. */
    timePickerClear: string;
    /** The time picker footer's Done, which closes the panel; a pick has already committed. */
    timePickerDone: string;
    /**
     * The colour picker's trigger name. It is also the panel's name, which reka-ui takes from the
     * trigger, so it reads as a purpose ("Choose a colour") and not as an action ("Open").
     */
    colourPickerChoose: string;
    /** The colour picker's entry for no colour at all, which is a value and not an absence. */
    colourPickerNone: string;
    /** The colour picker's disclosure for typing a hex value, and the name of that field. */
    colourPickerCustom: string;
    /** The colour picker's well that opens the system's own colour picker, in the custom row. */
    colourPickerMix: string;
    /** The time zone select's group for the zone the device runs in, which heads the list. */
    timeZoneDevice: string;
    /** The time zone select's search field placeholder. */
    timeZoneSearch: string;
    /** The accessible text of a zone's offset; `{offset}` is the offset now, as `UTC+01:00`. */
    timeZoneNow: string;
    /** The time zone select's placeholder while no zone is chosen. */
    timeZonePlaceholder: string;
    /** The time zone select's group heading for the region Africa. */
    timeZoneRegionAfrica: string;
    /** The time zone select's group heading for the region America. */
    timeZoneRegionAmerica: string;
    /** The time zone select's group heading for the region Antarctica. */
    timeZoneRegionAntarctica: string;
    /** The time zone select's group heading for the region Arctic. */
    timeZoneRegionArctic: string;
    /** The time zone select's group heading for the region Asia. */
    timeZoneRegionAsia: string;
    /** The time zone select's group heading for the region Atlantic. */
    timeZoneRegionAtlantic: string;
    /** The time zone select's group heading for the region Australia. */
    timeZoneRegionAustralia: string;
    /** The time zone select's group heading for the region Europe. */
    timeZoneRegionEurope: string;
    /** The time zone select's group heading for the region Indian Ocean. */
    timeZoneRegionIndian: string;
    /** The time zone select's group heading for the region Pacific. */
    timeZoneRegionPacific: string;
    /** The time zone select's group heading for the region Other. */
    timeZoneRegionOther: string;
    /** The icon picker's trigger name. It is also the panel's name, which reka-ui takes from the trigger, so it reads as a purpose ("Choose a symbol") and not as an action ("Open"), and it names the list of symbols. */
    iconPickerChoose: string;
    /** The icon picker's search field: its accessible name and its placeholder. */
    iconPickerSearch: string;
    /** The heading of the icon picker's first group, which holds the symbol the field already has, whether or not the catalogue contains it. */
    iconPickerCurrent: string;
    /** The icon picker's entry for no symbol at all, which is a value and not an absence, and what the field shows when it is empty. */
    iconPickerNone: string;
    /** The headings of the icon picker's ten groups, one key each, in the order the groups appear. */
    iconPickerGroupSport: string;
    iconPickerGroupEvents: string;
    iconPickerGroupPlaces: string;
    iconPickerGroupOffice: string;
    iconPickerGroupPeople: string;
    iconPickerGroupAwards: string;
    iconPickerGroupCulture: string;
    iconPickerGroupFood: string;
    iconPickerGroupNature: string;
    iconPickerGroupSymbols: string;
    /** The PIN field's name for its group of boxes, used when the field has no visible label of its own. */
    pinFieldGroup: string;
    /** The accessible name of one PIN box; `{position}` is its place (from 1) and `{total}` the number of boxes. */
    pinFieldDigit: string;
    /** What the read-only PIN field announces in place of masked digits; `{filled}` of `{total}`. */
    pinFieldFilled: string;
    /** The visible label above the PIN field's second row, where `confirm` asks for the code again. */
    pinFieldRepeat: string;
    /** The line under the second row once both rows hold the same code; a polite live region reads it. */
    pinFieldMatch: string;
    /** The message under the second row when the two codes differ; the row is cleared and an alert reads it once. */
    pinFieldMismatch: string;
    /** The address field's name, for its heading and its dialog, used when the field is given no label of its own. */
    addressFieldTitle: string;
    /** What the address field says in place of an address that has not been entered. */
    addressFieldEmpty: string;
    /** The address field's button when there is an address. */
    addressFieldEdit: string;
    /** The address field's button when there is no address yet. */
    addressFieldAdd: string;
    /** The street input's label in the address dialog, and the name of its error. */
    addressFieldStreet: string;
    /** The house number input's label in the address dialog, and the name of its error. */
    addressFieldHouseNumber: string;
    /** The postcode input's label in the address dialog, and the name of its error. */
    addressFieldPostalCode: string;
    /** The city input's label in the address dialog, and the name of its error. */
    addressFieldCity: string;
    /** The country input's label in the address dialog, and the name of its error. */
    addressFieldCountry: string;
    /** The address dialog's button that hands the address back. */
    addressFieldSave: string;
    /** The extra line's label in the address dialog, and the name of its error. */
    addressFieldAddition: string;
    /** The name of the rich editor's toolbar as a group, so a reader is told what the six buttons are. */
    editorToolbar: string;
    /**
     * The rich editor's toolbar. Each of the six buttons shows a drawn glyph and no text, so
     * its label IS its accessible name — a button with no label is a button a reader is told
     * nothing about.
     */
    editorBold: string;
    editorItalic: string;
    editorUnderline: string;
    editorBulletList: string;
    editorOrderedList: string;
    /** The sixth button, which opens the link dialog rather than toggling a mark. */
    editorLink: string;
    /** The link dialog's heading. */
    editorLinkTitle: string;
    /** The line under the heading, which says what the link will be applied to. */
    editorLinkHint: string;
    /** The label of the one field in the link dialog. */
    editorLinkField: string;
    /** Shown under the link field when the editor refuses the target, such as a script URL. */
    editorLinkInvalid: string;
    /**
     * The accessible description of the toolbar's link button (its `title`, read by assistive
     * technology) while it is disabled because the selection is where a link cannot go (a code
     * block, or inline code). Not set before the editor exists. A pointer user sees no hint: a
     * disabled button takes no pointer events.
     */
    editorLinkUnavailable: string;
    /**
     * The link dialog's own two buttons. They are separate from `cancel` and `confirm` because
     * this answer is worded as an action ("Add link"), and a consumer rewording it must not have
     * to reword every other dialog's buttons with it.
     */
    editorLinkCancel: string;
    editorLinkConfirm: string;
    /**
     * The buttons a `features` list can add to the rich editor's toolbar. Like the six, each
     * shows a drawn glyph and no text, so its label is its accessible name. `editorHeading` names
     * one heading level and carries `{level}`, 1 to 6.
     */
    editorStrike: string;
    editorCode: string;
    editorHeading: string;
    editorBlockquote: string;
    editorCodeBlock: string;
    /** The button that takes every mark and block format off the selection. */
    editorClearFormatting: string;
    /** What a multi-select calls its chosen values, the start of the chip list's name. */
    multiSelectListLabel: string;
    /** The hidden name of a multi-select's chip list; `{label}` is `listLabel`, `{count}` how many are chosen. */
    multiSelectListName: string;
    /** The toggle chip past `maxVisible`; `{count}` is how many chips are folded away. */
    multiSelectMore: string;
    /** The name of that toggle chip while the chips are folded. */
    multiSelectShowMore: string;
    /** The text and the name of that toggle chip while every chip is shown. */
    multiSelectShowFewer: string;
    /** Why a multi-select's picker is shut at `max`; `{max}` is the limit. */
    multiSelectMaxReason: string;
    /** The query input's placeholder while the picker is shut at the limit or by `pickerDisabled`. */
    multiSelectLimitReached: string;
    /** What a multi-select announces when a value is chosen; `{label}` is its label, `{count}` how many are chosen. */
    multiSelectAdded: string;
    /** What a multi-select announces when a value is removed. */
    multiSelectRemoved: string;
    /** What a multi-select announces when Backspace unfolds the chips instead of removing one; `{count}` is how many are chosen, `{label}` the chip the next Backspace removes. */
    multiSelectUnfolded: string;
    /** What a tag input's chips are called in the chip list's name, unless the caller names them. */
    tagInputListLabel: string;
    /** A tag's remove button; `{tag}` is the tag. */
    tagInputRemove: string;
    /** What a tag input announces when a tag is added. */
    tagInputAdded: string;
    /** What a tag input announces when a tag is removed. */
    tagInputRemoved: string;
    /** The line under a tag input when the text repeats a tag; also announced. */
    tagInputDuplicate: string;
    /** What a tag input announces after a split paste; `{added}` and `{refused}` count the parts. */
    tagInputPasted: string;
    /** Said after that count when a paste held more than one paste adds; `{count}` is how many parts were not read, `{max}` the most one paste adds. */
    tagInputPasteDropped: string;
    /** A full tag input's placeholder; `{count}` is how many tags it holds, `{max}` the limit. */
    tagInputCount: string;
    /** The foot of a tag input's suggestion panel; `{term}` is the text as typed. */
    tagInputSuggestionHint: string;
    /** The heading of the day run that falls on today, in a timeline. */
    timelineToday: string;
    /** The heading of the day run that falls on the day before today, in a timeline. */
    timelineYesterday: string;
    /** The button after a timeline's last entry that asks the caller for older entries. */
    timelineLoadMore: string;
    /** What a timeline's status line says when older entries arrived. Takes `{count}`. */
    timelineMoreLoaded: string;
    /** The title of a timeline with no entries. */
    timelineEmptyTitle: string;
    /** The description of a timeline with no entries. */
    timelineEmptyText: string;
    /** A collapsed timeline group's toggle; `{count}` is how many entries it holds. */
    timelineShowEntries: string;
    /** The same toggle when the group holds one entry. */
    timelineShowEntriesOne: string;
    /** An open timeline group's toggle; `{count}` is how many entries it holds. */
    timelineHideEntries: string;
    /** The same toggle when the group holds one entry. */
    timelineHideEntriesOne: string;
    /** A status dot's state word when the state is fine. */
    statusDotSuccess: string;
    /** A status dot's state word when the state is slow. */
    statusDotWarning: string;
    /** A status dot's state word when the state is down. */
    statusDotDanger: string;
    /** A status dot's state word when the state is unknown. */
    statusDotNeutral: string;
    /** A status dot's state word when the state is active, the `info` tone. */
    statusDotInfo: string;
    /** A sortable list's handle; `{label}` is the item, `{position}` and `{count}` its place. An item's note follows after a comma. */
    sortableListHandle: string;
    /** The hidden line that describes every handle of a sortable list. */
    sortableListInstructions: string;
    /** Read in place of the handle of an item that cannot move; `{label}` is the item. */
    sortableListFixed: string;
    /** Announced when an item is picked up; `{label}`, `{position}`, `{count}`. */
    sortableListPickedUp: string;
    /** Announced after each move of a picked-up item, and after a move button; `{position}`, `{count}`. */
    sortableListMoved: string;
    /** Announced when a picked-up item is put down; `{label}`, `{position}`, `{count}`. */
    sortableListDropped: string;
    /** Announced when a move is cancelled and the item is back; `{label}`, `{position}`, `{count}`. */
    sortableListCancelled: string;
    /** Announced when a carry ends because the caller removed the carried item; `{label}`. */
    sortableListRemoved: string;
    /** A sortable list's move-up button; `{label}` is the item. */
    sortableListMoveUp: string;
    /** A sortable list's move-down button; `{label}` is the item. */
    sortableListMoveDown: string;
    /** The visible hint beside the arrow keys while an item is picked up. */
    sortableListHintMove: string;
    /** The visible hint beside the Space key while an item is picked up. */
    sortableListHintDrop: string;
    /** The visible hint beside the Escape key while an item is picked up. */
    sortableListHintCancel: string;
    /** The name printed on the Space key cap in a sortable list's hint. */
    sortableListKeySpace: string;
    /** The spoken name of a board column's count; `{count}` is the number of cards. */
    boardCount: string;
    /** The spoken name of a board column's count when the column has a limit; `{count}`, `{limit}`. */
    boardCountLimit: string;
    /** The line under a board column's header past its limit; `{over}` is how many over, `{limit}` the limit. */
    boardOverLimit: string;
    /** Announced after a move into a board column past its limit; `{column}`, `{limit}`. */
    boardOverLimitMove: string;
    /** Announced when a board card is picked up; `{card}`, `{column}`, `{position}`, `{count}`. */
    boardPickedUp: string;
    /** Announced after each move of a carried board card; `{column}`, `{position}`, `{count}`. */
    boardMovedTo: string;
    /** Announced when a carried board card is put down; `{card}`, `{column}`, `{position}`, `{count}`. */
    boardDropped: string;
    /** Announced when a board move is cancelled; `{card}`, `{column}`. */
    boardCancelled: string;
    /** Announced when a carry ends because the caller removed the carried card; `{card}`. */
    boardRemoved: string;
    /** Announced, assertively, when the caller refuses a board move; `{card}`, `{reason}`. */
    boardRefused: string;
    /** The line drawn at the foot of the column that refused a board move; `{card}`, `{reason}`. */
    boardRefusedLine: string;
    /** A board column's collapse button; `{column}` is its title. */
    boardCollapse: string;
    /** A collapsed board column's strip, a button that opens it; `{column}`, `{count}` the count's spoken name. */
    boardCollapsed: string;
    /** What an empty board column says when it gives no text of its own. */
    boardEmpty: string;
    /** The hidden line that describes every card of a board. */
    boardInstructions: string;
    /** A board card's handle, a button that picks the card up and drops it; `{card}` its name. */
    boardHandle: string;
    /** The button after a list of repeatable rows that adds one. */
    repeatableRowsAdd: string;
    /** The count beside the add button when there is a most; `{count}`, `{max}`. */
    repeatableRowsCount: string;
    /** Appended to the count when there is a fewest; `{min}`. */
    repeatableRowsAtLeast: string;
    /** A row's remove button; `{index}` is the row's number. */
    repeatableRowsRemove: string;
    /** A row's remove button when the row has a name; `{index}`, `{label}`. */
    repeatableRowsRemoveNamed: string;
    /** Announced after a row is added; `{index}`. The row's name follows after a colon. */
    repeatableRowsAdded: string;
    /** Announced after a row is removed; `{index}`. The row's name follows after a colon. */
    repeatableRowsRemoved: string;
    /** The name of a row's group; `{index}`, `{count}`. */
    repeatableRowsRow: string;
    /** The name of a row's control; `{column}` is the column's heading, `{index}` the row's number. */
    repeatableRowsFieldName: string;
    /** A row's reorder handle; `{index}`. The row's name follows after a colon. */
    repeatableRowsReorder: string;
    /** What a list of repeatable rows says while it holds none. */
    repeatableRowsEmpty: string;
    /** The view switch's segment for the rows. */
    repeatableRowsViewRows: string;
    /** The view switch's segment for the text. */
    repeatableRowsViewText: string;
    /** The name of the view switch; `{label}` is the field's label. */
    repeatableRowsViewLabel: string;
    /** The name of the text view; `{label}` is the field's label. */
    repeatableRowsTextName: string;
    /** The heading of a key-value row's first column. */
    keyValueRowsKey: string;
    /** The heading of a key-value row's second column. */
    keyValueRowsValue: string;
    /** A line of the key-value text view without a `=`; `{line}` is its number. */
    keyValueRowsLineError: string;
    /** Follows the label of a `FormField` that is `optional`; part of the control's name. */
    formFieldOptional: string;
    /** The unit a `DurationField` names its text in, hidden, joined to the field's name or description. */
    durationFieldUnit: string;
    /** The unit drawn beside a `DurationField`'s text at rest; hidden from assistive technology. */
    durationFieldUnitShort: string;
    /** What a focused `DurationField` reads its text as, beside it; `{duration}` is `h:mm`. Hidden. */
    durationFieldReading: string;
    /** The status line when `step` rounds a duration up; `{step}` is minutes, `{typed}` the text. */
    durationFieldRounded: string;
    /** A duration over `max`, refused; `{max}` is `h:mm`. */
    durationFieldAtMost: string;
    /** A duration under `min`, refused; `{min}` is `h:mm`. */
    durationFieldAtLeast: string;
    /** Text a `DurationField` cannot read as a duration, refused. */
    durationFieldUnreadable: string;
    /** A negative amount in a `MoneyField` without `allowNegative`, refused. */
    moneyFieldNegative: string;
    /** An amount over `max`, refused; `{amount}` is the limit with its currency mark. */
    moneyFieldAtMost: string;
    /** An amount under `min`, refused; `{amount}` is the limit with its currency mark. */
    moneyFieldAtLeast: string;
    /** Text a `MoneyField` cannot read as an amount; `{example}` is 12.50 in the field's own form. */
    moneyFieldUnreadable: string;
    /** The name of a table in `Prose` that scrolls inline and has no caption of its own. */
    proseTable: string;
    /** The name of a code block in `Prose` that scrolls inline. */
    proseCode: string;
    /** The name of the rich editor's mention list, a listbox under the caret while a mention is typed. */
    editorMentionList: string;
    /** The quiet line at the foot of the mention list, drawn and not announced. */
    editorMentionHint: string;
    /** Announced politely when the mention list opens or its count changes. Carries `{count}`. */
    editorMentionCount: string;
    /** The table button of the rich editor's toolbar, which opens the table menu, and that menu's name. */
    editorTable: string;
    /** The table menu's row that opens the size grid. */
    editorTableInsert: string;
    /** The table menu's row that inserts a table of the default size without the grid. Carries `{columns}` and `{rows}`. */
    editorTableInsertDefault: string;
    /** The name of one cell of the size grid. Carries `{columns}` and `{rows}`. */
    editorTableSize: string;
    /** The heading of the table menu's row group. */
    editorTableRows: string;
    /** The heading of the table menu's column group. */
    editorTableColumns: string;
    editorTableRowAbove: string;
    editorTableRowBelow: string;
    editorTableRowDelete: string;
    editorTableColumnBefore: string;
    editorTableColumnAfter: string;
    editorTableColumnDelete: string;
    /** The table menu's checkbox row that turns the first row into a header row. */
    editorTableHeaderRow: string;
    editorTableDelete: string;
    /** The upload block's name while it runs, and the announcement when it starts. Carries `{name}`. */
    editorUploadProgress: string;
    /** The failed upload block's name, and the announcement when it fails. Carries `{name}`. */
    editorUploadFailed: string;
    /** Announced when an uploaded picture is in the text. */
    editorUploadDone: string;
    /** Announced when an uploaded file other than a picture is in the text, as a link. Carries `{name}`. */
    editorUploadFileDone: string;
    /** The running upload block's cancel button. Carries `{name}`. */
    editorUploadCancel: string;
    /** The failed upload block's two buttons. */
    editorUploadRetry: string;
    editorUploadRemove: string;
    /** The name of the code editor's problem list, and what is announced politely when the count changes. Carries `{count}`. */
    codeEditorProblemsCount: string;
    /** The name of one entry of the problem list, a button that moves the caret there. Carries `{line}`, `{column}`, `{severity}` and `{message}`. */
    codeEditorProblem: string;
    /** The severity word of an error, inside a problem's name. */
    codeEditorError: string;
    /** The severity word of a warning, inside a problem's name. */
    codeEditorWarning: string;
    /** The severity word of a hint, inside a problem's name. */
    codeEditorHint: string;
    /** The visible Tab hint in the code surface's corner while it has the focus; `{tab}` and `{esc}` are drawn as key chips. Hidden from readers. */
    codeEditorTabHintShort: string;
    /** What a reader hears as the editor's description while the Tab hint is on: how Tab behaves and how to leave. */
    codeEditorTabHint: string;
    /** The last line of a problem list cut at its limit, naming how many problems it does not draw. Carries `{count}`. */
    codeEditorProblemsMore: string;
    /** The name of the list of files under a comment (`CommentAttachments`). */
    commentAttachments: string;
    /** The name of an attachment's link when its size is given. Carries `{name}` and `{size}`. */
    commentAttachmentName: string;
    /** The in-page navigation's accessible name and its visible heading. */
    sectionNavLabel: string;
    /** The narrow in-page navigation's button; `{section}` is the section in view. */
    sectionNavCurrent: string;
    /** A save bar's name, and its status while a form has unsaved changes. */
    saveBarLabel: string;
    /** A save bar's status while the form is being saved. */
    saveBarSaving: string;
    /** A save bar's status once the form is saved. */
    saveBarSaved: string;
    /** A save bar's status when saving failed. `{error}` is the reason. */
    saveBarError: string;
    /** A save bar's save button. */
    saveBarSave: string;
    /** A save bar's button that saves and leaves the form. */
    saveBarSaveClose: string;
    /** A save bar's button that drops the unsaved changes. */
    saveBarDiscard: string;
    /** A save bar's save button after saving failed. */
    saveBarRetry: string;
    /** The name of a cron expression's first field, in its error line and the builder's custom row. */
    cronFieldMinute: string;
    /** The name of a cron expression's second field. */
    cronFieldHour: string;
    /** The name of a cron expression's third field. */
    cronFieldDayOfMonth: string;
    /** The name of a cron expression's fourth field. */
    cronFieldMonth: string;
    /** The name of a cron expression's fifth field. */
    cronFieldDayOfWeek: string;
    /** A schedule that runs every minute, as a clause of its description. */
    cronEveryMinute: string;
    /** A schedule that runs every `{count}` minutes, as a clause of its description. */
    cronEveryMinutes: string;
    /** A schedule that runs every hour at one minute; `{minute}` has two digits. */
    cronHourlyAt: string;
    /** The time clause of a description; `{time}` is one or a few times of day, as a list. */
    cronAt: string;
    /** The day clause of a description that runs every day. */
    cronEveryDay: string;
    /** The day clause for days of the month; `{days}` is a list of `cronDayOfMonth`. */
    cronMonthDays: string;
    /** One day of the month in a description; `{day}` is its number. */
    cronDayOfMonth: string;
    /** Days of the month or days of the week, when a schedule restricts both and runs on either. */
    cronDaysOr: string;
    /** Three or more days or months in a row in a description: `{from}` to `{to}`. */
    cronDayRange: string;
    /** A description with times of day: the day clause, then the time clause. */
    cronSentenceAt: string;
    /** A description with a frequency on some days: the day clause, then the frequency. */
    cronSentenceEvery: string;
    /** A description restricted to some months; `{schedule}` is the rest of it. */
    cronInMonths: string;
    /** A description with no pattern, read field by field; a field written as a star reads `cronAny`. */
    cronFieldByField: string;
    /** A field written as a star, in a field-by-field description. */
    cronAny: string;
    /** A cron field left empty. */
    cronErrorEmpty: string;
    /** An expression without five fields; `{count}` is how many it has. */
    cronErrorFieldCount: string;
    /** A part of a field that cannot be read; `{field}` is its name, `{value}` the part. */
    cronErrorInvalid: string;
    /** A value outside its field; `{min}` and `{max}` are the field's range. */
    cronErrorOutOfRange: string;
    /** A step that is not a whole number from 1 to the field's `{max}`. */
    cronErrorBadStep: string;
    /** A range whose start is after its end. */
    cronErrorBadRange: string;
    /** A name a field does not know. */
    cronErrorUnknownName: string;
    /** A shorthand starting with @ that is not one of the five. */
    cronErrorUnknownMacro: string;
    /** An expression with six fields, the first of them seconds. */
    cronErrorSeconds: string;
    /** An expression with seven fields, the last of them a year. */
    cronErrorYear: string;
    /** The `L` of other cron dialects. */
    cronErrorLast: string;
    /** The `W` of other cron dialects. */
    cronErrorWeekday: string;
    /** The `#` of other cron dialects. */
    cronErrorNth: string;
    /** The `?` of other cron dialects. */
    cronErrorAny: string;
    /** The `@reboot` shorthand, which names no time. */
    cronErrorReboot: string;
    /** A day of the month that none of the schedule's months has. */
    cronErrorNeverRuns: string;
    /** The name of a `CronField`'s button that opens the builder; the field's label follows it. */
    cronFieldBuilder: string;
    /** The title of a `CronField`'s builder dialog. */
    cronFieldBuilderTitle: string;
    /** The name of the builder's choice of preset. */
    cronPresetGroup: string;
    /** The builder preset that runs every minute. */
    cronPresetMinutely: string;
    /** The builder preset that runs every hour. */
    cronPresetHourly: string;
    /** The builder preset that runs every day. */
    cronPresetDaily: string;
    /** The builder preset that runs on days of the week. */
    cronPresetWeekly: string;
    /** The builder preset that runs on a day of the month. */
    cronPresetMonthly: string;
    /** The builder preset that edits the five fields one by one. */
    cronPresetCustom: string;
    /** The label before the builder's minute of the hour. */
    cronBuilderAtMinute: string;
    /** The word before the builder's time of day. */
    cronBuilderAt: string;
    /** The word before the builder's days of the week. */
    cronBuilderOn: string;
    /** The label before the builder's day of the month. */
    cronBuilderOnDay: string;
    /** A custom row's hint: the values its field takes. */
    cronBuilderRange: string;
    /** The name of the builder's live expression. */
    cronBuilderExpression: string;
    /** The builder's weekly preset with no day chosen. */
    cronBuilderNoDay: string;
    /** The builder's button that writes the expression into the field. */
    cronFieldApply: string;
    /** The heading of a `CronField`'s preview; `{zone}` is the time zone. */
    cronFieldNextRuns: string;
    /** A `CronField`'s preview when no run was found; `{years}` is how far it looked. */
    cronFieldNoRuns: string;
}

/**
 * The English wording of every label, frozen: what a key the application does not override
 * reads. `mergeUiLabels` lays the overrides over it, and `catalogues/en.json` mirrors it.
 */
export const DEFAULT_UI_LABELS: Readonly<UiLabels> = Object.freeze({
    tableLoading: 'Loading data…',
    tableEmpty: 'No entries',
    tableExpandRow: 'Expand',
    tableCollapseRow: 'Collapse',
    tableExpandRowNamed: 'Expand {row}',
    tableCollapseRowNamed: 'Collapse {row}',
    tableExpandGroup: 'Expand group',
    tableCollapseGroup: 'Collapse group',
    tableActions: 'Actions',
    tableSelectRow: 'Select row',
    tableSelectRowNamed: 'Select {row}',
    tableRowActionsNamed: 'Actions for {row}',
    tableSelectAllRows: 'Select all rows on this page',
    tableColumns: 'Columns',
    tableColumnsShowAll: 'Show all',
    tableColumnsKeepOne: 'At least one column must stay visible',
    tableColumnHiddenByDefault: 'Hidden by default',
    tableColumnOff: 'off',
    tableColumnsResetOrder: 'Reset order',
    tableSortBy: 'Sort by',
    tableSortClear: 'Clear sort',
    tableSortAscending: 'A–Z',
    tableSortDescending: 'Z–A',
    buildStampTitle: 'Build {version}',
    buildStampDev: 'Development build, not a release',
    notificationsName: 'Notifications',
    notificationsNameUnread: 'Notifications ({count} unread)',
    notificationsReadAll: 'Mark all as read',
    notificationsReadOne: 'Mark as read',
    notificationsUnreadOne: 'Mark as unread',
    notificationsDismissOne: 'Dismiss',
    notificationsError: 'Notifications could not be loaded.',
    notificationsRetry: 'Try again',
    notificationsEmpty: 'No notifications',
    notificationsLoading: 'Loading notifications',
    notificationsCount: 'Notifications: {count}',
    notificationsShowing: 'Showing the latest {shown} of {total} unread.',
    notificationsShowingOne: 'Showing the latest of {total} unread.',
    resultWindowName: 'Search and jump to',
    resultWindowField: 'Search',
    resultWindowPlaceholder: 'Type to search',
    resultWindowEmpty: 'No results',
    resultWindowFailed: 'The results could not be loaded',
    resultWindowCount: 'Results: {count}',
    resultWindowScope: 'Showing: {scope}',
    resultWindowHintMove: 'Move',
    resultWindowHintOpen: 'Open',
    resultWindowHintClose: 'Close',
    resultWindowMinQuery: 'Type at least {count} characters to search.',
    resultWindowSearching: 'Searching…',
    resultWindowRetry: 'Try again',
    commentsUnread: 'Unread',
    commentsLoading: 'Loading comments',
    commentsEmpty: 'No comments yet',
    commentsEmptyFiltered: 'No comments at this level',
    commentsAllLevels: 'All levels',
    commentsFilterName: 'Filter comments by level',
    commentsLevelName: 'Who can read this',
    commentsExternalWarning: 'Leaves the house. {label} sees this comment.',
    commentsNoEscalation: 'An answer cannot reach further than the comment it answers.',
    commentsSend: 'Send',
    commentsSending: 'Sending…',
    commentsBody: 'Comment',
    emptyStateEmptyTitle: 'Nothing here yet',
    emptyStateEmptyText: 'Entries appear here as soon as they are added.',
    emptyStateNoResultsTitle: 'Nothing matches',
    emptyStateNoResultsText: 'Nothing matches the current filters.',
    emptyStateResetFilters: 'Reset filters',
    emptyStateErrorTitle: 'This could not be loaded',
    emptyStateErrorText: 'Something went wrong. Nothing that was open has changed.',
    emptyStateRetry: 'Try again',
    emptyStateNoAccessTitle: 'No access',
    emptyStateNoAccessText: 'Ask whoever manages it to share it.',
    emptyStateNotFoundTitle: 'Not found',
    emptyStateNotFoundText: 'It may have been moved or deleted.',
    skeletonLoading: 'Loading…',
    breadcrumbsLabel: 'Breadcrumb',
    breadcrumbsMore: 'More levels: {count}',
    navMenu: 'Menu',
    navMenuWaiting: '{count} waiting',
    navCloseMenu: 'Close menu',
    menuLinkNewTab: 'opens in a new tab',
    stepperDone: 'Done: ',
    stepperCurrent: 'Current: ',
    stepperUpcoming: 'Upcoming: ',
    stepperError: 'Needs attention: ',
    stepperErrorWord: 'Needs attention.',
    stepperCount: 'Step {current} of {total}',
    stepperLabel: 'Progress',
    sparklineRangeText: '{min} to {max}',
    sparklineFlatText: '{value} throughout',
    sparklineEmpty: 'no data',
    lineChartSummary: '{start} to {end}, {count} series',
    lineChartSeries: 'Series',
    lineChartEmptyTitle: 'No data in this window',
    lineChartReadout: '{time}: {values}',
    segmentedBarPart: '{label}, {value}, {share}',
    calendarViewTodayLabel: 'Today',
    calendarViewToday: 'today',
    calendarViewPreviousMonth: 'Previous month',
    calendarViewNextMonth: 'Next month',
    calendarViewPreviousWeek: 'Previous week',
    calendarViewNextWeek: 'Next week',
    calendarViewWeekNumber: 'Week {n}',
    calendarViewViews: 'View',
    calendarViewMonth: 'Month',
    calendarViewWeek: 'Week',
    calendarViewAgenda: 'Agenda',
    calendarViewAllDay: 'All day',
    calendarViewMore: '+{count} more',
    calendarViewEvents: '{count} events',
    calendarViewEvent: '1 event',
    calendarViewEmptyTitle: 'Nothing planned',
    calendarViewEmptyText: 'There are no events between {start} and {end}.',
    calendarViewSpan: '{start} to {end}',
    calendarViewContinued: 'continued',
    calendarViewMoreName: '{count} more on {day}',
    statTileNoValue: 'No data',
    statTileLoading: 'Loading {label}',
    statTileError: 'This figure could not be loaded',
    statTileRetry: 'Try again',
    statTileUp: 'Up',
    statTileDown: 'Down',
    statTileFlat: 'No change',
    timerChipRunning: 'Timer running on {label} since {time}',
    timerChipRunningUnnamed: 'Timer running since {time}',
    timerChipPausedName: 'Timer paused on {label}',
    timerChipPausedUnnamed: 'Timer paused',
    timerChipPausedWord: 'Paused',
    timerChipStart: 'Start timer',
    timerChipPause: 'Pause the timer',
    timerChipResume: 'Resume the timer',
    timerChipStop: 'Stop the timer',
    timerChipAnnounceRunning: 'Timer running',
    timerChipAnnouncePaused: 'Timer paused',
    timerChipAnnounceStopped: 'Timer stopped',
    chipRemove: 'Remove {label}',
    chipLocked: 'Locked',
    searchFieldClear: 'Clear search',
    filterBarFold: 'Filter',
    filterBarFoldCount: 'Filter, {count} active',
    filterRemove: 'Remove filter {label}',
    filterReset: 'Reset filters',
    resultCount: '{shown} of {total} {noun}',
    descriptionEmpty: 'Not set',
    descriptionCopy: 'Copy {label}',
    changeFrom: 'from',
    changeTo: 'to',
    changeEmpty: 'empty',
    changeRemoved: 'removed',
    changeAdded: 'added',
    changeShowMore: 'Show more',
    changeShowLess: 'Show less',
    changeRest: 'and {count} more',
    diffViewRemoved: 'removed',
    diffViewAdded: 'added',
    diffViewShowUnchanged: 'Show {count} unchanged lines',
    diffViewLinesShown: '{count} lines shown',
    diffViewShowing: 'Showing {shown} of {total} lines.',
    diffViewShowAll: 'Show all',
    diffViewTooLarge: 'This diff is too large to show',
    diffViewTooLargeText: '{total} changed lines, more than {max}. The full texts are unchanged.',
    diffViewNoChanges: 'No changes',
    diffViewLayout: 'Layout',
    diffViewUnified: 'Unified',
    diffViewSplit: 'Split',
    diffViewCounts: '{removed} removed, {added} added',
    diffViewShowMore: 'Show {count} more',
    diffViewSimplified: 'The comparison was simplified',
    diffViewSimplifiedText:
        'Past the common start and end, the changed lines are shown as one removed block and one added block.',
    diffViewOld: 'old',
    diffViewNew: 'new',
    diffViewBoth: 'old and new',
    logViewerSearch: 'Search the log',
    logViewerMatches: '{current} of {total}',
    logViewerNoMatches: 'No matches',
    logViewerPrevious: 'Previous match',
    logViewerNext: 'Next match',
    logViewerFollow: 'Follow',
    logViewerCopy: 'Copy the whole log',
    logViewerDownload: 'Download the log',
    logViewerJump: 'Jump to latest',
    logViewerNewLines: '{count} new',
    jsonViewerRoot: 'the document',
    jsonViewerCollapse: 'Collapse {path}',
    jsonViewerExpand: 'Expand {path}',
    jsonViewerItems: '{count} items',
    jsonViewerItem: '1 item',
    jsonViewerKeys: '{count} keys',
    jsonViewerKey: '1 key',
    jsonViewerMasked: 'hidden',
    jsonViewerCopyValue: 'Copy value of {path}',
    jsonViewerCopyPath: 'Copy path {path}',
    jsonViewerCopyDocument: 'Copy the document',
    jsonViewerCircular: 'circular reference',
    jsonViewerTooDeep: 'nested too deep to show',
    jsonViewerExpandAll: 'Expand all',
    jsonViewerCollapseAll: 'Collapse all',
    jsonViewerMode: 'Search or filter',
    jsonViewerModeSearch: 'Search',
    jsonViewerModeFilter: 'Filter',
    jsonViewerSearch: 'Search the document',
    jsonViewerMatches: '{current} of {total}',
    jsonViewerNoMatches: 'No matches',
    jsonViewerPrevious: 'Previous match',
    jsonViewerNext: 'Next match',
    jsonViewerFilter: 'Filter expression',
    jsonViewerResults: '{count} results',
    jsonViewerResult: '1 result',
    jsonViewerNoResults: 'No results',
    jsonViewerTooManyResults: 'Only the first {count} results are shown.',
    jsonViewerFilterUnexpected: 'Unexpected text at position {position}.',
    jsonViewerFilterEnd: 'The expression is not finished.',
    jsonViewerFilterUnsupported: 'Not supported in this filter, at position {position}.',
    jsonViewerFilterString: 'A string is not closed, from position {position}.',
    jsonViewerFilterDepth: 'Too many nested parentheses, at position {position}.',
    copy: 'Copy',
    copyCode: 'Copy the code',
    copied: 'Copied',
    copyFailed: 'Copying did not work.',
    copyPressKeys: 'Press {keys} to copy.',
    copyRevealFirst: 'Show the value, then press {keys} to copy.',
    copyReveal: 'Show the value',
    copyMasked: 'Hidden value',
    copyOnceTitle: 'Copy this value now.',
    copyOnceText: 'It is shown once and cannot be shown again.',
    codeSnippet: 'Code snippet',
    updateTitle: 'New version available',
    updateText: 'Reload to use it.',
    updateReload: 'Reload',
    dismiss: 'Dismiss notice',
    idleTimerPrefix: 'Signing out in',
    idleTimerTitle: 'Sign-out after inactivity',
    idleTimerMinutes: 'min',
    idleTimerSeconds: 's',
    warningTitle: 'Signing out soon',
    warningText:
        'Your session is about to end because of inactivity. Unsaved changes will be lost.',
    warningLogout: 'Sign out now',
    warningStay: 'Stay signed in',
    endedTitle: 'Signed out',
    endedIdle: 'Your session ended because of inactivity. Sign in again to continue.',
    endedExpired: 'Your session has expired. Sign in again to continue.',
    endedElsewhere: 'You were signed out in another window. Sign in again to continue.',
    endedSignIn: 'Sign in again',
    blockingRetry: 'Try now',
    blockingRetryIn: 'Trying again in {seconds} s',
    blockingReconnecting: 'Reconnecting…',
    blockingConnected: 'Connected',
    endedSignOut: 'Sign out',
    endedAgainTitle: 'You are signed in again',
    endedAgainText: 'Everything on the page is as you left it.',
    warningChecking: 'Checking whether you are still signed in…',
    warningCheckFailed: 'The session could not be checked. It is checked again shortly.',
    toastOpen: 'Open →',
    writeError: 'Something went wrong. Please try again.',
    pagerRange: '{from}–{to} of {total}',
    pagerEmpty: '0 entries',
    pagerPerPage: '{size} per page',
    pagerPerPageName: 'Entries per page',
    pagerShowAll: 'Show all (max. 500)',
    pagerShowAllActive: 'All (max. 500)',
    pagerShowAllTitle: 'Show all entries?',
    pagerShowAllText: 'Up to 500 entries are loaded at once. This can take a little longer.',
    pagerShowAllConfirm: 'Load all',
    pagerShowAllCancel: 'Cancel',
    pagerShowAllHint: 'At most 500 entries are shown at once – continue with ›.',
    pagerPage: 'Page {current} / {last}',
    pagerPrevious: 'Previous page',
    pagerNext: 'Next page',
    pagerPages: 'Pages',
    pagerPageButton: 'Page {page}',
    datePlaceholder: 'DD.MM.YYYY',
    dateTimePlaceholder: 'DD.MM.YYYY HH:MM',
    dateRangePlaceholder: 'Select a period',
    dateOpen: 'Open calendar',
    dateCalendar: 'Calendar',
    dateClear: 'Clear',
    dateToday: 'Today',
    dateOpenEnd: 'until today',
    dateInvalid: 'Enter a valid date (DD.MM.YYYY).',
    dateInvalidFormat: 'Enter a valid date ({format}).',
    datePlaceholderDay: 'DD',
    datePlaceholderMonth: 'MM',
    datePlaceholderYear: 'YYYY',
    datePlaceholderTime: 'HH:MM',
    datePrevMonth: 'Previous month',
    dateNextMonth: 'Next month',
    dateMonth: 'Month',
    dateYear: 'Year',
    dateTime: 'Time',
    dateTimeZone: 'Times in {city}, {offset}',
    dateRangeFrom: 'from {date}',
    dateRangeTo: 'to {date}',
    dateRangePickEnd: 'Now pick the end date',
    datePresetToday: 'Today',
    datePresetThisWeek: 'This week',
    datePresetThisMonth: 'This month',
    datePresetLastMonth: 'Last month',
    datePresetLast30Days: 'Last 30 days',
    datePresetThisYear: 'This year',
    datePresetLastYear: 'Last year',
    uploadTooLarge: '“{name}” is too large ({size}) – the maximum is {max}.',
    uploadHint: 'JPG, PNG or PDF · max. {max}',
    uploadHintImages: 'JPG or PNG · max. {max}',
    uploadRecrop: 'Adjust crop',
    uploadRemove: 'Remove',
    uploadConverting: 'Converting PDF…',
    uploadConvertError: 'PDF conversion failed.',
    uploadPdfUnsupported: 'PDF files cannot be used here.',
    uploadDropzone: 'Choose a file or drag it here',
    uploadPreviewPending: 'Creating preview…',
    uploadUploading: 'Uploading…',
    uploadReplace: 'Replace the file',
    uploadOpen: 'Open',
    uploadOpenName: 'Open {name}, in a new tab',
    uploadDownload: 'Download',
    uploadDownloadName: 'Download {name}',
    uploadRemoveName: 'Remove {name}',
    uploadRemoved: '{name} removed',
    uploadDone: 'Uploaded',
    uploadUnnamed: 'File',
    uploadRequired: 'Required',
    cancel: 'Cancel',
    close: 'Close',
    confirm: 'Confirm',
    dialogDiscardTitle: 'Discard changes?',
    dialogDiscardKeep: 'Keep editing',
    dialogDiscardConfirm: 'Discard',
    reset: 'Reset',
    moreActions: 'More actions',
    revealMore: 'Show more',
    hideMore: 'Show fewer',
    search: 'Search…',
    searchIn: 'Search {label}',
    nothingFound: 'Nothing found.',
    variants: 'variants',
    cropTitle: 'Crop image',
    cropZoomIn: 'Zoom in',
    cropZoomOut: 'Zoom out',
    cropRotateLeft: 'Rotate left',
    cropRotateRight: 'Rotate right',
    cropFlip: 'Flip horizontally',
    cropProcessing: 'Processing…',
    cropApply: 'Apply',
    cropLoadError: 'The image could not be loaded.',
    cropLoadErrorHint: 'Close the dialog and try again.',
    cropVariants: 'Variants',
    cropAspectRatio: 'Aspect ratio',
    cropRatioOnly: 'Only {ratio}',
    cropRatioFree: 'Free',
    cropVariantAuto: 'auto',
    cropVariantsStatus: '{set} of {total} set',
    cropVariantsPending: 'Not set: {names}. Each is cropped centred.',
    cropApplyAll: 'Apply {count} crops',
    cropUseOriginal: 'Use as is',
    cropUseOriginalHint: 'Keeps the whole picture, without turning or mirroring it.',
    appearanceTitle: 'Appearance',
    appearanceOpen: 'Appearance settings: {theme}',
    appearanceTheme: 'Theme',
    appearanceThemeText: 'The colour palette used across the whole application.',
    appearanceMode: 'Mode',
    appearanceModeText: 'Follow the system setting, or pin light or dark.',
    appearanceModeLight: 'Light',
    appearanceModeDark: 'Dark',
    appearanceModeSystem: 'System',
    appearanceDensity: 'Density',
    appearanceTableDensity: 'Table density',
    appearanceTableDensityText: 'How much room each table row takes.',
    appearancePageDensity: 'Page density',
    appearancePageDensityText: 'How tightly record and form pages are packed.',
    appearanceDensityTables: 'Tables',
    appearanceDensityPages: 'Pages',
    appearanceDensityComfortable: 'Comfortable',
    appearanceDensityNormal: 'Normal',
    appearanceDensityCompact: 'Compact',
    appearanceDensityDense: 'Dense',
    textLimitReached: 'Limit reached.',
    textLimitOver: 'Over the limit by {excess}. It cannot be saved like this.',
    clearSelection: 'Clear selection',
    loadingResults: 'Loading…',
    noMatches: 'No matches',
    createOption: 'Create “{term}”',
    entryLabel: 'Entry',
    entryPlaceholder: 'Find an entry…',
    typePlaceholder: 'Choose a type…',
    selectPlaceholder: 'Select…',
    selectUnavailable: 'Unavailable',
    timePickerHour: 'Hour',
    timePickerMinute: 'Minute',
    timePickerChoose: 'Choose a time',
    timePickerClear: 'Clear',
    timePickerDone: 'Done',
    colourPickerChoose: 'Choose a colour',
    colourPickerNone: 'No colour',
    colourPickerCustom: 'Custom colour',
    colourPickerMix: 'Mix your own',
    timeZoneDevice: 'On this device',
    timeZoneSearch: 'Search a city or an offset',
    timeZoneNow: 'currently {offset}',
    timeZonePlaceholder: 'Choose a time zone',
    timeZoneRegionAfrica: 'Africa',
    timeZoneRegionAmerica: 'America',
    timeZoneRegionAntarctica: 'Antarctica',
    timeZoneRegionArctic: 'Arctic',
    timeZoneRegionAsia: 'Asia',
    timeZoneRegionAtlantic: 'Atlantic',
    timeZoneRegionAustralia: 'Australia',
    timeZoneRegionEurope: 'Europe',
    timeZoneRegionIndian: 'Indian Ocean',
    timeZoneRegionPacific: 'Pacific',
    timeZoneRegionOther: 'Other',
    iconPickerChoose: 'Choose a symbol',
    iconPickerSearch: 'Search symbols',
    iconPickerCurrent: 'Currently chosen',
    iconPickerNone: 'No symbol',
    iconPickerGroupSport: 'Sport',
    iconPickerGroupEvents: 'Events',
    iconPickerGroupPlaces: 'Places',
    iconPickerGroupOffice: 'Office',
    iconPickerGroupPeople: 'People',
    iconPickerGroupAwards: 'Awards',
    iconPickerGroupCulture: 'Culture',
    iconPickerGroupFood: 'Food',
    iconPickerGroupNature: 'Nature',
    iconPickerGroupSymbols: 'Symbols',
    pinFieldGroup: 'Security code',
    pinFieldDigit: 'Digit {position} of {total}',
    pinFieldFilled: '{filled} of {total} digits entered',
    pinFieldRepeat: 'Repeat the PIN',
    pinFieldMatch: 'The PINs match',
    pinFieldMismatch: 'The PINs do not match. Enter it again.',
    addressFieldTitle: 'Address',
    addressFieldEmpty: 'No address yet',
    addressFieldEdit: 'Edit',
    addressFieldAdd: 'Add',
    addressFieldStreet: 'Street',
    addressFieldHouseNumber: 'Number',
    addressFieldPostalCode: 'Postcode',
    addressFieldCity: 'City',
    addressFieldCountry: 'Country',
    addressFieldSave: 'Save',
    addressFieldAddition: 'Additional line',
    editorToolbar: 'Formatting',
    editorBold: 'Bold',
    editorItalic: 'Italic',
    editorUnderline: 'Underline',
    editorBulletList: 'Bullet list',
    editorOrderedList: 'Numbered list',
    editorLink: 'Add a link',
    editorLinkTitle: 'Add a link',
    editorLinkHint: 'Applies to the selected text.',
    editorLinkField: 'Link target',
    editorLinkInvalid: 'This link target is not allowed.',
    editorLinkUnavailable: 'Links cannot be added here.',
    editorLinkCancel: 'Cancel',
    editorLinkConfirm: 'Add link',
    editorStrike: 'Strikethrough',
    editorCode: 'Inline code',
    editorHeading: 'Heading {level}',
    editorBlockquote: 'Quote',
    editorCodeBlock: 'Code block',
    editorClearFormatting: 'Remove formatting',
    multiSelectListLabel: 'Chosen',
    multiSelectListName: '{label}: {count}',
    multiSelectMore: '+{count} more',
    multiSelectShowMore: 'Show {count} more chosen',
    multiSelectShowFewer: 'Show fewer',
    multiSelectMaxReason: 'Up to {max}. Remove one to choose another.',
    multiSelectLimitReached: 'Limit reached',
    multiSelectAdded: '{label} added. {count} chosen.',
    multiSelectRemoved: '{label} removed. {count} chosen.',
    multiSelectUnfolded: 'All {count} chosen are shown. Backspace again removes {label}.',
    tagInputListLabel: 'Tags',
    tagInputRemove: 'Remove tag {tag}',
    tagInputAdded: 'Tag {tag} added',
    tagInputRemoved: 'Tag {tag} removed',
    tagInputDuplicate: '{tag} is already a tag.',
    tagInputPasted: '{added} tags added, {refused} refused',
    tagInputPasteDropped: '{count} more not read: one paste adds at most {max}.',
    tagInputCount: '{count} of {max} tags',
    tagInputSuggestionHint: 'Enter adds "{term}" as typed; ↓ picks a suggestion.',
    timelineToday: 'Today',
    timelineYesterday: 'Yesterday',
    timelineLoadMore: 'Load older activity',
    timelineMoreLoaded: '{count} more entries',
    timelineEmptyTitle: 'No activity yet',
    timelineEmptyText: 'Changes will be listed here.',
    timelineShowEntries: 'Show {count} entries',
    timelineShowEntriesOne: 'Show 1 entry',
    timelineHideEntries: 'Hide {count} entries',
    timelineHideEntriesOne: 'Hide 1 entry',
    statusDotSuccess: 'reachable',
    statusDotWarning: 'slow',
    statusDotDanger: 'down',
    statusDotNeutral: 'unknown',
    statusDotInfo: 'active',
    sortableListHandle: 'Reorder {label}, position {position} of {count}',
    sortableListInstructions:
        'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.',
    sortableListFixed: '{label}, fixed in place',
    sortableListPickedUp: '{label} picked up, position {position} of {count}.',
    sortableListMoved: 'Position {position} of {count}.',
    sortableListDropped: '{label} dropped at position {position} of {count}.',
    sortableListCancelled: 'Cancelled. {label} is back at position {position} of {count}.',
    sortableListRemoved: '{label} was removed.',
    sortableListMoveUp: 'Move {label} up',
    sortableListMoveDown: 'Move {label} down',
    sortableListHintMove: 'move',
    sortableListHintDrop: 'drop',
    sortableListHintCancel: 'cancel',
    sortableListKeySpace: 'Space',
    boardCount: '{count} cards',
    boardCountLimit: '{count} cards, limit {limit}',
    boardOverLimit: '{over} over the limit of {limit}',
    boardOverLimitMove: '{column} is over its limit of {limit}.',
    boardPickedUp: '{card} picked up, {column}, position {position} of {count}.',
    boardMovedTo: '{column}, position {position} of {count}.',
    boardDropped: '{card} dropped in {column}, position {position} of {count}.',
    boardCancelled: 'Cancelled. {card} is back in {column}.',
    boardRemoved: '{card} was removed.',
    boardRefused: '{card} was not moved: {reason}',
    boardRefusedLine: '{card} cannot go here: {reason}',
    boardCollapse: 'Collapse {column}',
    boardCollapsed: '{column}, {count}, collapsed',
    boardEmpty: 'No cards here yet.',
    boardInstructions:
        'Press Space to pick up. Arrow keys move. Space drops. Escape cancels. Enter opens.',
    boardHandle: 'Move {card}',
    repeatableRowsAdd: 'Add a row',
    repeatableRowsCount: '{count} of {max}',
    repeatableRowsAtLeast: ' (at least {min})',
    repeatableRowsRemove: 'Remove row {index}',
    repeatableRowsRemoveNamed: 'Remove row {index}: {label}',
    repeatableRowsAdded: 'Row {index} added',
    repeatableRowsRemoved: 'Row {index} removed',
    repeatableRowsRow: 'Row {index} of {count}',
    repeatableRowsFieldName: '{column}, row {index}',
    repeatableRowsReorder: 'Reorder row {index}',
    repeatableRowsEmpty: 'No rows yet.',
    repeatableRowsViewRows: 'Rows',
    repeatableRowsViewText: 'Text',
    repeatableRowsViewLabel: 'Edit {label} as',
    repeatableRowsTextName: '{label} as text',
    keyValueRowsKey: 'Name',
    keyValueRowsValue: 'Value',
    keyValueRowsLineError: 'Line {line}: a row needs a = between the name and the value.',
    formFieldOptional: '(optional)',
    durationFieldUnit: 'hours and minutes',
    durationFieldUnitShort: 'h',
    durationFieldReading: '= {duration} h',
    durationFieldRounded: 'Rounded up to the next {step} minutes (typed {typed}).',
    durationFieldAtMost: 'At most {max} h.',
    durationFieldAtLeast: 'At least {min} h.',
    durationFieldUnreadable: 'Type a duration such as 1:30, 1,5 or 90m.',
    moneyFieldNegative: 'The amount cannot be negative.',
    moneyFieldAtMost: 'At most {amount}.',
    moneyFieldAtLeast: 'At least {amount}.',
    moneyFieldUnreadable: 'Type an amount such as {example}.',
    proseTable: 'Table',
    proseCode: 'Code',
    editorMentionList: 'Suggestions',
    editorMentionHint: '↑ ↓ to choose · Enter to insert',
    editorMentionCount: '{count} suggestions',
    editorTable: 'Table',
    editorTableInsert: 'Insert table',
    editorTableInsertDefault: 'Insert table, {columns} by {rows}',
    editorTableSize: '{columns} by {rows}',
    editorTableRows: 'Rows',
    editorTableColumns: 'Columns',
    editorTableRowAbove: 'Insert row above',
    editorTableRowBelow: 'Insert row below',
    editorTableRowDelete: 'Delete row',
    editorTableColumnBefore: 'Insert column before',
    editorTableColumnAfter: 'Insert column after',
    editorTableColumnDelete: 'Delete column',
    editorTableHeaderRow: 'Header row',
    editorTableDelete: 'Delete table',
    editorUploadProgress: 'Uploading {name}',
    editorUploadFailed: '{name} could not be uploaded',
    editorUploadDone: 'Picture added',
    editorUploadFileDone: '{name} added',
    editorUploadCancel: 'Cancel the upload of {name}',
    editorUploadRetry: 'Try again',
    editorUploadRemove: 'Remove',
    codeEditorProblemsCount: 'Problems: {count}',
    codeEditorProblem: 'Line {line}, column {column}, {severity}: {message}',
    codeEditorError: 'error',
    codeEditorWarning: 'warning',
    codeEditorHint: 'hint',
    codeEditorTabHintShort: '{tab} indents · {esc} then {tab} leaves',
    codeEditorTabHint: 'Tab indents. Press Escape, then Tab, to leave the editor.',
    codeEditorProblemsMore: 'and {count} more',
    commentAttachments: 'Attachments',
    commentAttachmentName: '{name}, {size}',
    sectionNavLabel: 'On this page',
    sectionNavCurrent: 'On this page: {section}',
    saveBarLabel: 'Unsaved changes',
    saveBarSaving: 'Saving…',
    saveBarSaved: 'Saved',
    saveBarError: 'Could not save: {error}',
    saveBarSave: 'Save',
    saveBarSaveClose: 'Save and close',
    saveBarDiscard: 'Discard',
    saveBarRetry: 'Try again',
    cronFieldMinute: 'Minute',
    cronFieldHour: 'Hour',
    cronFieldDayOfMonth: 'Day of the month',
    cronFieldMonth: 'Month',
    cronFieldDayOfWeek: 'Day of the week',
    cronEveryMinute: 'every minute',
    cronEveryMinutes: 'every {count} minutes',
    cronHourlyAt: 'every hour at :{minute}',
    cronAt: 'at {time}',
    cronEveryDay: 'every day',
    cronMonthDays: 'on day {days} of the month',
    cronDayOfMonth: '{day}',
    cronDaysOr: '{days} or {weekdays}',
    cronDayRange: '{from} to {to}',
    cronSentenceAt: '{days} {time}',
    cronSentenceEvery: '{days}, {time}',
    cronInMonths: '{schedule}, in {months}',
    cronFieldByField:
        'minute {minute}, hour {hour}, day of the month {day}, month {month}, day of the week {weekday}',
    cronAny: 'any',
    cronErrorEmpty: 'Enter a schedule.',
    cronErrorFieldCount:
        'A schedule has five fields: minute, hour, day of the month, month and day of the week. This one has {count}.',
    cronErrorInvalid: '{field}: {value} cannot be read.',
    cronErrorOutOfRange: '{field}: {value} is outside {min} to {max}.',
    cronErrorBadStep: '{field}: the step {value} must be from 1 to {max}.',
    cronErrorBadRange: '{field}: the range {value} runs backwards.',
    cronErrorUnknownName: '{field}: {value} is not a name this field knows.',
    cronErrorUnknownMacro: '{value} is not a known shorthand.',
    cronErrorSeconds: 'Seconds are not supported: use five fields.',
    cronErrorYear: 'A year field is not supported: use five fields.',
    cronErrorLast: '{field}: L (the last day) is not supported.',
    cronErrorWeekday: '{field}: W (the nearest weekday) is not supported.',
    cronErrorNth: '{field}: # (the nth weekday) is not supported.',
    cronErrorAny: '{field}: ? is not supported; use *.',
    cronErrorReboot: '@reboot is not supported: it names no time.',
    cronErrorNeverRuns: 'This schedule never runs: none of its months has day {value}.',
    cronFieldBuilder: 'Open the schedule builder',
    cronFieldBuilderTitle: 'Set the schedule',
    cronPresetGroup: 'Kind of schedule',
    cronPresetMinutely: 'Every minute',
    cronPresetHourly: 'Hourly',
    cronPresetDaily: 'Daily',
    cronPresetWeekly: 'Weekly',
    cronPresetMonthly: 'Monthly',
    cronPresetCustom: 'Custom',
    cronBuilderAtMinute: 'At minute',
    cronBuilderAt: 'at',
    cronBuilderOn: 'On',
    cronBuilderOnDay: 'On day',
    cronBuilderRange: '{min} to {max}',
    cronBuilderExpression: 'Expression',
    cronBuilderNoDay: 'Choose at least one day.',
    cronFieldApply: 'Apply',
    cronFieldNextRuns: 'Next runs ({zone})',
    cronFieldNoRuns: 'No run in the next {years} years.',
});

/** Fills `{name}` placeholders in a label template; an unknown placeholder stays as written. */
export function formatLabel(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) =>
        Object.hasOwn(values, key) ? String(values[key]) : match,
    );
}

/** An explicit \`undefined\` must not win over a default: it would render as the text "undefined". */
function withoutUndefined(labels: Partial<UiLabels>): Partial<UiLabels> {
    return Object.fromEntries(
        Object.entries(labels).filter(([, value]) => value !== undefined),
    ) as Partial<UiLabels>;
}

/**
 * The defaults with the given overrides laid over them. Only the given keys are replaced, and a
 * key whose value is `undefined` is ignored. A component package wraps this in its own
 * framework's provider and reader; the merge itself is framework-free.
 */
export function mergeUiLabels(overrides: Partial<UiLabels>): UiLabels {
    return { ...DEFAULT_UI_LABELS, ...withoutUndefined(overrides) };
}
