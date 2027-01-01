import { describe, expect, it } from 'vitest';
import de from './catalogues/de.json';
import en from './catalogues/en.json';
import fr from './catalogues/fr.json';
import nl from './catalogues/nl.json';
import pl from './catalogues/pl.json';
import ro from './catalogues/ro.json';
import { DEFAULT_UI_LABELS, type UiLabels } from './labels';
import { CHART_LABELS } from './labels/chart';

const german: Record<string, string> = de;
const english: Record<string, string> = en;
const polish: Record<string, string> = pl;
const french: Record<string, string> = fr;
const dutch: Record<string, string> = nl;
const romanian: Record<string, string> = ro;

/**
 * Keys whose German and English wording genuinely coincide. Every entry needs a reason:
 * this list is how an untranslated key would otherwise hide, so it stays short and
 * explained.
 */
const SAME_IN_BOTH_LANGUAGES: Record<string, string> = {
    ipFieldDetailBroadcast:
        'The broadcast address is called Broadcast in German network tools too.',
    ipFieldScopeMulticast: 'Multicast is the German word for it too.',
    editorLink: 'Link is the German word for it too, as this catalogue’s other link labels use it',
    ganttChartQuarter: 'A quarter is written Q and its number before the year in German too.',
    timelineRowsWindow: "A row's window is two times and an en dash, in every language.",
    timelineRowsWindowDays:
        "A row's window over two days is each day and time and an en dash, in every language.",
    timelineRowsDayTime: 'A time with its day is the day and the time, in every language.',
    pointMapMarker:
        "A marker's name is the point's label, a comma and its status, in every language.",
    treeNavLoadFailedReason:
        "A failed tree folder said with the caller's words is the name, a colon and the words.",
    availabilityGridOnDay:
        'A cell entry with its day is the day, a colon and the entry, in every language.',
    idleTimerMinutes: 'The unit abbreviation "min" is the same in German and English.',
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    jsonViewerModeFilter: 'The switch\'s side "Filter" is the same word in German and English.',
    proseCode: 'A scrolling code block is named "Code", the same word in German and English.',
    idleTimerSeconds: 'The unit symbol "s" is the same in German and English.',
    appearanceModeSystem: 'The option "System" is the same word in German and in English.',
    appearanceDensityNormal: 'The density step "Normal" is the same word in German and English.',
    timePickerMinute: 'The column heading "Minute" is the same word in German and English.',
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in German and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in German and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in German and English.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in German and English.',
    datePlaceholderTime: 'The time placeholder "HH:MM" is the same notation in German and English.',
    lineChartReadout:
        'The readout line is only its two placeholders and a colon in both languages.',
    lineChartReadoutRange:
        'A readout row with a range is only its three placeholders and a comma in both languages.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    pieChartSlice:
        "A pie slice's name is only its three placeholders, a colon and a comma in both languages.",
    treemapTile:
        "A treemap tile's name is only its three placeholders, a colon and a comma in both languages.",
    radarChartAxis:
        "A radar axis's name is only its two placeholders and a colon in both languages.",
    scatterChartPoint:
        "A scatter point's reading is only its three placeholders, a colon and a comma in both languages.",
    scatterChartPointSize:
        "A bubble's reading is only its four placeholders, a colon and commas in both languages.",
    scatterChartPointName:
        "A scatter point's heading is only its two placeholders and a middle dot in both languages.",
    scatterChartPointSpoken:
        "A scatter point's spoken name is only its two placeholders and a comma in both languages.",
    scatterChartSizeRange:
        "A size key's range is only its two placeholders and a middle dot in both languages.",
    heatmapDay: "A heatmap day's name is only its two placeholders and a colon in both languages.",
    funnelStepName:
        "A funnel step's name is only its two placeholders and a colon in both languages.",
    heatmapCell:
        "A heatmap cell's name is only its three placeholders, a comma and a colon in both languages.",
    heatmapCellHeading:
        "A heatmap cell's readout heading is only its two placeholders and a comma in both languages.",
    sankeyFlowLink:
        "A sankey node's link in its flows is only its two placeholders and a space in both languages.",
    sankeyStatus:
        "A sankey's status line is only its two placeholders and a colon in both languages.",
    sankeyOtherNode:
        'A sankey node folded into Other is only its two placeholders and brackets in both languages.',
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    boxPlotMedian: 'The readout\'s "Median" is the same word in German and English.',
    progressBarAnnounce:
        "A progress bar's announcement is only its two placeholders and a colon in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    repeatableRowsViewText: 'The view switch\'s "Text" is the same word in German and English.',
    keyValueRowsKey: 'The column heading "Name" is the same word in German and English.',
    formFieldOptional: 'The word "(optional)" is spelled the same in German and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    messageReaderCc: 'The recipient list\'s term "Cc" is the same in German and English mail.',
    messageReaderBcc: 'The recipient list\'s term "Bcc" is the same in German and English mail.',
    filterBarFold: 'The button word "Filter" is the same word in German and English.',
    cronFieldMinute: 'The field name "Minute" is the same word in German and English.',
    cronSentenceAt: 'The sentence is only its day and time clauses in both languages.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    availabilityGridMore:
        "A crowded day's counter is only a plus sign and its count in both languages.",
    availabilityGridDayList:
        "A day list's name is only a person's name and the day, joined by a comma.",
    availabilityGridDayMarked:
        "A marked day's words are the day's own words, a full stop and the marks' labels.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in German as in English.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    chatListAuthor:
        "A preview's author part is only its placeholder and a colon in both languages.",
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    chatArrivedOne: 'An arrival is only its two placeholders and a colon in both languages.',
    durationFieldSecondsReading:
        'A reading in seconds mode is only an equals sign and the duration, whose units it carries.',
};

