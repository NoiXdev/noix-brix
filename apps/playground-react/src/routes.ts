import type { ComponentType } from 'react';
import { AddressFieldView } from './views/AddressFieldView';
import { AppearanceView } from './views/AppearanceView';
import { AutofillView } from './views/AutofillView';
import { AvailabilityGridView } from './views/AvailabilityGridView';
import { GanttChartView } from './views/GanttChartView';
import { TimelineRowsView } from './views/TimelineRowsView';
import { BlockingScreenView } from './views/BlockingScreenView';
import { BadgeView } from './views/BadgeView';
import { BreadcrumbsView } from './views/BreadcrumbsView';
import { StepperView } from './views/StepperView';
import { ButtonView } from './views/ButtonView';
import { BuildStampView } from './views/BuildStampView';
import { StatusDotView } from './views/StatusDotView';
import { PresenceView } from './views/PresenceView';
import { ProseView } from './views/ProseView';
import { QrCodeView } from './views/QrCodeView';
import { CardView } from './views/CardView';
import { ChartView } from './views/ChartView';
import { SegmentedBarView } from './views/SegmentedBarView';
import { PieChartView } from './views/PieChartView';
import { TreemapChartView } from './views/TreemapChartView';
import { RadarChartView } from './views/RadarChartView';
import { HeatmapView } from './views/HeatmapView';
import { SankeyChartView } from './views/SankeyChartView';
import { DistributionChartView } from './views/DistributionChartView';
import { FunnelChartView } from './views/FunnelChartView';
import { WaterfallChartView } from './views/WaterfallChartView';
import { MeterView } from './views/MeterView';
import { ProgressBarView } from './views/ProgressBarView';
import { SparklineView } from './views/SparklineView';
import { StatTileView } from './views/StatTileView';
import { JsonViewerView } from './views/JsonViewerView';
import { DiffViewView } from './views/DiffViewView';
import { LogViewerView } from './views/LogViewerView';
import { CheckboxView } from './views/CheckboxView';
import { ChangeDiffView } from './views/ChangeDiffView';
import { ChipView } from './views/ChipView';
import { CopyView } from './views/CopyView';
import { CodeEditorView } from './views/CodeEditorView';
import { ColourPickerView } from './views/ColourPickerView';
import { ComboboxView } from './views/ComboboxView';
import { CommentsView } from './views/CommentsView';
import { ChatView } from './views/ChatView';
import { ConfirmDialogView } from './views/ConfirmDialogView';
import { ContainersView } from './views/ContainersView';
import { DataTableView } from './views/DataTableView';
import { TileGridView } from './views/TileGridView';
import { DatePickerView } from './views/DatePickerView';
import { DateRangePickerView } from './views/DateRangePickerView';
import { DateTimePickerView } from './views/DateTimePickerView';
import { CalendarViewView } from './views/CalendarViewView';
import { MonthNavigatorView } from './views/MonthNavigatorView';
import { RecurrenceFieldView } from './views/RecurrenceFieldView';
import { TreeDiagramView } from './views/TreeDiagramView';
import { NetworkGraphView } from './views/NetworkGraphView';
import { TreeNavView } from './views/TreeNavView';
import { DescriptionListView } from './views/DescriptionListView';
import { DialogView } from './views/DialogView';
import { DropdownView } from './views/DropdownView';
import { FilePreviewView } from './views/FilePreviewView';
import { FileUploadView } from './views/FileUploadView';
import { DropAreaView } from './views/DropAreaView';
import { FilterMenuView } from './views/FilterMenuView';
import { SortableListView } from './views/SortableListView';
import { SortableTreeView } from './views/SortableTreeView';
import { BoardView } from './views/BoardView';
import { DashboardGridView } from './views/DashboardGridView';
import { RepeatableRowsView } from './views/RepeatableRowsView';
import { FormFieldView } from './views/FormFieldView';
import { FrameCentredView } from './views/FrameCentredView';
import { FrameSidebarView } from './views/FrameSidebarView';
import { FrameListDetailView } from './views/FrameListDetailView';
import { FramesView } from './views/FramesView';
import { IconPickerView } from './views/IconPickerView';
import { ImageCropDialogView } from './views/ImageCropDialogView';
import { ImageUploadView } from './views/ImageUploadView';
import { InputView } from './views/InputView';
import { KeycapView } from './views/KeycapView';
import { SpinnerView } from './views/SpinnerView';
import { SearchFieldView } from './views/SearchFieldView';
import { FilterBarView } from './views/FilterBarView';
import { RuleBuilderView } from './views/RuleBuilderView';
import { MessageListView } from './views/MessageListView';
import { MessageReaderView } from './views/MessageReaderView';
import { LabelView } from './views/LabelView';
import { MenuView } from './views/MenuView';
import { MorphSelectView } from './views/MorphSelectView';
import { NavView } from './views/NavView';
import { NotificationListView } from './views/NotificationListView';
import { TaskListView } from './views/TaskListView';
import { PaginationView } from './views/PaginationView';
import { PinFieldView } from './views/PinFieldView';
import { NumericKeypadView } from './views/NumericKeypadView';
import { CronFieldView } from './views/CronFieldView';
import { DurationFieldView } from './views/DurationFieldView';
import { LocationFieldView } from './views/LocationFieldView';
import { LocationMapView } from './views/LocationMapView';
import { PointMapView } from './views/PointMapView';
import { MoneyFieldView } from './views/MoneyFieldView';
import { IpFieldView } from './views/IpFieldView';
import { WebAddressFieldView } from './views/WebAddressFieldView';
import { PopoverPanelView } from './views/PopoverPanelView';
import { RatingView } from './views/RatingView';
import { SliderView } from './views/SliderView';
import { RecordAvatarView } from './views/RecordAvatarView';
import { CalloutView } from './views/CalloutView';
import { DisclosureView } from './views/DisclosureView';
import { EmptyStateView } from './views/EmptyStateView';
import { RelativeTimeView } from './views/RelativeTimeView';
import { ResultWindowView } from './views/ResultWindowView';
import { RichEditorView } from './views/RichEditorView';
import { RowActionsView } from './views/RowActionsView';
import { ContextMenuView } from './views/ContextMenuView';
import { SearchSelectView } from './views/SearchSelectView';
import { TimeZoneSelectView } from './views/TimeZoneSelectView';
import { MultiSelectView } from './views/MultiSelectView';
import { TagInputView } from './views/TagInputView';
import { RecipientFieldView } from './views/RecipientFieldView';
import { RadioGroupView } from './views/RadioGroupView';
import { SegmentedChoiceView } from './views/SegmentedChoiceView';
import { SelectView } from './views/SelectView';
import { SessionView } from './views/SessionView';
import { TimelineView } from './views/TimelineView';
import { TimerChipView } from './views/TimerChipView';
import { SplitButtonView } from './views/SplitButtonView';
import { SwitchView } from './views/SwitchView';
import { TableView } from './views/TableView';
import { TabsView } from './views/TabsView';
import { TextareaView } from './views/TextareaView';
import { TimePickerView } from './views/TimePickerView';
import { ToastView } from './views/ToastView';
import { TooltipView } from './views/TooltipView';
import { UpdateNoticeView } from './views/UpdateNoticeView';
import { UserMenuView } from './views/UserMenuView';
import { SectionNavView } from './views/SectionNavView';
import { DetailLayoutView } from './views/DetailLayoutView';
import { PageHeaderView } from './views/PageHeaderView';
import { PanelStackView } from './views/PanelStackView';
import { SettingsView } from './views/SettingsView';
import { SaveBarView } from './views/SaveBarView';
import { SelectionBarView } from './views/SelectionBarView';
import { WorkflowBuilderView } from './views/WorkflowBuilderView';

