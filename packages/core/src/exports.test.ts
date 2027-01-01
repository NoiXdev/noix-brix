import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
    CRON_FIELD_LABELS,
    DATE_PICKER_LABELS,
    DATE_TIME_PICKER_LABELS,
    type CronDescribeLabels,
    type CronErrorLabels,
    type CronFieldNameLabels,
    type DateInvalidLabels,
    type DatePlaceholderLabels,
    type DateTimePlaceholderLabels,
} from './index';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
    exports: Record<string, string>;
    peerDependencies?: Record<string, string>;
    peerDependenciesMeta?: Record<string, { optional?: boolean }>;
};

describe('package exports', () => {
    it('points every subpath at a file that exists', () => {
        for (const [subpath, target] of Object.entries(manifest.exports)) {
            const probe = target.includes('*') ? target.replace('*', 'de') : target;
            expect(existsSync(resolve(root, probe)), subpath).toBe(true);
        }
    });

    it('offers the label shapes the date and cron helpers name, from the barrel', () => {
        // Type-level: a signature in the reference names no type a consumer cannot import.
        const cron: [CronFieldNameLabels, CronDescribeLabels, CronErrorLabels] = [
            CRON_FIELD_LABELS,
            CRON_FIELD_LABELS,
            CRON_FIELD_LABELS,
        ];
        const date: [DatePlaceholderLabels, DateInvalidLabels, DateTimePlaceholderLabels] = [
            DATE_PICKER_LABELS,
            DATE_PICKER_LABELS,
            DATE_TIME_PICKER_LABELS,
        ];
        expect(cron).toHaveLength(3);
        expect(date).toHaveLength(3);
    });

    it('offers the appearance entry and the catalogues beside the barrel', () => {
        expect(manifest.exports['./appearance']).toBe('./src/appearance/appearance.ts');
        expect(manifest.exports['./catalogues/*.json']).toBe('./src/catalogues/*.json');
    });

    it.each([
        'de/toast.json',
        'pl/toast.json',
        'pl.json',
        'fr/toast.json',
        'fr.json',
        'nl/toast.json',
        'nl.json',
        'ro/toast.json',
        'ro.json',
    ])('reaches the catalogue %s through the catalogues pattern', (path) => {
        // Resolved by the package's own name, so through its `exports` map: a subpath the map
        // does not reach throws rather than resolving to the file beside it.
        const resolved = createRequire(import.meta.url).resolve(
            `@noix-dev/brix-core/catalogues/${path}`,
        );
        expect(resolved).toBe(resolve(root, `src/catalogues/${path}`));
    });

    it('offers the content width helpers from the barrel and the appearance entry', async () => {
        for (const entry of [await import('./index'), await import('./appearance/appearance')]) {
            expect(typeof entry.applyContentWidth).toBe('function');
            expect(typeof entry.initContentWidth).toBe('function');
            expect(typeof entry.readContentWidth).toBe('function');
            expect(typeof entry.asContentWidth).toBe('function');
        }
    });

    it('offers the reachability store and the document hold from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.createReachability).toBe('function');
        expect(typeof barrel.blockDocument).toBe('function');
    });

    it('offers the stored text container’s enhancement from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.enhanceProse).toBe('function');
        expect(typeof barrel.enhanceProseTable).toBe('function');
    });

    it('offers the panel arrow-key helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.panelFocusables).toBe('function');
        expect(typeof barrel.movePanelFocus).toBe('function');
    });

    it("offers the PIN field's character sets from the barrel", async () => {
        const barrel = await import('./index');
        expect(typeof barrel.filterPinFieldText).toBe('function');
        expect(typeof barrel.pinFieldCharacterPattern).toBe('function');
    });

    it('offers the cron helpers from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'parseCron',
            'checkCronField',
            'nextCronRuns',
            'describeCron',
            'describeCronError',
            'cronFieldName',
            'formatCronRun',
            'cronPresetOf',
            'cronFromPreset',
            'cronValidity',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.CRON_FIELD_RANGES).toHaveLength(5);
        expect(barrel.CRON_PRESET_KINDS).toHaveLength(6);
        expect(barrel.CRON_SEARCH_YEARS).toBe(8);
        expect(barrel.CRON_PREVIEW_MAX).toBe(20);
    });

    it('offers the time zone helpers from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'zoneLabel',
            'zoneRegion',
            'zoneOffset',
            'deviceTimeZone',
            'allTimeZones',
            'timeZoneOptions',
            'matchTimeZone',
            'sameTimeZone',
            'listedTimeZone',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        // The zone family resolves its language as the date families do: no resolver of its own.
        expect((barrel as Record<string, unknown>).timeZoneLocale).toBeUndefined();
    });

    it('offers the option list helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.matchesOption).toBe('function');
        expect(typeof barrel.optionSections).toBe('function');
    });

    it('offers the dialog focus rule from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.dialogFocusTarget).toBe('function');
        expect(typeof barrel.focusDialogTarget).toBe('function');
    });

    it('offers the data table helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.defaultVisibleKeys).toBe('function');
        expect(typeof barrel.isRowActivationTarget).toBe('function');
        expect(typeof barrel.rowKeyAction).toBe('function');
        expect(typeof barrel.headSelection).toBe('function');
        expect(typeof barrel.withRowSelected).toBe('function');
        expect(typeof barrel.withPageSelected).toBe('function');
        expect(typeof barrel.nextSort).toBe('function');
        expect(typeof barrel.orderedColumns).toBe('function');
        expect(typeof barrel.opensRowMenu).toBe('function');
        expect(typeof barrel.rowMenuPoint).toBe('function');
        expect(typeof barrel.holdKeyContextmenu).toBe('function');
        expect(typeof barrel.rowPanelId).toBe('function');
        expect(typeof barrel.treeRows).toBe('function');
        expect(typeof barrel.treeKeyAction).toBe('function');
        expect(typeof barrel.pageButtons).toBe('function');
        expect(typeof barrel.isRowDraggable).toBe('function');
        expect(typeof barrel.dragKeys).toBe('function');
        expect(typeof barrel.defaultDragItems).toBe('function');
        expect(typeof barrel.withRangeSelected).toBe('function');
        expect(typeof barrel.virtualWindow).toBe('function');
        expect(typeof barrel.scrollTopFor).toBe('function');
        expect(typeof barrel.pageRows).toBe('function');
        expect(typeof barrel.reachesEnd).toBe('function');
        expect(typeof barrel.virtualRowCount).toBe('function');
        expect(typeof barrel.frozenWidthsReady).toBe('function');
        expect(typeof barrel.refocusKeyAfterLeave).toBe('function');
        expect(typeof barrel.placeholderSpan).toBe('function');
        expect(barrel.VIRTUAL_OVERSCAN).toBe(8);
    });

    it('offers the pointer drag engine from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.createPointerDrag).toBe('function');
        expect(typeof barrel.dragCopyOf).toBe('function');
    });

    it('offers the native drag payload and its readers from the barrel', async () => {
        const barrel = await import('./index');
        expect(barrel.DRAG_ITEMS_TYPE).toBe('application/x-brix-items+json');
        expect(barrel.DRAG_WATCHDOG_MS).toBe(1000);
        for (const name of [
            'writeDragItems',
            'dragHasItems',
            'dragHasFiles',
            'readDragItems',
            'dragItemCount',
            'claimDrop',
            'claimedDrop',
            'dragRefusesAll',
            'trackDragPresence',
            'readDroppedFiles',
            'matchesAccept',
            'pickFiles',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
    });

    it('offers the reorder helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.moveItem).toBe('function');
        expect(typeof barrel.reorderTarget).toBe('function');
        expect(typeof barrel.reorderKeyAction).toBe('function');
        expect(typeof barrel.boardTarget).toBe('function');
        expect(typeof barrel.placeCarried).toBe('function');
        expect(typeof barrel.carryPlaceOf).toBe('function');
        expect(typeof barrel.carryPlaceOfTarget).toBe('function');
        expect(typeof barrel.carryEscapeGuard).toBe('function');
        expect(typeof barrel.isHeldCarryKey).toBe('function');
        expect(typeof barrel.groupPlaces).toBe('function');
        expect(typeof barrel.nearestGroupPlace).toBe('function');
        expect(typeof barrel.groupTarget).toBe('function');
        expect(typeof barrel.reconcileDrafts).toBe('function');
        expect(typeof barrel.sameRow).toBe('function');
    });

    it('offers the dashboard grid layout rules from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'readingOrder',
            'sizeLimits',
            'clampSize',
            'normaliseLayout',
            'moveTo',
            'resizeTo',
            'pushedCount',
            'firstFreePlace',
            'cellAt',
            'dashboardKeyAction',
            'dashboardMoveTarget',
            'dashboardResizeTarget',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
    });

    it('offers the focus-return hand-over from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.holdFocusReturn).toBe('function');
        expect(typeof barrel.takeFocusReturn).toBe('function');
        expect(typeof barrel.returnFocusTo).toBe('function');
    });

    it('offers the tile grid rules from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'tileSections',
            'tileColumns',
            'tileLines',
            'tileKeyAction',
            'tileWindow',
            'tileScrollTop',
            'tilePageLines',
            'toggleTile',
            'extendTiles',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        expect(barrel.TILE_GRID_GAP).toBe(12);
        expect(barrel.TILE_GRID_LABELS.tableSelectRowNamed).toBe('Select {row}');
    });

    it('offers the selection bar rules from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'actionsThatFit',
            'dockedActions',
            'tabBarInset',
            'selectAllWords',
            'collectionStop',
            'setFocusSuccessor',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        expect(barrel.SELECTION_BAR_LABELS.selectionBarLabel).toBe('Selection');
    });

    it('offers the rules of a stack of panels from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'panelStackLayout',
            'panelStackOrder',
            'panelStackNext',
            'createPanelStackSession',
            'moveContent',
            'readContentPlace',
            'restoreContentScroll',
            'restoreContentFocus',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        expect(barrel.PANEL_STACK_METRICS.panel).toBe(380);
    });

    it('offers the file type helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.fileTypeLabel).toBe('function');
        expect(typeof barrel.fileIsImage).toBe('function');
    });

    it('offers the in-page section rule from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.currentSection).toBe('function');
        expect(typeof barrel.sectionInView).toBe('function');
        expect(typeof barrel.followSection).toBe('function');
        expect(typeof barrel.scrolledToEnd).toBe('function');
        expect(typeof barrel.frameBarHeight).toBe('function');
        expect(typeof barrel.customPropertyPixels).toBe('function');
        expect(barrel.SECTION_LINE_SLACK).toBe(4);
    });

    it('offers the icon group remapping from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.remapIconGroups).toBe('function');
    });

    it('offers the palette helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.spellHex).toBe('function');
        expect(typeof barrel.resolvePalette).toBe('function');
    });

    it('offers the address part list from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.addressParts).toBe('function');
    });

    it('offers the clipboard helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.writeToClipboard).toBe('function');
        expect(typeof barrel.copyShortcutKeys).toBe('function');
        expect(typeof barrel.selectElementText).toBe('function');
    });

    it('offers the crop pixel rectangle and the ratio reader from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.toPixelRect).toBe('function');
        expect(typeof barrel.parseAspectRatio).toBe('function');
    });

    it('offers the time axis helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.timeTicks).toBe('function');
        expect(typeof barrel.formatTimeTick).toBe('function');
        expect(typeof barrel.formatTimePoint).toBe('function');
        expect(typeof barrel.isolatedPoints).toBe('function');
        expect(typeof barrel.nearestIndex).toBe('function');
        expect(typeof barrel.formatTimeTicks).toBe('function');
        expect(typeof barrel.formatTimeWindow).toBe('function');
        expect(typeof barrel.spansDays).toBe('function');
        expect(typeof barrel.timeWindow).toBe('function');
        expect(typeof barrel.thresholdRange).toBe('function');
    });

    it("offers a segmented bar's share helpers from the barrel", async () => {
        const barrel = await import('./index');
        expect(typeof barrel.segmentShares).toBe('function');
        expect(typeof barrel.formatShare).toBe('function');
    });

    it("offers the charts' shared folding and mark keys from the barrel", async () => {
        const barrel = await import('./index');
        expect(typeof barrel.foldOther).toBe('function');
        expect(typeof barrel.chartMarkKey).toBe('function');
        expect(barrel.CHART_SERIES_COLOURS).toBe(5);
    });

    it("offers the pie chart's layout and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of ['pieChartLayout', 'pieSlicePath', 'pieSliceLift', 'pieReadoutAnchor']) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.PIE_CHART_LABELS)).toHaveLength(18);
    });

    it("offers the treemap's and the sunburst's layout, keys and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'shareTree',
            'shareTreeShown',
            'squarify',
            'treemapTiles',
            'treemapTileWords',
            'sunburstArcs',
            'sunburstCentreFit',
            'shareKeyAction',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.TREEMAP_CHART_LABELS)).toHaveLength(20);
    });

    it("offers the radar chart's layout, the series shapes and the labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'radarChartLayout',
            'radarPoints',
            'radarScaleTop',
            'seriesShape',
            'seriesShapePath',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.SERIES_SHAPES).toHaveLength(5);
        expect(Object.keys(barrel.RADAR_CHART_LABELS)).toHaveLength(13);
    });

    it("offers the scatter chart's key walk and bubble radius from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of ['bubbleRadius', 'scatterKeyAction', 'scatterOrder']) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.SCATTER_BUBBLE_RADIUS).toBe(20);
        expect(barrel.CHART_LABELS.scatterChartPoint).toBe('{label}: {x}, {y}');
    });

    it("offers the heatmaps' layout, keys and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'heatmapSteps',
            'heatmapStep',
            'heatmapStepRange',
            'calendarHeatmapWeeks',
            'matrixHeatmapCells',
            'matrixHeatmapLabelEvery',
            'heatmapKeyAction',
            'calendarHeatmapKeyAction',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.HEATMAP_LABELS)).toHaveLength(18);
    });

    it("offers the sankey's layout, keys and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of ['sankeyLayout', 'sankeyKeyAction']) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.SANKEY_CHART_WIDTH).toBe(640);
        expect(Object.keys(barrel.SANKEY_CHART_LABELS)).toHaveLength(23);
        expect(barrel.SANKEY_CHART_LABELS.chartOther).toBe(barrel.PIE_CHART_LABELS.chartOther);
    });

    it("offers the bar charts' scale and keys, the distributions' figures and labels", async () => {
        const barrel = await import('./index');
        for (const name of [
            'roundStep',
            'chartValueScale',
            'wrapLabel',
            'chartListKey',
            'boxSummary',
            'histogramBins',
            'boxPlotLayout',
            'orderedSummary',
            'histogramLayout',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.DISTRIBUTION_CHART_LABELS)).toHaveLength(23);
    });

    it("offers the funnel's rows, layout and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of ['funnelRows', 'funnelChartLayout']) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect('FUNNEL_RING_OFFSET' in barrel).toBe(false);
        expect(Object.keys(barrel.FUNNEL_CHART_LABELS)).toHaveLength(16);
    });

    it("offers the waterfall's bars, layout, sign, glyph and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'waterfallBars',
            'waterfallChartLayout',
            'waterfallSign',
            'waterfallGlyph',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.WATERFALL_RING_OFFSET).toBe(3);
        expect(Object.keys(barrel.WATERFALL_CHART_LABELS)).toHaveLength(17);
    });

    it("offers the meter's shares, leading options, reading and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of ['leadingIndexes', 'meterShares', 'readMeter']) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.METER_LABELS).sort()).toEqual(['meterLeading', 'meterValueText']);
    });

    it('offers the calendar grid maths from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'addDays',
            'calendarAgenda',
            'calendarDate',
            'calendarDayPieces',
            'calendarEventName',
            'calendarEventTime',
            'calendarIsAllDay',
            'calendarLocale',
            'calendarPieceTime',
            'calendarText',
            'calendarMonth',
            'calendarRange',
            'calendarStep',
            'calendarWeek',
            'isoWeek',
            'zonedDay',
            'zonedMinutes',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
    });

    it("offers the recurrence field's rule helpers and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'parseRecurrence',
            'formatRecurrence',
            'describeRecurrence',
            'recurrencePresets',
            'recurrenceStartChoices',
            'recurrenceOffStart',
            'recurrenceStartDate',
            'recurrenceWeekdayName',
            'recurrencePositionWord',
            'formatRecurrenceDate',
            'followStart',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.RECURRENCE_INTERVAL_MAX).toBe(99);
        expect(barrel.RECURRENCE_COUNT_MAX).toBe(999);
        expect(Object.keys(barrel.RECURRENCE_FIELD_LABELS)).toContain('recurrenceNone');
    });

    it("offers the workflow builder's model, catalogue and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'applyWorkflowChange',
            'defineWorkflowCatalogue',
            'migrateWorkflow',
            'workflowRows',
            'workflowLayout',
            'workflowConnectors',
            'workflowProblems',
            'workflowScope',
            'workflowLoadReport',
            'workflowUndo',
            'workflowRedo',
            'workflowNudge',
            'workflowRefStep',
            'workflowTemplateRefs',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.WORKFLOW_VERSION).toBe(1);
        expect(Object.keys(barrel.WORKFLOW_BUILDER_LABELS)).toHaveLength(150);
    });

    it("offers the rule builder's model and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'ruleOperators',
            'ruleOperatorTakesValue',
            'ruleOperatorWord',
            'ruleWords',
            'ruleProblems',
            'addRule',
            'addRuleGroup',
            'removeRule',
            'updateRule',
            'setRuleMatch',
            'ruleFocusAfterRemove',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.RULE_BUILDER_MAX_DEPTH).toBe(3);
        expect(Object.keys(barrel.RULE_BUILDER_LABELS)).toHaveLength(26);
    });

    it("offers the month navigator's grid, keys and marks from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'addMonths',
            'calendarGridKey',
            'calendarMarks',
            'calendarMonthOf',
            'monthBand',
            'monthGrid',
            'readMonthMarks',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.MONTH_NAVIGATOR_LABELS)).toContain('monthNavigatorMarked');
    });

    it("offers the recipient type's rules and the recipient field's labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'isRecipientAddress',
            'parseRecipients',
            'readRecipient',
            'recipientKey',
            'recipientLabel',
            'recipientTextIsOpen',
            'splitRecipientText',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.RECIPIENT_SEPARATORS).toEqual([',', ';']);
        expect(Object.keys(barrel.RECIPIENT_FIELD_LABELS)).toContain('recipientFieldAdd');
    });

    it("offers the message list's date, key, range and selection helpers and labels", async () => {
        const barrel = await import('./index');
        for (const name of [
            'formatMessageDate',
            'isAppendedList',
            'labelParts',
            'messageListKeyTarget',
            'messageRangeSelection',
            'messageRowName',
            'messageSelectionBar',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.MESSAGE_LIST_NARROW).toBe(400);
        expect(barrel.MESSAGE_LIST_SKELETON_ROWS).toBe(8);
        expect(Object.keys(barrel.MESSAGE_LIST_LABELS)).toHaveLength(20);
        expect(barrel.MESSAGE_LIST_LABELS.messageListSelected).toBe('{count} selected');
    });

    it("offers the availability grid's axis, moves, summary and labels", async () => {
        const barrel = await import('./index');
        for (const name of [
            'availabilityAxis',
            'availabilityDrag',
            'availabilityHourMarks',
            'availabilityInstant',
            'availabilityKeyMove',
            'availabilityPieces',
            'availabilityPlace',
            'availabilityRange',
            'availabilityRowEntries',
            'availabilityShift',
            'availabilitySnap',
            'availabilitySummary',
            'availabilityZoneName',
            'availabilitySlot',
            'availabilityConflicts',
            'availabilityDayColumns',
            'availabilityDays',
            'availabilityCellMove',
            'availabilityRunAxis',
            'availabilityDayAt',
            'availabilityRepeats',
            'availabilityZoneShortName',
            'availabilityDayEntryCap',
            'availabilityDayWidth',
            'availabilityDayLabelFits',
            'availabilityDayMarks',
            'availabilityDayMarkTone',
            'availabilityTwelveHour',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(Object.keys(barrel.AVAILABILITY_GRID_LABELS)).toHaveLength(66);
        expect(barrel.AVAILABILITY_GRID_LABELS.availabilityGridTime).toBe('Meeting time');
    });

    it("offers the timeline rows' times, lanes, moves and labels", async () => {
        const barrel = await import('./index');
        for (const name of [
            'timelineAxis',
            'timelineCarryKey',
            'timelineCarryStep',
            'timelineClamp',
            'timelineClock',
            'timelineDrag',
            'timelineFits',
            'timelineFocusKey',
            'timelineFocusMove',
            'timelineForm',
            'timelineFreeLane',
            'timelineHourMarks',
            'timelineLanes',
            'timelineMixed',
            'timelineMinutes',
            'timelineRowPlace',
            'timelineRunAxis',
            'timelineRunSpan',
            'timelineShare',
            'timelineSnap',
            'timelineSpan',
            'timelineStep',
            'timelineWords',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.TIMELINE_ROWS_STEP).toBe(15);
        expect(Object.keys(barrel.TIMELINE_ROWS_LABELS)).toHaveLength(19);
        expect(barrel.TIMELINE_ROWS_LABELS.timelineRowsHintRow).toBe('row');
    });

    it("offers the message reader's mail pass, frame document, folds and labels", async () => {
        const barrel = await import('./index');
        for (const name of [
            'attachMessageFrame',
            'foldRecipients',
            'formatMessageHeaderDate',
            'handleMessageLinkPress',
            'isSelfAddress',
            'measureMessageFrame',
            'messageBaseStyle',
            'messageFrameDocument',
            'messageFrameEnvironment',
            'messageFrameLook',
            'messageFrameNavigated',
            'messageFrameTampered',
            'messageFramePolicy',
            'messageLinkRoute',
            'nextFrameHeight',
            'prepareMessageMail',
            'readMessageRoles',
            'readThemeLightRule',
            'resolveMessageScheme',
            'splitMessageActions',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.MESSAGE_HEADER_NARROW).toBe(480);
        expect(barrel.MESSAGE_HEADER_COLLAPSE_AFTER).toBe(3);
        expect(barrel.MESSAGE_HEADER_VISIBLE_ACTIONS).toBe(5);
        expect(barrel.MESSAGE_FRAME_LOOP_LIMIT).toBe(3);
        expect(barrel.MESSAGE_FRAME_MAX_HEIGHT).toBe(20000);
        expect(barrel.MESSAGE_RECIPIENT_LISTS).toEqual(['to', 'cc', 'bcc']);
        expect(barrel.MESSAGE_FRAME_ROLES).toHaveLength(7);
        expect(Object.keys(barrel.MESSAGE_PAPER_ROLES)).toEqual([...barrel.MESSAGE_FRAME_ROLES]);
        expect(Object.keys(barrel.MESSAGE_READER_LABELS)).toHaveLength(19);
        expect(barrel.MESSAGE_READER_LABELS.messageReaderMore).toBe('and {count} more');
    });

    it("offers the chat family's grouping, formatters, names, announcer and labels", async () => {
        const barrel = await import('./index');
        for (const name of [
            'captureChatAnchor',
            'chatArrivalSentence',
            'chatAtBottom',
            'chatBodyTabStops',
            'chatConversationName',
            'chatCountText',
            'chatCut',
            'chatDayKey',
            'chatGroups',
            'chatListChange',
            'chatMessageDescription',
            'chatPlainText',
            'chatPreview',
            'chatReactionName',
            'chatRefocus',
            'chatStateShown',
            'chatStateText',
            'chatTime',
            'chatTypingText',
            'createChatAnnouncer',
            'formatChatClock',
            'formatChatDay',
            'formatChatRowTime',
            'restoreChatAnchor',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.CHAT_FOLLOW_THRESHOLD).toBe(24);
        expect(barrel.CHAT_GROUP_WITHIN).toBe(5);
        expect(barrel.CHAT_BURST_MS).toBe(1000);
        expect(barrel.CHAT_ANNOUNCE_LENGTH).toBe(140);
        expect(barrel.CHAT_COUNT_LIMIT).toBe(99);
        expect(Object.keys(barrel.CHAT_LABELS)).toHaveLength(76);
        expect(barrel.CHAT_LABELS.chatJumpNew).toBe('{count} new');
    });

    it("offers the tree navigation's rows, keys, sums and labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'treeNavAncestors',
            'treeNavCounts',
            'treeNavEntry',
            'treeNavKey',
            'treeNavTypeAhead',
            'treeNavVisible',
            'moveTreeNavRow',
            'treeNavCarryHome',
            'treeNavCarryKey',
            'treeNavCarryResolve',
            'treeNavCarryWords',
            'treeNavPointerPlace',
            'treeNavSubtree',
            'treeNavFailedKey',
            'treeNavFailedOf',
            'treeNavLoadNews',
            'treeNavLoadPhases',
            'treeNavLoadWords',
            'treeNavWithFailed',
        ]) {
            expect(typeof (barrel as Record<string, unknown>)[name], name).toBe('function');
        }
        expect(barrel.TREE_NAV_TYPEAHEAD_MS).toBe(500);
        expect(barrel.TREE_NAV_DRAG_OPEN_MS).toBe(700);
        expect(barrel.TREE_NAV_LOADING_SAY_MS).toBe(1000);
        expect(Object.keys(barrel.TREE_NAV_LABELS)).toEqual([
            'moreActions',
            'treeNavSum',
            'treeNavSectionSum',
            'treeNavMove',
            'treeNavPickedUpIn',
            'treeNavPickedUpTop',
            'treeNavMovedIn',
            'treeNavMovedTop',
            'treeNavDroppedIn',
            'treeNavDroppedTop',
            'treeNavCancelledIn',
            'treeNavCancelledTop',
            'treeNavRefused',
            'treeNavHintPlace',
            'treeNavHintInto',
            'treeNavHintOut',
            'treeNavHintCancel',
            'treeNavLoading',
            'treeNavLoaded',
            'treeNavEmpty',
            'treeNavLoadFailed',
            'treeNavLoadFailedReason',
            'treeNavLoadError',
            'treeNavRetry',
            'treeNavExpand',
            'treeNavCollapse',
            'sortableListHintDrop',
            'sortableListRemoved',
        ]);
    });

    it("offers the neutral tree move and the sortable tree's labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'moveTreeRow',
            'treeCarryHome',
            'treeCarryKey',
            'treeCarryResolve',
            'treeCarryWords',
            'treePointerPlace',
            'treeSubtree',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        // The tree navigation's shipped names are the same functions.
        expect(barrel.moveTreeNavRow).toBe(barrel.moveTreeRow);
        expect(barrel.treeNavCarryKey).toBe(barrel.treeCarryKey);
        expect(Object.keys(barrel.SORTABLE_TREE_LABELS)).toEqual([
            'sortableTree',
            'sortableTreeMoving',
            'sortableTreeHintInto',
            'sortableTreeEmpty',
            'treeNavMove',
            'treeNavPickedUpIn',
            'treeNavPickedUpTop',
            'treeNavMovedIn',
            'treeNavMovedTop',
            'treeNavDroppedIn',
            'treeNavDroppedTop',
            'treeNavCancelledIn',
            'treeNavCancelledTop',
            'treeNavRefused',
            'treeNavHintPlace',
            'treeNavHintOut',
            'treeNavHintCancel',
            'sortableListHintDrop',
            'sortableListKeySpace',
            'sortableListRemoved',
        ]);
        // The carry's words are the tree navigation's, one value each.
        expect(barrel.SORTABLE_TREE_LABELS.treeNavPickedUpIn).toBe(
            barrel.TREE_NAV_LABELS.treeNavPickedUpIn,
        );
    });

    it("offers the tree diagram's layout, its view and its labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'treeDiagramClampZoom',
            'treeDiagramDrawn',
            'treeDiagramFit',
            'treeDiagramInView',
            'treeDiagramLayout',
            'treeDiagramMarks',
            'treeDiagramMatches',
            'treeDiagramOpenTo',
            'treeDiagramPath',
            'treeDiagramPointerPlace',
            'treeDiagramReveal',
            'treeDiagramZoomAt',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        expect(barrel.TREE_DIAGRAM_CARD).toEqual({ width: 200, height: 64 });
        expect(barrel.TREE_DIAGRAM_PILL).toEqual({ width: 150, height: 32 });
        // The carry's words are the tree navigation's, and the zoom buttons' the location map's.
        expect(barrel.TREE_DIAGRAM_LABELS.treeNavPickedUpIn).toBe(
            barrel.TREE_NAV_LABELS.treeNavPickedUpIn,
        );
        expect(barrel.TREE_DIAGRAM_LABELS.locationMapZoomIn).toBe(
            barrel.LOCATION_MAP_LABELS.locationMapZoomIn,
        );
    });

    it("offers the Gantt chart's maths and its labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'ganttAddWorkDays',
            'ganttCarryKey',
            'ganttDatesChange',
            'ganttDatesStep',
            'ganttLeafGraph',
            'ganttLinkFloor',
            'ganttLinkPush',
            'ganttLinkTargets',
            'ganttLocked',
            'ganttLocks',
            'ganttLoop',
            'ganttMoveDates',
            'ganttPlaces',
            'ganttProgress',
            'ganttPush',
            'ganttRoute',
            'ganttSchedule',
            'ganttWords',
            'ganttWorkDays',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        expect(barrel.GANTT_SCALES).toEqual(['day', 'week', 'month', 'quarter']);
        expect(Object.keys(barrel.GANTT_CHART_LABELS)).toHaveLength(92);
        // The plan carry's words are the tree navigation's, one value each.
        expect(barrel.GANTT_CHART_LABELS.treeNavPickedUpIn).toBe(
            barrel.TREE_NAV_LABELS.treeNavPickedUpIn,
        );
    });

    it("offers the network graph's object, its layouts, its walks and its labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'graphAdjacency',
            'graphArrowDirection',
            'graphArrowPath',
            'graphCentres',
            'graphDraw',
            'graphDrawn',
            'graphFilter',
            'graphFit',
            'graphForceLayout',
            'graphGroupRole',
            'graphGroups',
            'graphLayeredLayout',
            'graphLayout',
            'graphLinkWidths',
            'graphLoadReport',
            'graphNearest',
            'graphNeighbours',
            'graphPath',
            'graphReadingOrder',
            'graphReportEmpty',
            'graphUsablePositions',
            'isGraphDocument',
            'applyGraphEdit',
            'emptyGraphHistory',
            'graphCarryStep',
            'graphFreeKey',
            'graphHistoryRecord',
            'graphInverseChange',
            'graphLinked',
            'graphRedo',
            'graphStoredPoint',
            'graphUndo',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
        expect(barrel.GRAPH_NODE).toEqual({ width: 150, height: 32 });
        expect(barrel.GRAPH_FORCE_LIMIT).toBe(500);
        expect(barrel.GRAPH_FORCE_DENSE).toBe(170);
        expect(Object.keys(barrel.NETWORK_GRAPH_LABELS)).toHaveLength(67);
        expect(barrel.GRAPH_HISTORY_LIMIT).toBe(50);
        expect(barrel.NETWORK_GRAPH_LABELS.cancel).toBe(barrel.DEFAULT_UI_LABELS.cancel);
        expect(barrel.NETWORK_GRAPH_LABELS.sortableListKeySpace).toBe(
            barrel.TREE_DIAGRAM_LABELS.sortableListKeySpace,
        );
        // The zoom plate's words are the location map's and the tree diagram's, the loading, empty,
        // table, "Other" and Try again words every chart kind's.
        expect(barrel.NETWORK_GRAPH_LABELS.chartLoading).toBe(barrel.PIE_CHART_LABELS.chartLoading);
        expect(barrel.NETWORK_GRAPH_LABELS.statTileRetry).toBe(
            barrel.STAT_TILE_LABELS.statTileRetry,
        );
        expect(barrel.NETWORK_GRAPH_LABELS.treeDiagramFit).toBe(
            barrel.TREE_DIAGRAM_LABELS.treeDiagramFit,
        );
        expect(barrel.NETWORK_GRAPH_LABELS.locationMapZoomIn).toBe(
            barrel.LOCATION_MAP_LABELS.locationMapZoomIn,
        );
    });

    it("offers the numeric keypad's forwarded-key rules, its claim and its labels from the barrel", async () => {
        const barrel = await import('./index');
        expect(typeof barrel.keypadKeyOf).toBe('function');
        expect(typeof barrel.claimHardwareKeys).toBe('function');
        expect(Object.keys(barrel.NUMERIC_KEYPAD_LABELS)).toEqual([
            'numericKeypadGroup',
            'numericKeypadBackspace',
            'numericKeypadSubmit',
            'numericKeypadMinimum',
            'numericKeypadCount',
        ]);
    });

    it("offers the coordinates' reading and writing and the location field's labels from the barrel", async () => {
        const barrel = await import('./index');
        for (const name of [
            'parseCoordinate',
            'parseCoordinatePair',
            'clampPrecision',
            'roundCoordinate',
            'roundTypedCoordinate',
            'formatCoordinate',
            'coordinateInRange',
            'holdableLocation',
            'locateErrorCode',
        ] as const) {
            expect(typeof barrel[name]).toBe('function');
        }
        expect(barrel.DEFAULT_COORDINATE_PRECISION).toBe(6);
        expect(Object.keys(barrel.LOCATION_FIELD_LABELS)).toEqual([
            'cancel',
            'locationFieldLatitude',
            'locationFieldLongitude',
            'locationFieldLatitudeShort',
            'locationFieldLongitudeShort',
            'locationFieldUnit',
            'locationFieldLatitudeRange',
            'locationFieldLongitudeRange',
            'locationFieldUnreadable',
            'locationFieldBoth',
            'locationFieldRounded',
            'locationFieldPasted',
            'locationFieldLocate',
            'locationFieldLocating',
            'locationFieldLocated',
            'locationFieldDenied',
            'locationFieldUnavailable',
            'locationFieldTimeout',
            'locationFieldTypeInstead',
            'locationFieldTypeOrPick',
            'locationFieldPickOnMap',
            'locationFieldApply',
            'locationFieldClear',
            'locationFieldCleared',
        ]);
    });

    it('offers the toast clock from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.startToastClock).toBe('function');
        expect(typeof barrel.toastClockLength).toBe('function');
        expect(barrel.TOAST_CLOCK_MAX_MS).toBe(2 ** 31 - 1);
    });

    it('offers the rich editor’s feature model from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.richEditorKitOptions).toBe('function');
        expect(typeof barrel.richEditorToolbar).toBe('function');
    });

    it('offers the merge fields from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'isMergeFieldToken',
            'splitMergeFields',
            'formatMergeField',
            'wrapMergeFields',
            'createMergeFieldElement',
        ]) {
            expect(typeof barrel[name as keyof typeof barrel]).toBe('function');
        }
        expect(barrel.MERGE_FIELD_PATTERN).toBeInstanceOf(RegExp);
    });

    it('offers the line diff from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.diffLines).toBe('function');
        expect(typeof barrel.parseUnifiedDiff).toBe('function');
        expect(typeof barrel.diffHunks).toBe('function');
        expect(typeof barrel.formatHunkHeader).toBe('function');
        expect(typeof barrel.splitDiffRows).toBe('function');
    });

    it('offers the JSON lines from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'jsonLines',
            'formatJsonPath',
            'parseJsonPath',
            'matchJsonPath',
            'initialCollapsed',
            'jsonText',
            'jsonSearch',
            'parseJsonFilter',
            'evaluateJsonFilter',
        ])
            expect(typeof (barrel as Record<string, unknown>)[name]).toBe('function');
        expect(barrel.JSON_SEARCH_LIMIT).toBe(1000);
        expect(barrel.JSON_FILTER_RESULT_LIMIT).toBe(1000);
        expect(barrel.JSON_FILTER_WORK_LIMIT).toBe(100_000);
        // The shape helpers the three share stay private to core.
        expect((barrel as Record<string, unknown>).shapeOf).toBeUndefined();
    });

    it('offers the log helpers from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.parseAnsi).toBe('function');
        expect(typeof barrel.stripAnsi).toBe('function');
        expect(typeof barrel.logWindow).toBe('function');
        expect(typeof barrel.logRowOffset).toBe('function');
        expect(typeof barrel.logSearch).toBe('function');
        expect(typeof barrel.logPieces).toBe('function');
        expect(typeof barrel.logPlainText).toBe('function');
        expect(typeof barrel.formatLogTime).toBe('function');
        expect(typeof barrel.saveTextFile).toBe('function');
    });

    it('offers the timer clock from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.timerElapsedMs).toBe('function');
        expect(typeof barrel.formatTimerElapsed).toBe('function');
    });

    it('offers the timeline day grouping from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.timelineDays).toBe('function');
        expect(typeof barrel.timelineDayKey).toBe('function');
        expect(typeof barrel.timelineDayHeading).toBe('function');
    });

    it('offers the appearance storage and the boot script from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.setAppearanceStorage).toBe('function');
        expect(typeof barrel.cookieStorage).toBe('function');
        expect(typeof barrel.appearanceBootScript).toBe('function');
    });

    it('offers the control size axis from the barrel and the appearance entry', async () => {
        const barrel = await import('./index');
        const entry = await import('./appearance/appearance');
        for (const name of [
            'asControlSize',
            'readControlSize',
            'applyControlSize',
            'initControlSize',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
            expect(entry[name], name).toBe(barrel[name]);
        }
    });

    it('offers the breakpoint table from the barrel', async () => {
        const barrel = await import('./index');
        expect(barrel.BREAKPOINTS.md).toBe(768);
        expect(typeof barrel.breakpointQuery).toBe('function');
    });

    it('offers the typed date formats from the barrel', async () => {
        const barrel = await import('./index');
        expect(barrel.DEFAULT_DATE_FORMAT).toBe('DD.MM.YYYY');
        expect(typeof barrel.resolveDateLocale).toBe('function');
        expect(typeof barrel.dateFormatFor).toBe('function');
        expect(typeof barrel.resolveDateFormat).toBe('function');
        expect(typeof barrel.datePlaceholderFor).toBe('function');
        expect(typeof barrel.dateTimePlaceholderFor).toBe('function');
        expect(typeof barrel.dateInvalidFor).toBe('function');
        expect(typeof barrel.dateLimitFor).toBe('function');
        expect(typeof barrel.dateLimitBroken).toBe('function');
        expect(typeof barrel.dateLimitText).toBe('function');
    });

    it('offers the duration reading and writing from the barrel', async () => {
        const barrel = await import('./index');
        expect(barrel.parseDuration('1:30')).toEqual({ kind: 'minutes', minutes: 90 });
        expect(barrel.formatDuration(90)).toBe('1:30');
    });

    it('offers the money reading and writing from the barrel', async () => {
        const barrel = await import('./index');
        const de = { locale: 'de-DE', currency: 'EUR' };
        expect(barrel.parseMoney('12,50', de)).toEqual({ kind: 'amount', minor: 1250 });
        expect(barrel.formatMoney(1250, de).text).toBe('12,50');
        expect(barrel.formatMoneyAmount(1250, de)).toBe('12,50\u00a0€');
        expect(barrel.moneyFractionDigits(de)).toBe(2);
        expect(barrel.moneyCurrencyName(de)).toBe('Euro');
    });

    it('offers the typed time reading from the barrel', async () => {
        const barrel = await import('./index');
        expect(barrel.parseTypedTime('14.45')).toEqual({ hour: 14, minute: 45 });
    });

    it('offers the zoned time helpers from the barrel', async () => {
        const barrel = await import('./index');
        for (const name of [
            'isTimeZone',
            'instantToWall',
            'wallToInstant',
            'parseWallDateTime',
            'formatWallDateTime',
            'zoneToday',
        ] as const) {
            expect(typeof barrel[name], name).toBe('function');
        }
    });

    it('offers the search fold from the barrel', async () => {
        const barrel = await import('./index');
        expect(typeof barrel.foldSearch).toBe('function');
        expect(typeof barrel.splitMatches).toBe('function');
    });

    it('imports no framework anywhere in the shipped source', () => {
        const offenders: string[] = [];
        const walk = (dir: string): void => {
            for (const entry of readdirSync(dir, { withFileTypes: true })) {
                const path = resolve(dir, entry.name);
                if (entry.isDirectory()) {
                    walk(path);
                } else if (/\.(ts|vue)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
                    const source = readFileSync(path, 'utf8');
                    if (/from\s+['"](vue|react)(\/[^'"]*)?['"]/.test(source)) {
                        offenders.push(path);
                    }
                }
            }
        };
        walk(resolve(root, 'src'));
        expect(offenders).toEqual([]);
    });

    it('declares no framework peer', () => {
        expect(manifest.peerDependencies).toBeUndefined();
        expect(manifest.peerDependenciesMeta).toBeUndefined();
    });
});