/**
 * Keys whose Polish and English wording genuinely coincide, under the same rule as the German list
 * above: a reason each, because this is where an untranslated key would hide.
 */
const SAME_IN_POLISH_AND_ENGLISH: Record<string, string> = {
    ipFieldScopeMulticast: 'Multicast is the Polish term too.',
    editorLink: 'Link is the Polish word for it too, as this catalogue’s other link labels use it',
    timelineRowsWindow: "A row's window is two times and an en dash, in every language.",
    timelineRowsWindowDays:
        "A row's window over two days is each day and time and an en dash, in every language.",
    timelineRowsDayTime: 'A time with its day is the day and the time, in every language.',
    pointMapMarker:
        "A marker's name is the point's label, a comma and its status, in every language.",
    treeNavLoadFailedReason:
        "A failed tree folder said with the caller's words is the name, a colon and the words.",
    availabilityGridOnDay:
        'A cell entry with its day is the day, a colon and the entry, in every language.',
    idleTimerMinutes: 'The unit abbreviation "min" is the same in Polish and English.',
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    idleTimerSeconds: 'The unit symbol "s" is the same in Polish and English.',
    datePlaceholderDay: 'The day placeholder "DD" is the same letters in Polish and English.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in Polish and English.',
    cropVariantAuto: 'A variant\'s "auto" is the word Polish interfaces use as well.',
    timeZoneRegionAustralia: 'The region "Australia" is spelled the same in Polish and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in Polish and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in Polish and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in Polish and English.',
    navMenu: 'The button word "Menu" is the same word in Polish and English.',
    chatListAuthor:
        "A preview's author part is only its placeholder and a colon in both languages.",
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    chatArrivedOne: 'An arrival is only its two placeholders and a colon in both languages.',
    lineChartReadout:
        'The readout line is only its two placeholders and a colon in both languages.',
    lineChartReadoutRange:
        'A readout row with a range is only its three placeholders and a comma in both languages.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    pieChartSlice:
        "A pie slice's name is only its three placeholders, a colon and a comma in both languages.",
    treemapTile:
        "A treemap tile's name is only its three placeholders, a colon and a comma in both languages.",
    radarChartAxis:
        "A radar axis's name is only its two placeholders and a colon in both languages.",
    scatterChartPoint:
        "A scatter point's reading is only its three placeholders, a colon and a comma in both languages.",
    scatterChartPointSize:
        "A bubble's reading is only its four placeholders, a colon and commas in both languages.",
    scatterChartPointName:
        "A scatter point's heading is only its two placeholders and a middle dot in both languages.",
    scatterChartPointSpoken:
        "A scatter point's spoken name is only its two placeholders and a comma in both languages.",
    scatterChartSizeRange:
        "A size key's range is only its two placeholders and a middle dot in both languages.",
    heatmapDay: "A heatmap day's name is only its two placeholders and a colon in both languages.",
    funnelStepName:
        "A funnel step's name is only its two placeholders and a colon in both languages.",
    heatmapCell:
        "A heatmap cell's name is only its three placeholders, a comma and a colon in both languages.",
    heatmapCellHeading:
        "A heatmap cell's readout heading is only its two placeholders and a comma in both languages.",
    sankeyFlowLink:
        "A sankey node's link in its flows is only its two placeholders and a space in both languages.",
    sankeyStatus:
        "A sankey's status line is only its two placeholders and a colon in both languages.",
    sankeyOtherNode:
        'A sankey node folded into Other is only its two placeholders and brackets in both languages.',
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    progressBarAnnounce:
        "A progress bar's announcement is only its two placeholders and a colon in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    cronSentenceAt: 'The sentence is only its day and time clauses in both languages.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    availabilityGridMore:
        "A crowded day's counter is only a plus sign and its count in both languages.",
    availabilityGridDayList:
        "A day list's name is only a person's name and the day, joined by a comma.",
    availabilityGridDayMarked:
        "A marked day's words are the day's own words, a full stop and the marks' labels.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in Polish as in English.',
    durationFieldSecondsReading:
        'A reading in seconds mode is only an equals sign and the duration, whose units it carries.',
};

// Polish values that are the German one as well. A value that is also the English one is left
// to the list above, because it is a notation every language shares rather than a German word.
const SAME_IN_POLISH_AND_GERMAN: Record<string, string> = {
    timeZoneRegionEurope: 'The region "Europa" is spelled the same in Polish and German.',
    iconPickerGroupSymbols: 'The group heading "Symbole" is the plural in Polish and in German.',
    scatterChartPointHead: 'The table head "Punkt" is the same word in Polish and German.',
    cronDayOfMonth: 'A day of the month is an ordinal, a number and a full stop, in both.',
};

/**
 * Keys whose French and English wording genuinely coincide, under the same rule as the lists
 * above: a reason each, because this is where an untranslated key would hide. French sets a narrow
 * no-break space before a colon, so a template of placeholders round a colon is not on it.
 */
