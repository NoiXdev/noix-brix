export { AddressField } from './components/address-field';
// `AppearanceGroup` and `AppearanceOption` are deliberately not re-exported: they describe
// the props of a private child component, which a consumer can neither construct nor pass
// anything to. `AppearanceLayout` is, because it types the `layout` prop.
export {
    AppearancePicker,
    type AppearanceAlign,
    type AppearanceChange,
    type AppearanceGroupName,
    type AppearanceLayout,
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
} from './components/badge';
export {
    Board,
    type BoardCard,
    type BoardColumn,
    type BoardMove,
    type BoardMoveAnswer,
} from './components/board';
export { DashboardGrid } from './components/dashboard-grid';
export { BlockingScreen } from './components/blocking-screen';
export { BuildStamp } from './components/build-stamp';
export { StatusDot, type StatusDotTone } from './components/status-dot';
export {
    Avatar,
    AvatarGroup,
    PresenceChip,
    type AvatarGroupPerson,
    type Presence,
} from './components/presence';
export { Button, buttonVariants, type ButtonVariants } from './components/button';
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
} from './components/card';
export { Callout } from './components/callout';
export { Checkbox } from './components/checkbox';
export { Chip, ChipGroup } from './components/chip';
export { ColourPicker } from './components/colour-picker';
export { Combobox } from './components/combobox';
export { ConfirmDialog } from './components/confirm-dialog';
export { ChangeDiff, type ChangeEntry, type ChangeList } from './components/change-diff';
export { DescriptionList, type DescriptionItem } from './components/description-list';
export { DiffView, type DiffHunk, type DiffLayout, type DiffLine } from './components/diff-view';
export { JsonViewer, type JsonPath, type JsonViewerMask } from './components/json-viewer';
export { LogViewer, type LogLine, type LogTone } from './components/log-viewer';
export { DetailLayout } from './components/detail-layout';
export { CodeSnippet, CopyButton, CopyField } from './components/copy';
export {
    Box,
    Section,
    SectionAction,
    SectionContent,
    SectionDescription,
    SectionHeader,
    SectionTitle,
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
} from './components/dialog';
export type {
    DialogEdge,
    DialogFullscreenBelow,
    DialogInitialFocus,
    DialogSize,
} from './components/dialog';
export { Dropdown, type DropdownItem } from './components/dropdown';
export { FilePreview } from './components/file-preview';
export { FileUpload } from './components/file-upload';
export type { StoredFile } from './components/file-upload';
export { DropArea } from './components/drop-area';
export type { DropAreaRefusal, DropAreaState } from './components/drop-area';
export { FilterCheckMenu, type FilterCheckOption } from './components/filter-check-menu';
export {
    FormField,
    type FormFieldLabelVariant,
    type FormFieldSlotProps,
} from './components/form-field';
export {
    FrameCentred,
    FrameInspector,
    FrameListDetail,
    FrameSidebar,
    FrameSplit,
} from './components/frames';
export { IconPicker } from './components/icon-picker';
export { Input } from './components/input';
export { Keycap } from './components/keycap';
export { Label } from './components/label';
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
} from './components/menu';
export { MorphSelect } from './components/morph-select';
export {
    NavGroup,
    NavItem,
    NavMenuButton,
    NavSection,
    NavSidebar,
    NavTabBar,
    type NavCountTone,
    type NavNode,
} from './components/nav';
export {
    TreeNav,
    TreeNavSection,
    type TreeNavMoveAnswer,
    type TreeNavMoveRequest,
    type TreeNavRow,
    type TreeNavRowEndProps,
} from './components/tree-nav';
export { Pagination } from './components/pagination';
export { PageHeader } from './components/page-header';
export { PinField } from './components/pin-field';
export { NumericKeypad } from './components/numeric-keypad';
export { Prose, ProseTable } from './components/prose';
export { DurationField } from './components/duration-field';
export { LocationField } from './components/location-field';
export type { LocationFieldMapSlotProps } from './components/location-field';
export { CronField } from './components/cron-field';
export { MoneyField } from './components/money-field';
export { PopoverPanel } from './components/popover-panel';
export { Rating } from './components/rating';
export { RelativeTime } from './components/relative-time';
export { EmptyState, Skeleton, SkeletonGroup } from './components/empty-state';
export { Disclosure } from './components/disclosure';
export { RecordAvatar } from './components/record-avatar';
export {
    RowActions,
    type RowAction,
    type RowLinkAction,
    type RowMenuAction,
} from './components/row-actions';
export { SaveBar } from './components/save-bar';
export { ContextMenu } from './components/context-menu';
export {
    SearchSelect,
    type SearchSelectAction,
    type SearchSelectOption,
} from './components/search-select';
export { TimeZoneSelect } from './components/time-zone-select';
export { MultiSelect, type MultiSelectOption } from './components/multi-select';
export { TagInput } from './components/tag-input';
export { RecipientField, RecipientFieldGroup } from './components/recipient-field';
export {
    SectionNav,
    type SectionNavEntry,
    type SectionNavScroller,
} from './components/section-nav';
export {
    SettingsBlock,
    SettingsCard,
    SettingsFigure,
    SettingsList,
    SettingsListItem,
    SettingsRow,
    type SettingsRowSlotProps,
} from './components/settings';
export { SegmentedChoice, type SegmentedOption } from './components/segmented-choice';
export { RadioGroup, ChoiceCards, type RadioOption } from './components/radio-group';
export {
    RepeatableRows,
    KeyValueRows,
    type KeyValueRow,
    type RepeatableRowsColumn,
    type RepeatableRowsField,
    type RepeatableRowsParse,
    type RowErrors,
} from './components/repeatable-rows';
export { Slider } from './components/slider';
export {
    SortableGroup,
    SortableList,
    type SortableItem,
    type SortableMove,
    type SortableMoveAnswer,
} from './components/sortable-list';
export {
    SortableTree,
    type SortableTreeAction,
    type SortableTreeMoveAnswer,
    type SortableTreeMoveRequest,
    type SortableTreeNode,
    type SortableTreeRowEndProps,
} from './components/sortable-tree';
export {
    TreeDiagram,
    type TreeDiagramAction,
    type TreeDiagramMoveAnswer,
    type TreeDiagramMoveRequest,
    type TreeDiagramNode,
    type TreeDiagramNodeSlotProps,
    type TreeDiagramTone,
} from './components/tree-diagram';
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
} from './components/select';
export { SplitButton, type SplitButtonItem } from './components/split-button';
export { Switch, SwitchField } from './components/switch';
export { Sparkline } from './components/sparkline';
export { SegmentedBar, type BarSegment } from './components/segmented-bar';
export { PieChart, type PieCentre, type PieSlice } from './components/pie-chart';
export { Meter, MeterList, type MeterItem } from './components/meter';
export { ProgressBar } from './components/progress-bar';
export { TaskList, TaskTray, type TaskItem } from './components/task-list';
export { Spinner } from './components/spinner';
export { SearchField } from './components/search-field';
export { ActiveFilters, FilterBar, ResultCount, type ActiveFilter } from './components/filter-bar';
export { MessageList, MessageListHead, type MessageListItem } from './components/message-list';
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
} from './components/chat';
export {
    MessageBody,
    MessageHeader,
    type MessageAction,
    type MessageAddress,
    type MessageScheme,
} from './components/message-reader';
export {
    TimelineRows,
    type TimelineBlock,
    type TimelineBlockScope,
    type TimelineRow,
    type TimelineRowsAnswer,
    type TimelineRowsChange,
    type TimelineRowsTone,
} from './components/timeline-rows';
export {
    AvailabilityGrid,
    type AvailabilityBlock,
    type AvailabilityBlockPress,
    type AvailabilityClosure,
    type AvailabilityDraft,
    type AvailabilityRow,
    type AvailabilityRowScope,
    type AvailabilitySlot,
    type AvailabilitySuggestion,
    type AvailabilityTone,
} from './components/availability-grid';
export {
    StatTile,
    StatSummary,
    type StatTileTrend,
    type StatTileState,
} from './components/stat-tile';
export { Stepper, type StepperStep, type StepperState } from './components/stepper';
export { Tabs, type TabItem, type TabsChange } from './components/tabs';
export { TimerChip, type TimerChipState } from './components/timer-chip';
export {
    Timeline,
    TimelineEntry,
    type TimelineDensity,
    type TimelineGroupToggle,
    type TimelineItem,
    type TimelineState,
    type TimelineTransition,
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
} from './components/table';
export {
    LimitedTextarea,
    Textarea,
    TextLimitCounter,
    textLength,
    textLimitFieldClass,
    textLimitState,
    type TextLimitState,
} from './components/textarea';
export { TimePicker } from './components/time-picker';
export { ToastHost } from './components/toast';
export { Tooltip } from './components/tooltip';
export { Breadcrumbs, type BreadcrumbItem } from './components/breadcrumbs';
export { IdleTimer, SessionDialogs } from './components/session';
export { AutoFillDialog, type AutoFillDialogHandle } from './components/autofill';
export { UpdateNotice } from './components/update-notice';
export { UserMenu } from './components/user-menu';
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
    toneInk,
} from './components/comments';
export type {
    CommentEvent,
    CommentLevel,
    CommentNode,
    CommentThreadEntry,
} from './components/comments';
export { NotificationList } from './components/notification-list';
export type { Notification, NotificationFilter } from './components/notification-list';
export { ResultWindow, ResultWindowTrigger } from './components/result-window';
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
    type PortalRotation,
    type PortalTarget,
    type PortalTargetOptions,
} from './portalTarget';
export { useToasts } from './toasts';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from './attributes';