/**
 * Every family page of the React reference, one entry per family. Each family's commit appends its entry.
 *
 * - `path` is where the page lives, and it is the Vue page's path: `catalogue.ts` finds the
 *   family's group and name in the Vue catalogue through it.
 * - `family` is the key into `facts.generated.json` (the family's directory name), which is
 *   what `FamilyPage` is given; `routes.test.ts` holds the two lists to each other. A route with
 *   no `family` is a page rather than a family's page (the Vue catalogue's groups of `pages`):
 *   it has no facts, it is not counted as a ported family, and it is listed in the navigation
 *   under the Vue catalogue's group for it.
 * - `view` is the page.
 * - `bleed` is the Vue route's `meta.bleed`: a page that draws without the shell's width and
 *   padding, because it is a frame. The header and the catalogue stay.
 *
 * `/` is the shell's own start page and is not an entry; an unmatched path goes there.
 */
export interface FamilyRoute {
    path: string;
    family?: string;
    view: ComponentType;
    bleed?: true;
}

export const routes: FamilyRoute[] = [
    { path: '/address-field', family: 'address-field', view: AddressFieldView },
    { path: '/appearance', family: 'appearance-picker', view: AppearanceView },
    { path: '/autofill', family: 'autofill', view: AutofillView },
    { path: '/availability-grid', family: 'availability-grid', view: AvailabilityGridView },
    { path: '/badge', family: 'badge', view: BadgeView },
    { path: '/blocking-screen', family: 'blocking-screen', view: BlockingScreenView },
    { path: '/breadcrumbs', family: 'breadcrumbs', view: BreadcrumbsView },
    { path: '/stepper', family: 'stepper', view: StepperView },
    { path: '/section-nav', family: 'section-nav', view: SectionNavView },
    { path: '/detail-layout', family: 'detail-layout', view: DetailLayoutView },
    { path: '/page-header', family: 'page-header', view: PageHeaderView },
    { path: '/panel-stack', family: 'panel-stack', view: PanelStackView },
    { path: '/button', family: 'button', view: ButtonView },
    { path: '/build-stamp', family: 'build-stamp', view: BuildStampView },
    { path: '/status-dot', family: 'status-dot', view: StatusDotView },
    { path: '/presence', family: 'presence', view: PresenceView },
    { path: '/prose', family: 'prose', view: ProseView },
    { path: '/qr-code', family: 'qr-code', view: QrCodeView },
    { path: '/callout', family: 'callout', view: CalloutView },
    { path: '/card', family: 'card', view: CardView },
    { path: '/chart', family: 'chart', view: ChartView },
    { path: '/segmented-bar', family: 'segmented-bar', view: SegmentedBarView },
    { path: '/pie-chart', family: 'pie-chart', view: PieChartView },
    { path: '/treemap-chart', family: 'treemap-chart', view: TreemapChartView },
    { path: '/radar-chart', family: 'radar-chart', view: RadarChartView },
    { path: '/heatmap', family: 'heatmap', view: HeatmapView },
    { path: '/sankey-chart', family: 'sankey-chart', view: SankeyChartView },
    { path: '/distribution-chart', family: 'distribution-chart', view: DistributionChartView },
    { path: '/funnel-chart', family: 'funnel-chart', view: FunnelChartView },
    { path: '/waterfall-chart', family: 'waterfall-chart', view: WaterfallChartView },
    { path: '/meter', family: 'meter', view: MeterView },
    { path: '/progress-bar', family: 'progress-bar', view: ProgressBarView },
    { path: '/sparkline', family: 'sparkline', view: SparklineView },
    { path: '/stat-tile', family: 'stat-tile', view: StatTileView },
    { path: '/json-viewer', family: 'json-viewer', view: JsonViewerView },
    { path: '/diff-view', family: 'diff-view', view: DiffViewView },
    { path: '/log-viewer', family: 'log-viewer', view: LogViewerView },
    { path: '/checkbox', family: 'checkbox', view: CheckboxView },
    { path: '/change-diff', family: 'change-diff', view: ChangeDiffView },
    { path: '/chip', family: 'chip', view: ChipView },
    { path: '/copy', family: 'copy', view: CopyView },
    { path: '/code-editor', family: 'code-editor', view: CodeEditorView },
    { path: '/colour-picker', family: 'colour-picker', view: ColourPickerView },
    { path: '/combobox', family: 'combobox', view: ComboboxView },
    { path: '/comments', family: 'comments', view: CommentsView },
    { path: '/chat', family: 'chat', view: ChatView },
    { path: '/confirm-dialog', family: 'confirm-dialog', view: ConfirmDialogView },
    { path: '/containers', family: 'containers', view: ContainersView },
    { path: '/data-table', family: 'data-table', view: DataTableView },
    { path: '/tile-grid', family: 'tile-grid', view: TileGridView },
    { path: '/date-picker', family: 'date-picker', view: DatePickerView },
    { path: '/date-range-picker', family: 'date-range-picker', view: DateRangePickerView },
    { path: '/date-time-picker', family: 'date-time-picker', view: DateTimePickerView },
    { path: '/calendar-view', family: 'calendar-view', view: CalendarViewView },
    { path: '/month-navigator', family: 'month-navigator', view: MonthNavigatorView },
    { path: '/recurrence-field', family: 'recurrence-field', view: RecurrenceFieldView },
    {
        path: '/description-list',
        family: 'description-list',
        view: DescriptionListView,
    },
    { path: '/dialog', family: 'dialog', view: DialogView },
    { path: '/dropdown', family: 'dropdown', view: DropdownView },
    { path: '/file-preview', family: 'file-preview', view: FilePreviewView },
    { path: '/file-upload', family: 'file-upload', view: FileUploadView },
    { path: '/drop-area', family: 'drop-area', view: DropAreaView },
    { path: '/filter-menu', family: 'filter-check-menu', view: FilterMenuView },
    { path: '/sortable-list', family: 'sortable-list', view: SortableListView },
    { path: '/sortable-tree', family: 'sortable-tree', view: SortableTreeView },
    { path: '/tree-diagram', family: 'tree-diagram', view: TreeDiagramView },
    { path: '/network-graph', family: 'network-graph', view: NetworkGraphView },
    { path: '/board', family: 'board', view: BoardView },
    { path: '/dashboard-grid', family: 'dashboard-grid', view: DashboardGridView },
    { path: '/repeatable-rows', family: 'repeatable-rows', view: RepeatableRowsView },
    { path: '/form-field', family: 'form-field', view: FormFieldView },
    { path: '/settings', family: 'settings', view: SettingsView },
    { path: '/save-bar', family: 'save-bar', view: SaveBarView },
    { path: '/selection-bar', family: 'selection-bar', view: SelectionBarView },
    { path: '/frame-centred', view: FrameCentredView, bleed: true },
    { path: '/frame-sidebar', view: FrameSidebarView, bleed: true },
    { path: '/frame-list-detail', view: FrameListDetailView, bleed: true },
    { path: '/frames', family: 'frames', view: FramesView },
    { path: '/icon-picker', family: 'icon-picker', view: IconPickerView },
    { path: '/image-crop-dialog', family: 'image-crop-dialog', view: ImageCropDialogView },
    { path: '/image-upload', family: 'image-upload', view: ImageUploadView },
    { path: '/input', family: 'input', view: InputView },
    { path: '/keycap', family: 'keycap', view: KeycapView },
    { path: '/spinner', family: 'spinner', view: SpinnerView },
    { path: '/search-field', family: 'search-field', view: SearchFieldView },
    { path: '/filter-bar', family: 'filter-bar', view: FilterBarView },
    { path: '/rule-builder', family: 'rule-builder', view: RuleBuilderView },
    { path: '/workflow-builder', family: 'workflow-builder', view: WorkflowBuilderView },
    { path: '/message-list', family: 'message-list', view: MessageListView },
    { path: '/message-reader', family: 'message-reader', view: MessageReaderView },
    { path: '/label', family: 'label', view: LabelView },
    { path: '/menu', family: 'menu', view: MenuView },
    { path: '/morph-select', family: 'morph-select', view: MorphSelectView },
    { path: '/nav', family: 'nav', view: NavView },
    { path: '/tree-nav', family: 'tree-nav', view: TreeNavView },
    { path: '/notification-list', family: 'notification-list', view: NotificationListView },
    { path: '/task-list', family: 'task-list', view: TaskListView },
    { path: '/pagination', family: 'pagination', view: PaginationView },
    { path: '/pin-field', family: 'pin-field', view: PinFieldView },
    { path: '/numeric-keypad', family: 'numeric-keypad', view: NumericKeypadView },
    { path: '/duration-field', family: 'duration-field', view: DurationFieldView },
    { path: '/location-field', family: 'location-field', view: LocationFieldView },
    { path: '/location-map', family: 'location-map', view: LocationMapView },
    { path: '/point-map', family: 'point-map', view: PointMapView },
    { path: '/cron-field', family: 'cron-field', view: CronFieldView },
    { path: '/money-field', family: 'money-field', view: MoneyFieldView },
    { path: '/ip-field', family: 'ip-field', view: IpFieldView },
    { path: '/web-address-field', family: 'web-address-field', view: WebAddressFieldView },
    { path: '/popover-panel', family: 'popover-panel', view: PopoverPanelView },
    { path: '/rating', family: 'rating', view: RatingView },
    { path: '/slider', family: 'slider', view: SliderView },
    { path: '/record-avatar', family: 'record-avatar', view: RecordAvatarView },
    { path: '/empty-state', family: 'empty-state', view: EmptyStateView },
    { path: '/disclosure', family: 'disclosure', view: DisclosureView },
    { path: '/relative-time', family: 'relative-time', view: RelativeTimeView },
    { path: '/result-window', family: 'result-window', view: ResultWindowView },
    { path: '/rich-editor', family: 'rich-editor', view: RichEditorView },
    { path: '/row-actions', family: 'row-actions', view: RowActionsView },
    { path: '/context-menu', family: 'context-menu', view: ContextMenuView },
    { path: '/search-select', family: 'search-select', view: SearchSelectView },
    { path: '/time-zone-select', family: 'time-zone-select', view: TimeZoneSelectView },
    { path: '/multi-select', family: 'multi-select', view: MultiSelectView },
    { path: '/tag-input', family: 'tag-input', view: TagInputView },
    { path: '/recipient-field', family: 'recipient-field', view: RecipientFieldView },
    { path: '/segmented-choice', family: 'segmented-choice', view: SegmentedChoiceView },
    { path: '/radio-group', family: 'radio-group', view: RadioGroupView },
    { path: '/select', family: 'select', view: SelectView },
    { path: '/session', family: 'session', view: SessionView },
    { path: '/timeline', family: 'timeline', view: TimelineView },
    { path: '/gantt-chart', family: 'gantt-chart', view: GanttChartView },
    { path: '/timeline-rows', family: 'timeline-rows', view: TimelineRowsView },
    { path: '/timer-chip', family: 'timer-chip', view: TimerChipView },
    { path: '/split-button', family: 'split-button', view: SplitButtonView },
    { path: '/switch', family: 'switch', view: SwitchView },
    { path: '/table', family: 'table', view: TableView },
    { path: '/tabs', family: 'tabs', view: TabsView },
    { path: '/textarea', family: 'textarea', view: TextareaView },
    { path: '/time-picker', family: 'time-picker', view: TimePickerView },
    { path: '/toast', family: 'toast', view: ToastView },
    { path: '/tooltip', family: 'tooltip', view: TooltipView },
    { path: '/update-notice', family: 'update-notice', view: UpdateNoticeView },
    { path: '/user-menu', family: 'user-menu', view: UserMenuView },
];