const SAME_IN_FRENCH_AND_ENGLISH: Record<string, string> = {
    ipFieldScopeDocumentation: '"Documentation" is the same word in French and English.',
    sankeyOtherNode:
        'A sankey node folded into Other is only its two placeholders and brackets in both languages.',
    scatterChartPointHead: 'The table head "Point" is the same word in French and English.',
    scatterChartPointName:
        "A scatter point's heading is only its two placeholders and a middle dot in both languages.",
    scatterChartPointSpoken:
        "A scatter point's spoken name is only its two placeholders and a comma in both languages.",
    scatterChartSizeRange:
        "A size key's range is only its two placeholders and a middle dot in both languages.",
    timelineRowsWindow: "A row's window is two times and an en dash, in every language.",
    timelineRowsWindowDays:
        "A row's window over two days is each day and time and an en dash, in every language.",
    timelineRowsDayTime: 'A time with its day is the day and the time, in every language.',
    pointMapMarker:
        "A marker's name is the point's label, a comma and its status, in every language.",
    idleTimerMinutes: 'The unit abbreviation "min" is the same in French and English.',
    idleTimerSeconds: 'The unit symbol "s" is the same in French and English.',
    pagerPages: 'The navigation\'s name "Pages" is the same word in French and English.',
    pagerPageButton: 'A page button\'s "Page {page}" is the same word in French and English.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in French and English.',
    datePlaceholderTime: 'The time placeholder "HH:MM" is the same notation in French and English.',
    appearanceMode: 'The setting\'s name "Mode" is the same word in French and English.',
    appearanceDensityPages: 'The density axis "Pages" is the same word in French and English.',
    appearanceDensityDense: 'The density step "Dense" is the same word in French and English.',
    timePickerMinute: 'The column heading "Minute" is the same word in French and English.',
    timeZoneRegionEurope: 'The region "Europe" is spelled the same in French and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in French and English.',
    iconPickerGroupCulture: 'The group heading "Culture" is the same word in French and English.',
    iconPickerGroupNature: 'The group heading "Nature" is the same word in French and English.',
    editorMentionList: 'The list\'s name "Suggestions" is the same word in French and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    tableActions: 'The column heading "Actions" is the same word in French and English.',
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in French and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in French and English.',
    notificationsName: 'The bell\'s name "Notifications" is the same word in French and English.',
    navMenu: 'The button word "Menu" is the same word in French and English.',
    stackedBarChartTotal: 'The stacked chart\'s "Total" is the same word in French and English.',
    pieChartTotal: 'A pie chart\'s "Total" is the same word in French and English.',
    waterfallTotal: 'A waterfall\'s "Total" is the same word in French and English.',
    heatmapCellHeading:
        "A heatmap cell's readout heading is only its two placeholders and a comma in both languages.",
    sankeyFlowLink:
        "A sankey node's link in its flows is only its two placeholders and a space in both languages.",
    lineChartReadoutRange:
        'A readout row with a range is only its three placeholders and a comma in both languages.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    calendarViewAgenda: 'The view "Agenda" is the same word in French and English.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    durationFieldUnitShort: 'The unit symbol "h" is the same in French and English.',
    durationFieldReading: 'A duration\'s reading is an equals sign, the hours and the unit "h".',
    proseCode: 'A scrolling code block is named "Code", the same word in French and English.',
    cronFieldMinute: 'The field name "Minute" is the same word in French and English.',
    cronDayOfMonth: 'A day of the month is its bare number in French, as in English.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    cronBuilderExpression: 'The field "Expression" is the same word in French and English.',
    recurrenceDates: 'The list\'s heading "Dates" is the same word in French and English.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    availabilityGridMore:
        "A crowded day's counter is only a plus sign and its count in both languages.",
    availabilityGridDayList:
        "A day list's name is only a person's name and the day, joined by a comma.",
    availabilityGridDayMarked:
        "A marked day's words are the day's own words, a full stop and the marks' labels.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in French as in English.',
    locationFieldLatitude: 'The field "Latitude" is the same word in French and English.',
    locationFieldLongitude: 'The field "Longitude" is the same word in French and English.',
    messageReaderCc: 'The recipient list\'s term "Cc" is the same in French and English mail.',
    chatListOthers: 'The heading "Conversations" is the same word in French and English.',
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    workflowBuilderMessage: "An end step's message setting is the same noun in French.",
    workflowBuilderUnitMinutes: "A duration's unit, minutes, is the same plural noun in French.",
    durationFieldSecondsReading:
        'A reading in seconds mode is only an equals sign and the duration, whose units it carries.',
};

/**
 * Keys whose Dutch and English wording genuinely coincide, under the same rule as the lists
 * above: a reason each, because this is where an untranslated key would hide.
 */
