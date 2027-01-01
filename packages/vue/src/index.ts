export { AddressField, type AddressFieldProps } from './components/address-field';
// `AppearanceGroup` and `AppearanceOption` are deliberately not re-exported: they describe
// the props of a private child component, which a consumer can neither construct nor pass
// anything to. `AppearanceLayout` is, because it types the `layout` prop.
export {
    AppearancePicker,
    type AppearanceAlign,
    type AppearanceChange,
    type AppearanceGroupName,
    type AppearanceLayout,
    type AppearancePickerProps,
} from './components/appearance-picker';
export {
    Badge,
    badgeVariants,
    stateToneClasses,
    stateToneDotClasses,
    stateToneEdgeClasses,
    toneClasses,
    type BadgeTone,
    type BadgeVariants,
    type ColourTone,
    type CustomTone,
    type StateTone,
    type Tone,
    type BadgeProps,
} from './components/badge';
export {
    Board,
    type BoardCard,
    type BoardColumn,
    type BoardMove,
    type BoardMoveAnswer,
    type BoardProps,
} from './components/board';
export { DashboardGrid, type DashboardGridProps } from './components/dashboard-grid';
export { BlockingScreen, type BlockingScreenProps } from './components/blocking-screen';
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
export {
    Button,
    buttonVariants,
    type ButtonVariants,
    type ButtonVariant,
    type ButtonSize,
    type ButtonProps,
} from './components/button';
export {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
    cardTitleVariants,
    type CardTitleVariants,
    type CardTitleSize,
    type CardProps,
    type CardActionProps,
    type CardContentProps,
    type CardDescriptionProps,
    type CardFooterProps,
    type CardHeaderProps,
    type CardTitleProps,
} from './components/card';
export { Callout, type CalloutProps } from './components/callout';
export {
    Checkbox,
    CheckboxField,
    type CheckboxProps,
    type CheckboxFieldProps,
} from './components/checkbox';
export { Chip, ChipGroup, type ChipProps, type ChipGroupProps } from './components/chip';
export { ColourPicker, type ColourPickerProps } from './components/colour-picker';
export { Combobox, type ComboboxProps } from './components/combobox';
export { ConfirmDialog, type ConfirmDialogProps } from './components/confirm-dialog';
export {
    ChangeDiff,
    type ChangeEntry,
    type ChangeList,
    type ChangeDiffProps,
} from './components/change-diff';
export {
    DescriptionList,
    type DescriptionItem,
    type DescriptionListProps,
} from './components/description-list';
export {
    DiffView,
    type DiffHunk,
    type DiffLayout,
    type DiffLine,
    type DiffViewProps,
} from './components/diff-view';
export {
    JsonViewer,
    type JsonPath,
    type JsonViewerMask,
    type JsonViewerProps,
} from './components/json-viewer';
export {
    LogViewer,
    type LogLine,
    type LogTone,
    type LogViewerProps,
} from './components/log-viewer';
export { DetailLayout, type DetailLayoutProps } from './components/detail-layout';
export {
    CodeSnippet,
    CopyButton,
    CopyField,
    type CodeSnippetProps,
    type CopyButtonProps,
    type CopyFieldProps,
} from './components/copy';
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
    type DataTableColumn,
    type DataTableSortChoice,
    type RowActivatable,
    type SelectionKey,
    type SortCycle,
    type TableSort,
    type ColumnMenuProps,
    type ExpandCaretProps,
    type SortableHeadProps,
    type TableLoadingRowProps,
    type TableProgressRowProps,
    type DataTableProps,
} from './components/data-table';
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
export { Dropdown, type DropdownItem, type DropdownProps } from './components/dropdown';
export { FilePreview, type FilePreviewProps } from './components/file-preview';
export { FileUpload, type FileUploadProps } from './components/file-upload';
export type { StoredFile } from './components/file-upload';
export { DropArea, type DropAreaProps } from './components/drop-area';
export type { DropAreaRefusal, DropAreaState } from './components/drop-area';
export {
    FilterCheckMenu,
    type FilterCheckOption,
    type FilterCheckMenuProps,
} from './components/filter-check-menu';
export {
    FormField,
    type FormFieldLabelVariant,
    type FormFieldSlotProps,
    type FormFieldProps,
} from './components/form-field';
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
export { IconPicker, type IconPickerProps } from './components/icon-picker';
export { Input, type InputProps } from './components/input';
export { Keycap, type KeycapProps } from './components/keycap';
export { Label, type LabelProps } from './components/label';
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
export { MorphSelect, type MorphSelectProps } from './components/morph-select';
export {
    NavGroup,
    NavItem,
    NavMenuButton,
    NavSection,
    NavSidebar,
    NavTabBar,
    type NavCountTone,
    type NavNode,
    type NavGroupProps,
    type NavItemProps,
    type NavMenuButtonProps,
    type NavSectionProps,
    type NavSidebarProps,
    type NavTabBarProps,
} from './components/nav';
export {
    TreeNav,
    TreeNavSection,
    type TreeNavMoveAnswer,
    type TreeNavMoveRequest,
    type TreeNavRow,
    type TreeNavRowEndProps,
    type TreeNavProps,
    type TreeNavSectionProps,
} from './components/tree-nav';
export { Pagination, type PaginationProps } from './components/pagination';
export { PageHeader, type PageHeaderProps } from './components/page-header';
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
export { PopoverPanel, type PopoverPanelProps } from './components/popover-panel';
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
export { RecordAvatar, type RecordAvatarProps } from './components/record-avatar';
export {
    RowActions,
    type RowAction,
    type RowLinkAction,
    type RowMenuAction,
    type RowActionsProps,
    type RowSubmenuAction,
} from './components/row-actions';
export { SaveBar, type SaveBarProps } from './components/save-bar';
export { ContextMenu, type ContextMenuProps } from './components/context-menu';
export {
    SearchSelect,
    type SearchSelectAction,
    type SearchSelectOption,
    type SearchSelectProps,
} from './components/search-select';
export { TimeZoneSelect, type TimeZoneSelectProps } from './components/time-zone-select';
export {
    MultiSelect,
    type MultiSelectOption,
    type MultiSelectProps,
} from './components/multi-select';
export { TagInput, type TagInputProps } from './components/tag-input';
export {
    RecipientField,
    RecipientFieldGroup,
    type RecipientFieldProps,
    type RecipientFieldGroupProps,
} from './components/recipient-field';
export {
    SectionNav,
    type SectionNavEntry,
    type SectionNavScroller,
    type SectionNavProps,
} from './components/section-nav';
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
    type SettingsRowSlotProps,
    type SettingsBlockProps,
    type SettingsCardProps,
    type SettingsFigureProps,
    type SettingsListProps,
    type SettingsListItemProps,
    type SettingsRowProps,
} from './components/settings';
export {
    SegmentedChoice,
    type SegmentedOption,
    type SegmentedChoiceProps,
} from './components/segmented-choice';
export {
    RadioGroup,
    Radio,
    ChoiceCards,
    type RadioOption,
    type RadioGroupProps,
    type RadioProps,
    type ChoiceCardsProps,
} from './components/radio-group';
export {
    RepeatableRows,
    KeyValueRows,
    type KeyValueRow,
    type RepeatableRowsColumn,
    type RepeatableRowsField,
    type RepeatableRowsParse,
    type RowErrors,
    type KeyValueRowsProps,
    type RepeatableRowsProps,
} from './components/repeatable-rows';
export { Slider, type SliderProps } from './components/slider';
export {
    SortableGroup,
    SortableList,
    type SortableItem,
    type SortableMove,
    type SortableMoveAnswer,
    type SortableGroupProps,
    type SortableListProps,
} from './components/sortable-list';
export {
    SortableTree,
    type SortableTreeAction,
    type SortableTreeMoveAnswer,
    type SortableTreeMoveRequest,
    type SortableTreeNode,
    type SortableTreeRowEndProps,
    type SortableTreeProps,
} from './components/sortable-tree';
export {
    TreeDiagram,
    type TreeDiagramAction,
    type TreeDiagramMoveAnswer,
    type TreeDiagramMoveRequest,
    type TreeDiagramNode,
    type TreeDiagramNodeSlotProps,
    type TreeDiagramTone,
    type TreeDiagramProps,
} from './components/tree-diagram';
export {
    NetworkGraph,
    type NetworkGraphProps,
    type GraphChange,
    type GraphDocument,
    type GraphEdge,
    type GraphLayoutName,
    type GraphLoadReport,
    type GraphNode,
    type GraphPosition,
    type GraphView,
} from './components/network-graph';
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
    SplitButton,
    type SplitButtonItem,
    type SplitButtonProps,
} from './components/split-button';
export { Switch, SwitchField, type SwitchProps, type SwitchFieldProps } from './components/switch';
export { Sparkline, type SparklineProps } from './components/sparkline';
export { SegmentedBar, type BarSegment, type SegmentedBarProps } from './components/segmented-bar';
export {
    PieChart,
    type PieCentre,
    type PieSlice,
    type PieChartProps,
} from './components/pie-chart';
export {
    SunburstChart,
    TreemapChart,
    type ShareNode,
    type SunburstChartProps,
    type TreemapChartProps,
} from './components/treemap-chart';
export {
    RadarChart,
    type RadarAxis,
    type RadarChartProps,
    type RadarSeries,
} from './components/radar-chart';
export {
    CalendarHeatmap,
    MatrixHeatmap,
    type CalendarHeatmapDays,
    type CalendarHeatmapProps,
    type HeatmapCategory,
    type MatrixHeatmapProps,
} from './components/heatmap';
export {
    SankeyChart,
    type SankeyChartProps,
    type SankeyGroup,
    type SankeyLink,
    type SankeyNode,
} from './components/sankey-chart';
export {
    BoxPlot,
    Histogram,
    type BoxPlotGroup,
    type BoxPlotProps,
    type HistogramProps,
} from './components/distribution-chart';
export { FunnelChart, type FunnelChartProps, type FunnelStep } from './components/funnel-chart';
export {
    WaterfallChart,
    type WaterfallChartProps,
    type WaterfallStep,
} from './components/waterfall-chart';
export {
    Meter,
    MeterList,
    type MeterItem,
    type MeterProps,
    type MeterListProps,
} from './components/meter';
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
    type ActiveFilter,
    type ActiveFiltersProps,
    type FilterBarProps,
    type ResultCountProps,
} from './components/filter-bar';
export {
    MessageList,
    MessageListHead,
    type MessageListItem,
    type MessageListProps,
    type MessageListHeadProps,
} from './components/message-list';
export {
    ChatMessage,
    ChatStream,
    ConversationList,
    type ChatAttachment,
    type ChatAuthor,
    type ChatConversationItem,
    type ChatDeliveryState,
    type ChatFace,
    type ChatKey,
    type ChatMessageItem,
    type ChatQuote,
    type ChatReaction,
    type ChatMessageProps,
    type ChatStreamProps,
    type ConversationListProps,
} from './components/chat';
export {
    MessageBody,
    MessageHeader,
    type MessageAction,
    type MessageAddress,
    type MessageScheme,
    type MessageBodyProps,
    type MessageHeaderProps,
} from './components/message-reader';
export {
    TimelineRows,
    type TimelineBlock,
    type TimelineBlockScope,
    type TimelineRow,
    type TimelineRowsAnswer,
    type TimelineRowsChange,
    type TimelineRowsTone,
    type TimelineRowsProps,
} from './components/timeline-rows';
export {
    AvailabilityGrid,
    type AvailabilityBlock,
    type AvailabilityBlockPress,
    type AvailabilityClosure,
    type AvailabilityDayMark,
    type AvailabilityDraft,
    type AvailabilityRow,
    type AvailabilityRowScope,
    type AvailabilitySlot,
    type AvailabilitySuggestion,
    type AvailabilityTone,
    type AvailabilityGridProps,
} from './components/availability-grid';
export {
    StatTile,
    StatSummary,
    type StatTileTrend,
    type StatTileState,
    type StatTileProps,
    type StatSummaryProps,
} from './components/stat-tile';
export {
    Stepper,
    type StepperStep,
    type StepperState,
    type StepperProps,
} from './components/stepper';
export { Tabs, type TabItem, type TabsChange, type TabsProps } from './components/tabs';
export { TimerChip, type TimerChipState, type TimerChipProps } from './components/timer-chip';
export {
    Timeline,
    TimelineEntry,
    type TimelineDensity,
    type TimelineGroupToggle,
    type TimelineItem,
    type TimelineState,
    type TimelineTransition,
    type TimelineProps,
    type TimelineEntryProps,
} from './components/timeline';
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
    type TableBodyProps,
    type TableCaptionProps,
    type TableCellProps,
    type TableEmptyProps,
    type TableFooterProps,
    type TableHeadProps,
    type TableHeaderProps,
    type TableRowProps,
} from './components/table';
export {
    LimitedTextarea,
    Textarea,
    TextLimitCounter,
    textLength,
    textLimitFieldClass,
    textLimitState,
    type TextLimitState,
    type LimitedTextareaProps,
    type TextareaProps,
    type TextLimitCounterProps,
} from './components/textarea';
export { TimePicker, type TimePickerProps } from './components/time-picker';
export { ToastHost, type ToastHostProps } from './components/toast';
export { Tooltip, type TooltipProps } from './components/tooltip';
export { Breadcrumbs, type BreadcrumbItem, type BreadcrumbsProps } from './components/breadcrumbs';
export {
    IdleTimer,
    SessionDialogs,
    type IdleTimerProps,
    type SessionDialogsProps,
} from './components/session';
export {
    AutoFillDialog,
    type AutoFillDialogHandle,
    type AutoFillDialogProps,
} from './components/autofill';
export { UpdateNotice, type UpdateNoticeProps } from './components/update-notice';
export { UserMenu, type UserMenuProps } from './components/user-menu';
export type { UserMenuItem } from './components/user-menu';
// The comment family, less its composer, which ships from its own subpath because its module
// graph reaches a family carrying optional peers (ADR 0014).
//
// `components/comments/index.ts` carries the whole reason and names the precedent. It is NOT
// repeated here on purpose: `entry.test.ts` reads THIS FILE as text and refuses the name of any
// door in it, comments included — which is the gate doing its job, since a barrel that mentions
// a door is one edit away from exporting it.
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
export {
    ResultWindow,
    ResultWindowTrigger,
    type ResultWindowProps,
    type ResultWindowTriggerProps,
} from './components/result-window';
export type { ResultLeading, ResultRow, ResultSection } from './components/result-window';
export {
    UPDATE_POLL_MS,
    createUpdateCheck,
    type UpdateCheck,
    type UpdateCheckOptions,
} from './lib/updateCheck';
export {
    IDLE_TIMER_ORANGE_MS,
    SESSION_KEEPALIVE_MS,
    SESSION_MARGIN_MS,
    SESSION_WARNING_MS,
    createSessionMonitor,
    formatIdleRemaining,
    formatRemaining,
    type KeepAliveResult,
    type SessionEndReason,
    type SessionMonitor,
    type SessionMonitorOptions,
    type SessionPhase,
} from './lib/sessionMonitor';
export { cn } from './lib/cn';
export { useBreakpoint } from './lib/useBreakpoint';
export { createUiLabels, provideUiLabels, useUiLabels } from './labels';
export { createUiLanguage, provideUiLanguage, useUiLanguage } from './language';
export {
    createLinkDoor,
    provideLinkDoor,
    type LinkAddressProp,
    type LinkDoor,
    type LinkTarget,
} from './linkDoor';
export {
    createPortalTarget,
    providePortalTarget,
    usePortalTarget,
    type PortalRotation,
    type PortalTarget,
    type PortalTargetOptions,
} from './portalTarget';
export { useToasts } from './toasts';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from './attributes';
