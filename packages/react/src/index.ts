export { cn } from './lib/cn';
export { UiLabelsProvider, useUiLabels } from './labels';
export { UiLanguageProvider, useUiLanguage } from './language';
export { LinkDoorProvider, type LinkAddressProp, type LinkDoor, type LinkTarget } from './linkDoor';
export {
    PortalTargetProvider,
    usePortalTarget,
    type PortalRotation,
    type PortalTarget,
} from './portalTarget';
export { useBreakpoint } from './lib/useBreakpoint';
export { useToasts } from './toasts';
export {
    Badge,
    badgeVariants,
    stateToneClasses,
    stateToneDotClasses,
    stateToneEdgeClasses,
    toneClasses,
    type BadgeProps,
} from './components/badge';
export type {
    BadgeTone,
    BadgeVariants,
    ColourTone,
    CustomTone,
    StateTone,
    Tone,
} from './components/badge';
export { Board, type BoardProps } from './components/board';
export type { BoardCard, BoardColumn, BoardMove, BoardMoveAnswer } from './components/board';
export { DashboardGrid, type DashboardGridProps } from './components/dashboard-grid';
export { Keycap, type KeycapProps } from './components/keycap';
export {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
    cardTitleVariants,
    type CardProps,
    type CardActionProps,
    type CardContentProps,
    type CardDescriptionProps,
    type CardFooterProps,
    type CardHeaderProps,
    type CardTitleProps,
} from './components/card';
export type { CardTitleSize, CardTitleVariants } from './components/card';
export { Button, buttonVariants, type ButtonProps } from './components/button';
export { Callout, type CalloutProps } from './components/callout';
export type { ButtonSize, ButtonVariant, ButtonVariants } from './components/button';
export { FormField, type FormFieldProps } from './components/form-field';
export type { FormFieldLabelVariant, FormFieldSlotProps } from './components/form-field';
export { Input, type InputProps } from './components/input';
export { Label, type LabelProps } from './components/label';
export {
    LimitedTextarea,
    TextLimitCounter,
    Textarea,
    textLength,
    textLimitFieldClass,
    textLimitState,
    type LimitedTextareaProps,
    type TextLimitCounterProps,
    type TextareaProps,
} from './components/textarea';
export type { TextLimitState } from './components/textarea';
export { SegmentedChoice, type SegmentedChoiceProps } from './components/segmented-choice';
export {
    RadioGroup,
    Radio,
    ChoiceCards,
    type RadioGroupProps,
    type RadioProps,
    type ChoiceCardsProps,
} from './components/radio-group';
export {
    RepeatableRows,
    KeyValueRows,
    type RepeatableRowsProps,
    type KeyValueRowsProps,
} from './components/repeatable-rows';
export type {
    KeyValueRow,
    RepeatableRowsColumn,
    RepeatableRowsField,
    RepeatableRowsParse,
    RowErrors,
} from './components/repeatable-rows';
export { Slider, type SliderProps } from './components/slider';
export {
    SortableGroup,
    SortableList,
    type SortableGroupProps,
    type SortableListProps,
} from './components/sortable-list';
export type { SortableItem, SortableMove, SortableMoveAnswer } from './components/sortable-list';
export { SortableTree, type SortableTreeProps } from './components/sortable-tree';
export type {
    SortableTreeAction,
    SortableTreeMoveAnswer,
    SortableTreeMoveRequest,
    SortableTreeNode,
    SortableTreeRowEndProps,
} from './components/sortable-tree';
export { TreeDiagram, type TreeDiagramProps } from './components/tree-diagram';
export type {
    TreeDiagramAction,
    TreeDiagramMoveAnswer,
    TreeDiagramMoveRequest,
    TreeDiagramNode,
    TreeDiagramNodeSlotProps,
    TreeDiagramTone,
} from './components/tree-diagram';
export { NetworkGraph, type NetworkGraphProps } from './components/network-graph';
export type {
    GraphChange,
    GraphDocument,
    GraphEdge,
    GraphLayoutName,
    GraphLoadReport,
    GraphNode,
    GraphPosition,
    GraphView,
} from './components/network-graph';
export type { RadioOption } from './components/radio-group';
export type { SegmentedOption } from './components/segmented-choice';
export { Rating, type RatingProps } from './components/rating';
export { RelativeTime, type RelativeTimeProps } from './components/relative-time';
export {
    EmptyState,
    Skeleton,
    SkeletonGroup,
    type EmptyStateProps,
    type SkeletonProps,
    type SkeletonGroupProps,
} from './components/empty-state';
export { Disclosure, type DisclosureProps } from './components/disclosure';
export {
    Checkbox,
    CheckboxField,
    type CheckboxProps,
    type CheckboxFieldProps,
} from './components/checkbox';
export { Chip, ChipGroup, type ChipProps, type ChipGroupProps } from './components/chip';
export { ChangeDiff, type ChangeDiffProps } from './components/change-diff';
export type { ChangeEntry, ChangeList } from './components/change-diff';
export { DescriptionList, type DescriptionListProps } from './components/description-list';
export type { DescriptionItem } from './components/description-list';
export { DiffView, type DiffViewProps } from './components/diff-view';
export type { DiffHunk, DiffLayout, DiffLine } from './components/diff-view';
export { JsonViewer, type JsonViewerProps } from './components/json-viewer';
export type { JsonPath, JsonViewerMask } from './components/json-viewer';
export { LogViewer, type LogViewerProps } from './components/log-viewer';
export type { LogLine, LogTone } from './components/log-viewer';
export { DetailLayout, type DetailLayoutProps } from './components/detail-layout';
export { Switch, SwitchField, type SwitchProps, type SwitchFieldProps } from './components/switch';
export { Sparkline, type SparklineProps } from './components/sparkline';
export { SegmentedBar, type SegmentedBarProps } from './components/segmented-bar';
export type { BarSegment } from './components/segmented-bar';
export { PieChart, type PieChartProps } from './components/pie-chart';
export type { PieCentre, PieSlice } from './components/pie-chart';
export { SunburstChart, TreemapChart } from './components/treemap-chart';
export type { ShareNode, SunburstChartProps, TreemapChartProps } from './components/treemap-chart';
export { RadarChart, type RadarChartProps } from './components/radar-chart';
export type { RadarAxis, RadarSeries } from './components/radar-chart';
export { CalendarHeatmap, MatrixHeatmap } from './components/heatmap';
export type {
    CalendarHeatmapDays,
    CalendarHeatmapProps,
    HeatmapCategory,
    MatrixHeatmapProps,
} from './components/heatmap';
export { SankeyChart, type SankeyChartProps } from './components/sankey-chart';
export type { SankeyGroup, SankeyLink, SankeyNode } from './components/sankey-chart';
export { BoxPlot, Histogram } from './components/distribution-chart';
export type { BoxPlotGroup, BoxPlotProps, HistogramProps } from './components/distribution-chart';
export { FunnelChart } from './components/funnel-chart';
export type { FunnelChartProps, FunnelStep } from './components/funnel-chart';
export { WaterfallChart } from './components/waterfall-chart';
export type { WaterfallChartProps, WaterfallStep } from './components/waterfall-chart';
export { Meter, MeterList, type MeterProps, type MeterListProps } from './components/meter';
export type { MeterItem } from './components/meter';
export { ProgressBar, type ProgressBarProps } from './components/progress-bar';
export {
    TaskList,
    TaskTray,
    type TaskItem,
    type TaskListProps,
    type TaskTrayProps,
} from './components/task-list';
export { Spinner, type SpinnerProps } from './components/spinner';
export { SearchField, type SearchFieldProps } from './components/search-field';
export {
    ActiveFilters,
    FilterBar,
    ResultCount,
    type ActiveFiltersProps,
    type FilterBarProps,
    type ResultCountProps,
} from './components/filter-bar';
export type { ActiveFilter } from './components/filter-bar';
export {
    MessageList,
    MessageListHead,
    type MessageListProps,
    type MessageListHeadProps,
} from './components/message-list';
export type { MessageListItem } from './components/message-list';
export {
    ChatMessage,
    ChatStream,
    ConversationList,
    type ChatMessageProps,
    type ChatStreamProps,
    type ConversationListProps,
} from './components/chat';
export type {
    ChatAttachment,
    ChatAuthor,
    ChatConversationItem,
    ChatDeliveryState,
    ChatFace,
    ChatKey,
    ChatMessageItem,
    ChatQuote,
    ChatReaction,
} from './components/chat';
export {
    MessageBody,
    MessageHeader,
    type MessageBodyProps,
    type MessageHeaderProps,
} from './components/message-reader';
export type { MessageAction, MessageAddress, MessageScheme } from './components/message-reader';
export { TimelineRows, type TimelineRowsProps } from './components/timeline-rows';
export type {
    TimelineBlock,
    TimelineBlockScope,
    TimelineRow,
    TimelineRowsAnswer,
    TimelineRowsChange,
    TimelineRowsTone,
} from './components/timeline-rows';
export { AvailabilityGrid, type AvailabilityGridProps } from './components/availability-grid';
export type {
    AvailabilityBlock,
    AvailabilityBlockPress,
    AvailabilityClosure,
    AvailabilityDayMark,
    AvailabilityDraft,
    AvailabilityRow,
    AvailabilityRowScope,
    AvailabilitySlot,
    AvailabilitySuggestion,
    AvailabilityTone,
} from './components/availability-grid';
export {
    StatTile,
    StatSummary,
    type StatTileProps,
    type StatSummaryProps,
} from './components/stat-tile';
export type { StatTileTrend, StatTileState } from './components/stat-tile';
export { Stepper, type StepperProps } from './components/stepper';
export type { StepperStep, StepperState } from './components/stepper';
export { Tabs, type TabsProps } from './components/tabs';
export { TimerChip, type TimerChipProps } from './components/timer-chip';
export type { TimerChipState } from './components/timer-chip';
export {
    Timeline,
    TimelineEntry,
    type TimelineProps,
    type TimelineEntryProps,
} from './components/timeline';
export type {
    TimelineDensity,
    TimelineGroupToggle,
    TimelineItem,
    TimelineState,
    TimelineTransition,
} from './components/timeline';
export type { TabItem, TabsChange } from './components/tabs';
export { PopoverPanel, type PopoverPanelProps } from './components/popover-panel';
export {
    DEFAULT_DIALOG_EDGE,
    DEFAULT_DIALOG_SIZE,
    Dialog,
    DIALOG_EDGES,
    DIALOG_SIZES,
    DialogSurface,
    edgeTakesWidth,
    TOAST_HOST_ATTRIBUTE,
    type DialogProps,
    type DialogSurfaceProps,
} from './components/dialog';
export type {
    DialogEdge,
    DialogFocusElement,
    DialogFullscreenBelow,
    DialogInitialFocus,
    DialogSize,
} from './components/dialog';
export { ConfirmDialog, type ConfirmDialogProps } from './components/confirm-dialog';
export { ToastHost, type ToastHostProps } from './components/toast';
export { Tooltip, type TooltipProps } from './components/tooltip';
export { Breadcrumbs, type BreadcrumbsProps } from './components/breadcrumbs';
export type { BreadcrumbItem } from './components/breadcrumbs';
export {
    IdleTimer,
    SessionDialogs,
    type IdleTimerProps,
    type SessionDialogsProps,
} from './components/session';
export {
    ResultWindow,
    ResultWindowTrigger,
    type ResultWindowProps,
    type ResultWindowTriggerProps,
} from './components/result-window';
export type { ResultLeading, ResultRow, ResultSection } from './components/result-window';
export { Dropdown, type DropdownProps } from './components/dropdown';
export type { DropdownItem } from './components/dropdown';
export { SplitButton, type SplitButtonProps } from './components/split-button';
export type { SplitButtonItem } from './components/split-button';
export { RowActions, type RowActionsProps } from './components/row-actions';
export type {
    RowAction,
    RowLinkAction,
    RowMenuAction,
    RowSubmenuAction,
} from './components/row-actions';
export { SaveBar, type SaveBarProps } from './components/save-bar';
export { ContextMenu, type ContextMenuProps } from './components/context-menu';
export { UserMenu, type UserMenuProps } from './components/user-menu';
export type { UserMenuItem } from './components/user-menu';
export { Pagination, type PaginationProps } from './components/pagination';
export { PageHeader, type PageHeaderProps } from './components/page-header';
export { MorphSelect, type MorphSelectProps } from './components/morph-select';
export { ColourPicker, type ColourPickerProps } from './components/colour-picker';
export { TimePicker, type TimePickerProps } from './components/time-picker';
export { IconPicker, type IconPickerProps } from './components/icon-picker';
export { FilterCheckMenu, type FilterCheckMenuProps } from './components/filter-check-menu';
export type { FilterCheckOption } from './components/filter-check-menu';
// The comment family, less its composer, which ships from its own subpath because its module
// graph reaches a family carrying optional peers (ADR 0014). `components/comments/index.ts`
// carries the reason; it is not repeated here, because `entry.test.ts` reads this file as text
// and refuses the name of any door in it.
export {
    CommentAttachment,
    CommentAttachments,
    CommentMessage,
    CommentThread,
    isBlankBody,
    levelByKey,
    levelOptions,
    levelTone,
    narrowestLevel,
    toneBadge,
    toneInk,
    type CommentAttachmentProps,
    type CommentAttachmentsProps,
    type CommentMessageProps,
    type CommentThreadProps,
} from './components/comments';
export type {
    CommentEntryAttributes,
    CommentEntryContext,
    CommentEvent,
    CommentLevel,
    CommentNode,
    CommentThreadEntry,
    CommentTone,
} from './components/comments';
export { NotificationList, type NotificationListProps } from './components/notification-list';
export type { Notification, NotificationFilter } from './components/notification-list';
export { AutoFillDialog, type AutoFillDialogProps } from './components/autofill';
export type { AutoFillDialogHandle } from './components/autofill';
export { AddressField, type AddressFieldProps } from './components/address-field';
export {
    NavGroup,
    NavItem,
    NavMenuButton,
    NavSection,
    NavSidebar,
    NavTabBar,
    type NavGroupProps,
    type NavItemProps,
    type NavMenuButtonProps,
    type NavSectionProps,
    type NavSidebarProps,
    type NavTabBarProps,
} from './components/nav';
export type { NavCountTone, NavNode } from './components/nav';
export {
    TreeNav,
    TreeNavSection,
    type TreeNavProps,
    type TreeNavSectionProps,
} from './components/tree-nav';
export type {
    TreeNavMoveAnswer,
    TreeNavMoveRequest,
    TreeNavRow,
    TreeNavRowEndProps,
} from './components/tree-nav';
export {
    Select,
    SelectContent,
    SelectField,
    SelectGroup,
    SelectItem,
    SelectItemText,
    SelectLabel,
    SelectScrollDownButton,
    SelectScrollUpButton,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
    type SelectFieldModel,
    type SelectFieldOption,
    type SelectProps,
    type SelectContentProps,
    type SelectFieldProps,
    type SelectGroupProps,
    type SelectItemProps,
    type SelectItemTextProps,
    type SelectLabelProps,
    type SelectScrollDownButtonProps,
    type SelectScrollUpButtonProps,
    type SelectSeparatorProps,
    type SelectTriggerProps,
    type SelectValueProps,
} from './components/select';
export {
    MenuCheckboxItem,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
    type MenuCheckboxItemProps,
    type MenuContentProps,
    type MenuGroupProps,
    type MenuItemProps,
    type MenuLabelProps,
    type MenuRadioGroupProps,
    type MenuRadioItemProps,
    type MenuRootProps,
    type MenuSeparatorProps,
    type MenuSubProps,
    type MenuSubContentProps,
    type MenuSubTriggerProps,
    type MenuTriggerProps,
} from './components/menu';
export { PinField, type PinFieldProps } from './components/pin-field';
export { NumericKeypad, type NumericKeypadProps } from './components/numeric-keypad';
export { Prose, ProseTable, type ProseProps, type ProseTableProps } from './components/prose';
export { DurationField, type DurationFieldProps } from './components/duration-field';
export { LocationField, type LocationFieldProps } from './components/location-field';
export type { LocationFieldMapSlotProps } from './components/location-field';
export { CronField, type CronFieldProps } from './components/cron-field';
export { MoneyField, type MoneyFieldProps } from './components/money-field';
export { IpField, type IpFieldProps } from './components/ip-field';
export { WebAddressField, type WebAddressFieldProps } from './components/web-address-field';
export { Combobox, type ComboboxProps } from './components/combobox';
export {
    CodeSnippet,
    CopyButton,
    CopyField,
    type CodeSnippetProps,
    type CopyButtonProps,
    type CopyFieldProps,
} from './components/copy';
export { SearchSelect, type SearchSelectProps } from './components/search-select';
export type { SearchSelectAction, SearchSelectOption } from './components/search-select';
export { TimeZoneSelect, type TimeZoneSelectProps } from './components/time-zone-select';
export { MultiSelect, type MultiSelectProps } from './components/multi-select';
export type { MultiSelectOption } from './components/multi-select';
export { TagInput, type TagInputProps } from './components/tag-input';
export {
    RecipientField,
    RecipientFieldGroup,
    type RecipientFieldProps,
    type RecipientFieldGroupProps,
} from './components/recipient-field';
export { BlockingScreen, type BlockingScreenProps } from './components/blocking-screen';
export { SectionNav, type SectionNavProps } from './components/section-nav';
export type { SectionNavEntry, SectionNavScroller } from './components/section-nav';
export { PanelStack, type PanelStackPanel, type PanelStackProps } from './components/panel-stack';
export { SelectionBar, type SelectionBarProps } from './components/selection-bar';
export { TileGrid, type TileGridProps } from './components/tile-grid';
export {
    SettingsBlock,
    SettingsCard,
    SettingsFigure,
    SettingsList,
    SettingsListItem,
    SettingsRow,
    type SettingsBlockProps,
    type SettingsCardProps,
    type SettingsFigureProps,
    type SettingsListProps,
    type SettingsListItemProps,
    type SettingsRowProps,
} from './components/settings';
export type { SettingsRowSlotProps } from './components/settings';
export { BuildStamp, type BuildStampProps } from './components/build-stamp';
export { StatusDot, type StatusDotTone, type StatusDotProps } from './components/status-dot';
export {
    Avatar,
    AvatarGroup,
    PresenceChip,
    type AvatarGroupPerson,
    type Presence,
    type AvatarProps,
    type AvatarGroupProps,
    type PresenceChipProps,
} from './components/presence';
export { RecordAvatar, type RecordAvatarProps } from './components/record-avatar';
export { FilePreview, type FilePreviewProps } from './components/file-preview';
export { FileUpload, type FileUploadProps } from './components/file-upload';
export type { StoredFile } from './components/file-upload';
export { DropArea, type DropAreaProps } from './components/drop-area';
export type { DropAreaRefusal, DropAreaState } from './components/drop-area';
export {
    Box,
    Section,
    SectionAction,
    SectionContent,
    SectionDescription,
    SectionHeader,
    SectionTitle,
    type BoxProps,
    type SectionProps,
    type SectionActionProps,
    type SectionContentProps,
    type SectionDescriptionProps,
    type SectionHeaderProps,
    type SectionTitleProps,
} from './components/containers';
export {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
    type TableProps,
    type TableEmptyProps,
    type TableBodyProps,
    type TableCaptionProps,
    type TableCellProps,
    type TableFooterProps,
    type TableHeadProps,
    type TableHeaderProps,
    type TableRowProps,
} from './components/table';
export {
    ColumnMenu,
    DataTable,
    defaultVisibleKeys,
    ExpandCaret,
    headSelection,
    isRowActivatable,
    isRowActivationTarget,
    nextSort,
    opensRowMenu,
    orderedColumns,
    PINNED_CELL,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_START,
    PINNED_CELL_WASH,
    SortableHead,
    TableLoadingRow,
    TableProgressRow,
    withPageSelected,
    withRowSelected,
    type ColumnMenuProps,
    type DataTableProps,
    type ExpandCaretProps,
    type SortableHeadProps,
    type TableLoadingRowProps,
    type TableProgressRowProps,
} from './components/data-table';
export type {
    DataTableColumn,
    DataTableSortChoice,
    RowActivatable,
    SelectionKey,
    SortCycle,
    TableSort,
} from './components/data-table';
export {
    FrameCentred,
    FrameInspector,
    FrameListDetail,
    FrameSidebar,
    FrameSplit,
    type FrameCentredProps,
    type FrameInspectorProps,
    type FrameListDetailProps,
    type FrameSidebarProps,
    type FrameSplitProps,
} from './components/frames';
// `AppearanceGroup` and `AppearanceOption` are deliberately not re-exported: they describe
// the props of a private child component, which a consumer can neither construct nor pass
// anything to. `AppearanceLayout` is, because it types the `layout` prop.
export { AppearancePicker, type AppearancePickerProps } from './components/appearance-picker';
export type {
    AppearanceAlign,
    AppearanceChange,
    AppearanceGroupName,
    AppearanceLayout,
} from './components/appearance-picker';
export { UpdateNotice, type UpdateNoticeProps } from './components/update-notice';
export { UPDATE_POLL_MS, createUpdateCheck } from './lib/updateCheck';
export type { UpdateCheck, UpdateCheckOptions } from './lib/updateCheck';
export {
    IDLE_TIMER_ORANGE_MS,
    SESSION_KEEPALIVE_MS,
    SESSION_MARGIN_MS,
    SESSION_WARNING_MS,
    createSessionMonitor,
    formatIdleRemaining,
    formatRemaining,
    useSessionMonitor,
} from './sessionMonitor';
export type {
    KeepAliveResult,
    SessionEndReason,
    SessionMonitor,
    SessionMonitorOptions,
    SessionPhase,
    SessionState,
} from './sessionMonitor';