const SAME_IN_DUTCH_AND_ENGLISH: Record<string, string> = {
    ipFieldDetailBroadcast: 'The broadcast address is called Broadcast in Dutch network tools too.',
    ipFieldScopeLinkLocal: 'Link-local is the Dutch term too.',
    ipFieldScopeMulticast: 'Multicast is the Dutch term too.',
    editorLink: 'Link is the Dutch word for it too, as this catalogue’s other link labels use it',
    sankeyNodeIn: 'A sink is its name and its flow "in", the same word in Dutch.',
    ganttChartWeek: 'A week is "week" and its number in Dutch too.',
    timelineRowsWindow: "A row's window is two times and an en dash, in every language.",
    timelineRowsWindowDays:
        "A row's window over two days is each day and time and an en dash, in every language.",
    timelineRowsDayTime: 'A time with its day is the day and the time, in every language.',
    pointMapMarker:
        "A marker's name is the point's label, a comma and its status, in every language.",
    idleTimerMinutes: 'The unit abbreviation "min" is the same in Dutch and English.',
    idleTimerSeconds: 'The unit symbol "s" is the same in Dutch and English.',
    datePlaceholderDay: 'The day placeholder "DD" stands for "dag", the same letters in Dutch.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in Dutch and English.',
    appearanceDensityCompact: 'The density step "Compact" is the same word in Dutch and English.',
    timeZoneRegionAntarctica: 'The region "Antarctica" is spelled the same in Dutch and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in Dutch and English.',
    addressFieldPostalCode: 'The field "Postcode" is the Dutch word, which British English shares.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in Dutch and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in Dutch and English.',
    navMenu: 'The button word "Menu" is the same word in Dutch and English.',
    lineChartReadout:
        'The readout line is only its two placeholders and a colon in both languages.',
    lineChartReadoutRange:
        'A readout row with a range is only its three placeholders and a comma in both languages.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    pieChartSlice:
        "A pie slice's name is only its three placeholders, a colon and a comma in both languages.",
    treemapTile:
        "A treemap tile's name is only its three placeholders, a colon and a comma in both languages.",
    radarChartAxis:
        "A radar axis's name is only its two placeholders and a colon in both languages.",
    scatterChartPoint:
        "A scatter point's reading is only its three placeholders, a colon and a comma in both languages.",
    scatterChartPointSize:
        "A bubble's reading is only its four placeholders, a colon and commas in both languages.",
    scatterChartPointName:
        "A scatter point's heading is only its two placeholders and a middle dot in both languages.",
    scatterChartPointSpoken:
        "A scatter point's spoken name is only its two placeholders and a comma in both languages.",
    scatterChartSizeRange:
        "A size key's range is only its two placeholders and a middle dot in both languages.",
    heatmapDay: "A heatmap day's name is only its two placeholders and a colon in both languages.",
    funnelStepName:
        "A funnel step's name is only its two placeholders and a colon in both languages.",
    heatmapCell:
        "A heatmap cell's name is only its three placeholders, a comma and a colon in both languages.",
    heatmapCellHeading:
        "A heatmap cell's readout heading is only its two placeholders and a comma in both languages.",
    sankeyFlowLink:
        "A sankey node's link in its flows is only its two placeholders and a space in both languages.",
    sankeyStatus:
        "A sankey's status line is only its two placeholders and a colon in both languages.",
    sankeyOtherNode:
        'A sankey node folded into Other is only its two placeholders and brackets in both languages.',
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    progressBarAnnounce:
        "A progress bar's announcement is only its two placeholders and a colon in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    calendarViewWeekNumber: 'A week\'s number reads "Week {n}", the same word in Dutch.',
    calendarViewWeek: 'The view "Week" is the same word in Dutch and English.',
    calendarViewAgenda: 'The view "Agenda" is the same word in Dutch and English.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    filterBarFold: 'The button word "Filter" is the same word in Dutch and English.',
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    tagInputListLabel: 'The list\'s name "Tags" is the word Dutch interfaces use as well.',
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    proseCode: 'A scrolling code block is named "Code", the same word in Dutch and English.',
    cronDayOfMonth: 'A day of the month is its bare number in Dutch, as in English.',
    cronSentenceAt: 'The sentence is only its day and time clauses in both languages.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    cronInMonths: 'The months clause is "{schedule}, in {months}", "in" the same word in Dutch.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    availabilityGridMore:
        "A crowded day's counter is only a plus sign and its count in both languages.",
    availabilityGridDayList:
        "A day list's name is only a person's name and the day, joined by a comma.",
    availabilityGridDayMarked:
        "A marked day's words are the day's own words, a full stop and the marks' labels.",
    frameListDetailDetails: 'The pane\'s name "Details" is the same word in Dutch and English.',
    treeNavLoadFailedReason:
        "A failed tree folder said with the caller's words is the name, a colon and the words.",
    dataTableDragCount: 'The drag chip\'s "Items" is the word Dutch interfaces use as well.',
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in Dutch as in English.',
    messageReaderCc: 'The recipient list\'s term "Cc" is the same in Dutch and English mail.',
    messageReaderBcc: 'The recipient list\'s term "Bcc" is the same in Dutch and English mail.',
    availabilityGridOnDay:
        'A cell entry with its day is the day, a colon and the entry, in every language.',
    availabilityGridLater: 'The button word "Later" is the same word in Dutch and English.',
    chatListAuthor: "A preview's author is only the placeholder and a colon in both languages.",
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    chatArrivedOne: 'A new message is only its author, a colon and its text in both languages.',
    ruleBuilderIs: 'The operator "is" between a field and its value is the same word in Dutch.',
    durationFieldSecondsReading:
        'A reading in seconds mode is only an equals sign and the duration, whose units it carries.',
};

/**
 * Keys whose Romanian and English wording genuinely coincide, under the same rule as the lists
 * above: a reason each, because this is where an untranslated key would hide.
 */
const SAME_IN_ROMANIAN_AND_ENGLISH: Record<string, string> = {
    ipFieldScopePublic: '"Public" is the same word in Romanian and English.',
    ipFieldScopeLinkLocal: 'Link-local is the Romanian term too.',
    ipFieldScopeMulticast: 'Multicast is the Romanian term too.',
    editorLink:
        'Link is the Romanian word for it too, as this catalogue’s other link labels use it',
    availabilityGridDayContinued:
        'A continued entry is written "cont." in Romanian too, short for "continuare".',
    timelineRowsWindow: "A row's window is two times and an en dash, in every language.",
    timelineRowsWindowDays:
        "A row's window over two days is each day and time and an en dash, in every language.",
    timelineRowsDayTime: 'A time with its day is the day and the time, in every language.',
    pointMapMarker:
        "A marker's name is the point's label, a comma and its status, in every language.",
    idleTimerMinutes: 'The unit abbreviation "min" is the same in Romanian and English.',
    idleTimerSeconds: 'The unit symbol "s" is the same in Romanian and English.',
    dateCalendar: 'The button\'s name "Calendar" is the same word in Romanian and English.',
    datePlaceholderTime: 'The time placeholder "HH:MM" is the notation Romanian uses as well.',
    appearanceDensityNormal: 'The density step "Normal" is the same word in Romanian and English.',
    appearanceDensityCompact:
        'The density step "Compact" is the same word in Romanian and English.',
    timeZoneRegionAfrica: 'The region "Africa" is spelled the same in Romanian and English.',
    timeZoneRegionAmerica: 'The region "America" is spelled the same in Romanian and English.',
    timeZoneRegionAntarctica:
        'The region "Antarctica" is spelled the same in Romanian and English.',
    timeZoneRegionAsia: 'The region "Asia" is spelled the same in Romanian and English.',
    timeZoneRegionAtlantic: 'The region "Atlantic" is spelled the same in Romanian and English.',
    timeZoneRegionAustralia: 'The region "Australia" is spelled the same in Romanian and English.',
    timeZoneRegionPacific: 'The region "Pacific" is spelled the same in Romanian and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in Romanian and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in Romanian and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in Romanian and English.',
    lineChartReadout:
        'The readout line is only its two placeholders and a colon in both languages.',
    lineChartReadoutRange:
        'A readout row with a range is only its three placeholders and a comma in both languages.',
    stackedBarChartTotal: 'The stacked chart\'s "Total" is the same word in Romanian and English.',
    pieChartTotal: 'A pie chart\'s "Total" is the same word in Romanian and English.',
    waterfallTotal: 'A waterfall\'s "Total" is the same word in Romanian and English.',
    waterfallTotalName:
        'A total step\'s name is its label and "total" with the figure, the bare noun the other names take.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    pieChartSlice:
        "A pie slice's name is only its three placeholders, a colon and a comma in both languages.",
    treemapTile:
        "A treemap tile's name is only its three placeholders, a colon and a comma in both languages.",
    radarChartAxis:
        "A radar axis's name is only its two placeholders and a colon in both languages.",
    scatterChartPoint:
        "A scatter point's reading is only its three placeholders, a colon and a comma in both languages.",
    scatterChartPointSize:
        "A bubble's reading is only its four placeholders, a colon and commas in both languages.",
    scatterChartPointName:
        "A scatter point's heading is only its two placeholders and a middle dot in both languages.",
    scatterChartPointSpoken:
        "A scatter point's spoken name is only its two placeholders and a comma in both languages.",
    scatterChartSizeRange:
        "A size key's range is only its two placeholders and a middle dot in both languages.",
    heatmapDay: "A heatmap day's name is only its two placeholders and a colon in both languages.",
    funnelStepName:
        "A funnel step's name is only its two placeholders and a colon in both languages.",
    heatmapCell:
        "A heatmap cell's name is only its three placeholders, a comma and a colon in both languages.",
    heatmapCellHeading:
        "A heatmap cell's readout heading is only its two placeholders and a comma in both languages.",
    sankeyFlowLink:
        "A sankey node's link in its flows is only its two placeholders and a space in both languages.",
    sankeyStatus:
        "A sankey's status line is only its two placeholders and a colon in both languages.",
    sankeyOtherNode:
        'A sankey node folded into Other is only its two placeholders and brackets in both languages.',
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    progressBarAnnounce:
        "A progress bar's announcement is only its two placeholders and a colon in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    repeatableRowsViewText: 'The view switch\'s "Text" is the same word in Romanian and English.',
    durationFieldUnitShort: 'The unit symbol "h" is the one Romanian uses for hours as well.',
    durationFieldReading: 'A duration\'s reading is an equals sign, the hours and the unit "h".',
    cronDayOfMonth: 'A day of the month is its bare number in Romanian, as in English.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    availabilityGridMore:
        "A crowded day's counter is only a plus sign and its count in both languages.",
    availabilityGridDayList:
        "A day list's name is only a person's name and the day, joined by a comma.",
    availabilityGridDayMarked:
        "A marked day's words are the day's own words, a full stop and the marks' labels.",
    treeNavLoadFailedReason:
        "A failed tree folder said with the caller's words is the name, a colon and the words.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in Romanian as in English.',
    messageReaderCc: 'The recipient list\'s term "Cc" is the same in Romanian and English mail.',
    messageReaderBcc: 'The recipient list\'s term "Bcc" is the same in Romanian and English mail.',
    availabilityGridOnDay:
        'A cell entry with its day is the day, a colon and the entry, in every language.',
    chatListAuthor: "A preview's author is only the placeholder and a colon in both languages.",
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    chatArrivedOne: 'A new message is only its author, a colon and its text in both languages.',
    durationFieldSecondsReading:
        'A reading in seconds mode is only an equals sign and the duration, whose units it carries.',
};

/**
 * The placeholders that carry a quantity. The label contract has no plural forms (ADR 0035's
 * amendment of 2026-12-17), so a word that follows a quantity has to read right after every
 * number. Dutch takes the singular at 1 only; Romanian takes it at 1, the plural from 2 to 19,
 * and the plural with "de" from 20 ("20 de fișiere"), so a noun after a count is wrong somewhere
 * in both. An index or a position ("Rij {index}", "positie {position}") follows its noun and is
 * not on the list.
 */
const QUANTITIES = [
    'count',
    'total',
    'shown',
    'filled',
    'set',
    'free',
    'busy',
    'tentative',
    'hidden',
    'over',
    'max',
    'min',
    'excess',
    'removed',
    'added',
    'refused',
    'seconds',
    'step',
    'accuracy',
    'size',
    'width',
    'height',
    'columns',
    'rows',
    'limit',
    'years',
];

/** The words a quantity may stand before, because none of them changes with the number. */
const WORDS_AFTER_A_QUANTITY: Record<string, Record<string, string>> = {
    nl: {
        van: 'The preposition of "{position} van {count}" does not change with the number.',
        tot: 'The preposition of "{min} tot {max}" does not change with the number.',
        op: 'The preposition of "Nog {count} op {day}" does not change with the number.',
        bij: 'The preposition of "{columns} bij {rows}" does not change with the number.',
        per: 'The preposition of "{size} per pagina" does not change with the number.',
        in: 'The particle of "voer … {max} in" does not change with the number.',
        toe: 'The particle of "voegt maximaal {max} toe" does not change with the number.',
        liggen: 'The verb of "tussen 1 en {max} liggen" agrees with its subject, not the number.',
        tonen: 'The verb of "Nog {count} tonen" does not change with the number.',
        laden: 'The verb of "Nog {count} laden" does not change with the number.',
        meer: '"+{count} meer" reads for one and for many: "meer" has no plural.',
        keer: '"{count} keer" reads for one and for many: "keer" after a number has no plural.',
        s: 'A unit symbol does not change with the number.',
        min: 'A unit symbol does not change with the number.',
        u: 'A unit symbol does not change with the number.',
        m: 'A unit symbol does not change with the number.',
    },
    ro: {
        din: 'The preposition of "{position} din {count}" does not change with the number.',
        la: 'The preposition of "de la {min} la {max}" does not change with the number.',
        pe: 'The preposition of "{size} pe pagină" does not change with the number.',
        s: 'A unit symbol does not change with the number, and takes no "de" from 20.',
        min: 'A unit symbol does not change with the number, and takes no "de" from 20.',
        h: 'A unit symbol does not change with the number, and takes no "de" from 20.',
        m: 'A unit symbol does not change with the number, and takes no "de" from 20.',
    },
};

const CATALOGUES: Record<string, Record<string, string>> = {
    de: german,
    en: english,
    fr: french,
    nl: dutch,
    pl: polish,
    ro: romanian,
};

const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('label catalogues', () => {
    it('covers every contract key in every language', () => {
        const keys = Object.keys(DEFAULT_UI_LABELS).sort();
        for (const [lang, catalogue] of Object.entries(CATALOGUES)) {
            expect(Object.keys(catalogue).sort(), lang).toEqual(keys);
        }
    });

    it('addresses the German reader impersonally, never with an informal "du"', () => {
        // Pronouns match in any case; imperatives only as written, so "Schließen" (an
        // infinitive label) and "Suche" (a noun) are not caught.
        const pronouns = /(?<![\p{L}])(du|dich|dir|dein\w*|euch|euer\w*)(?![\p{L}])/iu;
        const imperatives =
            /(?<![\p{L}])(Gib|Drücke|Füge|Zeige|Schließe|Versuche|Wähle|Klicke|Tippe|Öffne|Entferne|Bearbeite|Lösche|Verwende|Prüfe)(?![\p{L}])/u;
        const informal = Object.entries(german)
            .filter(([, text]) => pronouns.test(text) || imperatives.test(text))
            .map(([key]) => key);
        expect(informal).toEqual([]);
    });

    it('words the German chat labels without naming the reader', () => {
        expect(german.chatListYou).toBe('Ich: ');
        expect(german.chatReaction).toBe('{emoji}, {count}. Eigene Reaktion hinzufügen');
        expect(german.chatOwnFailed).toBe('Die eigene Nachricht wurde nicht gesendet.');
    });

    it('asks for the PIN again in the singular, as every language does', () => {
        expect(english.pinFieldMismatch).toBe('The PINs do not match. Enter the PIN again.');
    });

    it("lists every translation's keys in the English catalogue's order", () => {
        for (const catalogue of [german, french, dutch, polish, romanian]) {
            expect(Object.keys(catalogue)).toEqual(Object.keys(english));
        }
    });

    it('leaves no English string in the German catalogue', () => {
        for (const key of Object.keys(de)) {
            if (key in SAME_IN_BOTH_LANGUAGES) continue;
            expect(german[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no English string in the Polish catalogue', () => {
        for (const key of Object.keys(pl)) {
            if (key in SAME_IN_POLISH_AND_ENGLISH) continue;
            expect(polish[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no English string in the French catalogue', () => {
        for (const key of Object.keys(fr)) {
            if (key in SAME_IN_FRENCH_AND_ENGLISH) continue;
            expect(french[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no English string in the Dutch catalogue', () => {
        for (const key of Object.keys(nl)) {
            if (key in SAME_IN_DUTCH_AND_ENGLISH) continue;
            expect(dutch[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no English string in the Romanian catalogue', () => {
        for (const key of Object.keys(ro)) {
            if (key in SAME_IN_ROMANIAN_AND_ENGLISH) continue;
            expect(romanian[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no German string in the Polish catalogue', () => {
        for (const key of Object.keys(pl)) {
            if (key in SAME_IN_POLISH_AND_GERMAN) continue;
            if (polish[key] === english[key]) continue;
            expect(polish[key], key).not.toBe(german[key]);
        }
    });

    it('gives every allow-set entry a reason and keeps it free of stale keys', () => {
        for (const [key, reason] of Object.entries(SAME_IN_BOTH_LANGUAGES)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(german[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_POLISH_AND_ENGLISH)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(polish[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_FRENCH_AND_ENGLISH)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(french[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_DUTCH_AND_ENGLISH)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(dutch[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_ROMANIAN_AND_ENGLISH)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(romanian[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_POLISH_AND_GERMAN)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(polish[key], `${key} really coincides`).toBe(german[key]);
            expect(polish[key], `${key} is not an English notation`).not.toBe(english[key]);
        }
    });

    it('mirrors the English defaults exactly', () => {
        expect(en).toEqual(DEFAULT_UI_LABELS);
    });

    it('keeps the same placeholders in every language', () => {
        for (const key of Object.keys(DEFAULT_UI_LABELS) as (keyof UiLabels)[]) {
            expect(placeholders(german[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
            expect(placeholders(polish[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
            expect(placeholders(french[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
            expect(placeholders(dutch[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
            expect(placeholders(romanian[key] ?? ''), key).toEqual(
                placeholders(english[key] ?? ''),
            );
        }
    });

    it("words a select's resting text in both languages", () => {
        expect((en as Record<string, string>).selectPlaceholder).toBe('Select…');
        expect((de as Record<string, string>).selectPlaceholder).toBe('Auswählen…');
    });

    it('keeps the spaces a component joins a label by', () => {
        // `stepperDone` ("Done: ") and `repeatableRowsAtLeast` (" (at least {min})") are put
        // straight beside other text, so a translation keeps the English edges exactly.
        const edges = (text: string) => [/^\s*/.exec(text)?.[0], /\s*$/.exec(text)?.[0]];
        for (const catalogue of [dutch, romanian]) {
            for (const key of Object.keys(english)) {
                expect(edges(catalogue[key] ?? ''), key).toEqual(edges(english[key] ?? ''));
            }
        }
    });

    it('has no empty string in any catalogue', () => {
        for (const catalogue of Object.values(CATALOGUES)) {
            for (const [key, value] of Object.entries(catalogue)) {
                expect(value.trim(), key).not.toBe('');
            }
        }
    });
});

describe('the line chart summary', () => {
    it('reads with one series as with many in German, where the noun would have to agree', () => {
        // "1 Reihen" is wrong German: the count follows a colon, which reads for one and many.
        expect(german.lineChartSummary).toBe('{start} bis {end}, Reihen: {count}');
    });

    it('reads with one series as with many in Polish, where the noun has three forms', () => {
        // Polish bends the noun for 1, for 2 to 4 and for 5 and more: a colon reads for all three.
        expect(polish.lineChartSummary).toBe('od {start} do {end}, serie: {count}');
    });

    it('reads with one series as with many in French, where 0 and 1 take the singular', () => {
        // "1 séries" is wrong French: the count follows a colon, which reads for one and many.
        expect(french.lineChartSummary).toBe('{start} – {end}, séries\u202f: {count}');
    });

    it('reads with one series as with many in Dutch and in Romanian', () => {
        // "1 reeksen" is wrong Dutch, and Romanian would need "1 serie", "2 serii", "20 de serii".
        expect(dutch.lineChartSummary).toBe('{start} tot {end}, reeksen: {count}');
        expect(romanian.lineChartSummary).toBe('{start} – {end}, serii: {count}');
    });

    it('appends the range clause to the summary in every language, never in front of it', () => {
        // The clause follows the summary it extends, so a reader hears the window first.
        for (const [lang, catalogue] of Object.entries(CATALOGUES)) {
            expect(catalogue.lineChartSummaryRange!.startsWith('{summary}'), lang).toBe(true);
        }
        expect(german.lineChartSummaryRange).toBe(
            '{summary}; ein Bereich wird für {series} gezeigt',
        );
    });
});

describe("the stacked chart's total", () => {
    it("words the stacked chart's total in every catalogue", () => {
        expect(CHART_LABELS.stackedBarChartTotal).toBe('Total');
        expect(german.stackedBarChartTotal).toBe('Summe');
        expect(polish.stackedBarChartTotal).toBe('Suma');
        expect(french.stackedBarChartTotal).toBe('Total');
        expect(dutch.stackedBarChartTotal).toBe('Totaal');
        expect(romanian.stackedBarChartTotal).toBe('Total');
    });
});

describe("the avatar group's summary", () => {
    it('reads with one more person as with many in English, where "more" needs no plural', () => {
        expect(english.avatarGroupSummary).toBe('{names} and {count} more');
    });

    it('reads with one more person as with many in German, where the noun would have to agree', () => {
        // "und 1 weitere" is wrong German for one person: the count follows a colon instead.
        expect(german.avatarGroupSummary).toBe('{names} und weitere: {count}');
    });

    it('reads with one more person as with many in Polish, where the noun has three forms', () => {
        expect(polish.avatarGroupSummary).toBe('{names} i pozostali: {count}');
    });

    it('reads with one more person as with many in French, where "de plus" needs no plural', () => {
        expect(french.avatarGroupSummary).toBe('{names} et {count} de plus');
    });

    it('reads with one more person as with many in Dutch and in Romanian, the count last', () => {
        expect(dutch.avatarGroupSummary).toBe('{names} en nog {count}');
        expect(romanian.avatarGroupSummary).toBe('{names} și încă {count}');
    });
});

/**
 * The words in a catalogue that follow a quantity and would change with its number: a word after
 * the placeholder, past spaces and closing brackets ("({count}) bestanden" is caught), that the
 * language does not allow, and any word after "meer", which is allowed only as the last word
 * ("+{count} meer items" says "1 meer items").
 *
 * Its limits, on purpose: a word BEFORE a quantity is not read, so a verb that agrees with the
 * count ("Er zijn {count}", "Mai sunt {count}") passes. Telling it from a verb that agrees with its
 * own subject ("Het maximum is {max}") needs a parser, not a list. And of the allowed words only
 * "meer" is read for a word after it: the others are prepositions, particles and units, and the
 * word after them belongs to the next phrase ("{position} van {count} in {column}").
 */
function countProblems(lang: string, catalogue: Record<string, string>): string[] {
    const allowed = WORDS_AFTER_A_QUANTITY[lang] ?? {};
    const quantity = new RegExp(
        `\\{(?:${QUANTITIES.join('|')})\\}[\\s)\\]]+(\\p{L}+)(?:\\s+(\\p{L}+))?`,
        'gu',
    );
    const problems: string[] = [];
    for (const [key, value] of Object.entries(catalogue)) {
        for (const [, word = '', next] of value.matchAll(quantity)) {
            if (!(word in allowed)) problems.push(`${lang} ${key}: "${word}" after a quantity`);
            else if (word === 'meer' && next) problems.push(`${lang} ${key}: "meer ${next}"`);
        }
    }
    return problems;
}

describe('Dutch and Romanian counts', () => {
    it('never puts a word that changes with the number after a quantity', () => {
        expect(countProblems('nl', dutch)).toEqual([]);
        expect(countProblems('ro', romanian)).toEqual([]);
    });

    it('gives every word allowed after a quantity a reason', () => {
        for (const words of Object.values(WORDS_AFTER_A_QUANTITY)) {
            for (const [word, reason] of Object.entries(words)) {
                expect(reason.length, `${word} has a reason`).toBeGreaterThan(20);
            }
        }
    });

    it('catches a noun after a count, so the check is known to work', () => {
        expect(countProblems('ro', { a: '{count} fișiere' })).toEqual([
            'ro a: "fișiere" after a quantity',
        ]);
        expect(countProblems('nl', { a: '{count} resultaten' })).toHaveLength(1);
        expect(countProblems('nl', { a: '({count}) bestanden' })).toHaveLength(1);
        expect(countProblems('ro', { a: '{count}) fișiere' })).toHaveLength(1);
        expect(countProblems('nl', { a: '+{count} meer items' })).toEqual(['nl a: "meer items"']);
        expect(countProblems('nl', { a: 'Kaarten: {limit} kaarten' })).toHaveLength(1);
        expect(countProblems('ro', { a: 'Ani: {years} ani' })).toHaveLength(1);
        expect(countProblems('nl', { a: '+{count} meer', b: '{shown} van {total}' })).toEqual([]);
        expect(countProblems('ro', { a: 'Fișiere: {count}', b: '({count})' })).toEqual([]);
    });
});

describe('French typography', () => {
    it('sets a narrow no-break space before a colon, a semicolon, a question and an exclamation mark', () => {
        for (const [key, value] of Object.entries(french)) {
            // A colon inside a notation (`HH:MM`, `1:30`) follows no space and is left alone.
            expect(value, key).not.toMatch(/[ \u00a0][:;?!]/);
            expect(value.replace(/\{\w+\}/g, 'x'), key).not.toMatch(/[\p{L}\d)\]»…][;?!]/u);
            expect(value, key).not.toMatch(/[\p{L})}»]:(?:\s|$)/u);
        }
    });

    it('quotes with guillemets and a narrow no-break space inside them', () => {
        for (const [key, value] of Object.entries(french)) {
            expect(value, key).not.toMatch(/["“”]/);
            expect(value, key).not.toMatch(/«(?!\u202f)|(?<!\u202f)»/);
        }
    });
});

describe('Dutch typography', () => {
    it('quotes with curly double quotes and writes the apostrophe curly', () => {
        for (const [key, value] of Object.entries(dutch)) {
            expect(value, key).not.toMatch(/["„«»']/);
        }
    });

    it('sets no space before a colon, a semicolon, a question or an exclamation mark', () => {
        for (const [key, value] of Object.entries(dutch)) {
            // The cron field's token `?` stands alone between spaces and is not punctuation.
            expect(value.replaceAll(' ? ', ' '), key).not.toMatch(/[ \u00a0\u202f][:;?!]/);
        }
    });
});

describe('Romanian typography', () => {
    it('writes ș and ț with a comma below, never with a cedilla', () => {
        for (const [key, value] of Object.entries(romanian)) {
            // U+015E, U+015F, U+0162 and U+0163 are the cedilla forms, wrong in Romanian.
            expect(value, key).not.toMatch(/[\u015e\u015f\u0162\u0163]/);
        }
        expect(Object.values(romanian).join('')).toMatch(/[\u0219\u021b]/);
    });

    it('quotes with „…”', () => {
        for (const [key, value] of Object.entries(romanian)) {
            expect(value, key).not.toMatch(/["“«»]/);
            expect(value.split('„').length, key).toBe(value.split('”').length);
        }
    });

    it('sets no space before a colon, a semicolon, a question or an exclamation mark', () => {
        for (const [key, value] of Object.entries(romanian)) {
            // The cron field's token `?` stands alone between spaces and is not punctuation.
            expect(value.replaceAll(' ? ', ' '), key).not.toMatch(/[ \u00a0\u202f][:;?!]/);
        }
    });
});
