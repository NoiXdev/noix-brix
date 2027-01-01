import type { RouteRecordRaw } from 'vue-router';

declare module 'vue-router' {
    interface RouteMeta {
        /** The label of the page in the chrome. */
        nav?: string;
        /**
         * A page that draws without the family page's bordered column and without the shell's
         * width and padding. The playground's header and catalogue stay: only a frame needs the
         * room, and a reader on it still needs a way to another page.
         */
        bleed?: true;
    }
}

/**
 * Every page of the playground, and the navigation, from one list.
 *
 * `meta.nav` is the label of a page, and every route carries one on purpose: a route added
 * without a label would be a page nobody can name from the chrome and nobody notices is
 * there. `routes.test.ts` holds the table to it; the sidebar itself is read from
 * `catalogue.ts`, which `catalogue.test.ts` holds to this table.
 *
 * The components are loaded lazily, and the suite awaits every loader — so a path that no
 * longer resolves fails the test run instead of failing in the browser on the one route
 * the person checking happened not to click.
 *
 * `satisfies` rather than a type annotation: it proves the table is something
 * `createRouter` accepts while keeping the inferred element type, which is what lets a
 * test read `meta.nav` without a cast.
 */
export const routes = [
    {
        path: '/',
        name: 'overview',
        meta: { nav: 'Overview' },
        component: () => import('./views/OverviewView.vue'),
    },
    {
        path: '/button',
        name: 'button',
        meta: { nav: 'Button' },
        component: () => import('./views/ButtonView.vue'),
    },
    {
        path: '/card',
        name: 'card',
        meta: { nav: 'Card' },
        component: () => import('./views/CardView.vue'),
    },
    {
        path: '/badge',
        name: 'badge',
        meta: { nav: 'Badge' },
        component: () => import('./views/BadgeView.vue'),
    },
    {
        path: '/input',
        name: 'input',
        meta: { nav: 'Input' },
        component: () => import('./views/InputView.vue'),
    },
    {
        path: '/textarea',
        name: 'textarea',
        meta: { nav: 'Textarea' },
        component: () => import('./views/TextareaView.vue'),
    },
    {
        path: '/session',
        name: 'session',
        meta: { nav: 'Session' },
        component: () => import('./views/SessionView.vue'),
    },
    {
        path: '/user-menu',
        name: 'user-menu',
        meta: { nav: 'User menu' },
        component: () => import('./views/UserMenuView.vue'),
    },
    {
        path: '/notification-list',
        name: 'notification-list',
        meta: { nav: 'Notification list' },
        component: () => import('./views/NotificationListView.vue'),
    },
    {
        path: '/task-list',
        name: 'task-list',
        meta: { nav: 'Task list' },
        component: () => import('./views/TaskListView.vue'),
    },
    {
        path: '/comments',
        name: 'comments',
        meta: { nav: 'Comments' },
        component: () => import('./views/CommentsView.vue'),
    },
    {
        path: '/chat',
        name: 'chat',
        meta: { nav: 'Chat' },
        component: () => import('./views/ChatView.vue'),
    },
    {
        path: '/result-window',
        name: 'result-window',
        meta: { nav: 'Result window' },
        component: () => import('./views/ResultWindowView.vue'),
    },
    {
        path: '/autofill',
        name: 'autofill',
        meta: { nav: 'Autofill' },
        component: () => import('./views/AutofillView.vue'),
    },
    {
        path: '/blocking-screen',
        name: 'blocking-screen',
        meta: { nav: 'Blocking screen' },
        component: () => import('./views/BlockingScreenView.vue'),
    },
    {
        path: '/build-stamp',
        name: 'build-stamp',
        meta: { nav: 'Build stamp' },
        component: () => import('./views/BuildStampView.vue'),
    },
    {
        path: '/status-dot',
        name: 'status-dot',
        meta: { nav: 'Status dot' },
        component: () => import('./views/StatusDotView.vue'),
    },
    {
        path: '/presence',
        name: 'presence',
        meta: { nav: 'Presence' },
        component: () => import('./views/PresenceView.vue'),
    },
    {
        path: '/prose',
        name: 'prose',
        meta: { nav: 'Prose' },
        component: () => import('./views/ProseView.vue'),
    },
    {
        path: '/update-notice',
        name: 'update-notice',
        meta: { nav: 'Update notice' },
        component: () => import('./views/UpdateNoticeView.vue'),
    },
    {
        path: '/label',
        name: 'label',
        meta: { nav: 'Label' },
        component: () => import('./views/LabelView.vue'),
    },
    {
        path: '/form-field',
        name: 'form-field',
        meta: { nav: 'Form field' },
        component: () => import('./views/FormFieldView.vue'),
    },
    {
        path: '/repeatable-rows',
        name: 'repeatable-rows',
        meta: { nav: 'Repeatable rows' },
        component: () => import('./views/RepeatableRowsView.vue'),
    },
    {
        path: '/duration-field',
        name: 'duration-field',
        meta: { nav: 'Duration field' },
        component: () => import('./views/DurationFieldView.vue'),
    },
    {
        path: '/recurrence-field',
        name: 'recurrence-field',
        meta: { nav: 'Recurrence' },
        component: () => import('./views/RecurrenceFieldView.vue'),
    },
    {
        path: '/location-field',
        name: 'location-field',
        meta: { nav: 'Location field' },
        component: () => import('./views/LocationFieldView.vue'),
    },
    {
        path: '/location-map',
        name: 'location-map',
        meta: { nav: 'Location map' },
        component: () => import('./views/LocationMapView.vue'),
    },
    {
        path: '/point-map',
        name: 'point-map',
        meta: { nav: 'Point map' },
        component: () => import('./views/PointMapView.vue'),
    },
    {
        path: '/cron-field',
        name: 'cron-field',
        meta: { nav: 'Cron field' },
        component: () => import('./views/CronFieldView.vue'),
    },
    {
        path: '/money-field',
        name: 'money-field',
        meta: { nav: 'Money field' },
        component: () => import('./views/MoneyFieldView.vue'),
    },
    {
        path: '/ip-field',
        name: 'ip-field',
        meta: { nav: 'IP field' },
        component: () => import('./views/IpFieldView.vue'),
    },
    {
        path: '/web-address-field',
        name: 'web-address-field',
        meta: { nav: 'Web address field' },
        component: () => import('./views/WebAddressFieldView.vue'),
    },
    {
        path: '/settings',
        name: 'settings',
        meta: { nav: 'Settings' },
        component: () => import('./views/SettingsView.vue'),
    },
    {
        path: '/save-bar',
        name: 'save-bar',
        meta: { nav: 'Save bar' },
        component: () => import('./views/SaveBarView.vue'),
    },
    {
        path: '/selection-bar',
        name: 'selection-bar',
        meta: { nav: 'Selection bar' },
        component: () => import('./views/SelectionBarView.vue'),
    },
    {
        path: '/checkbox',
        name: 'checkbox',
        meta: { nav: 'Checkbox' },
        component: () => import('./views/CheckboxView.vue'),
    },
    {
        path: '/select',
        name: 'select',
        meta: { nav: 'Select' },
        component: () => import('./views/SelectView.vue'),
    },
    {
        path: '/switch',
        name: 'switch',
        meta: { nav: 'Switch' },
        component: () => import('./views/SwitchView.vue'),
    },
    {
        path: '/nav',
        name: 'nav',
        meta: { nav: 'Navigation' },
        component: () => import('./views/NavView.vue'),
    },
    {
        path: '/tree-nav',
        name: 'tree-nav',
        meta: { nav: 'Tree navigation' },
        component: () => import('./views/TreeNavView.vue'),
    },
    {
        path: '/combobox',
        name: 'combobox',
        meta: { nav: 'Combobox' },
        component: () => import('./views/ComboboxView.vue'),
    },
    {
        path: '/search-select',
        name: 'search-select',
        meta: { nav: 'Search select' },
        component: () => import('./views/SearchSelectView.vue'),
    },
    {
        path: '/time-zone-select',
        name: 'time-zone-select',
        meta: { nav: 'Time zone select' },
        component: () => import('./views/TimeZoneSelectView.vue'),
    },
    {
        path: '/multi-select',
        name: 'multi-select',
        meta: { nav: 'Multi select' },
        component: () => import('./views/MultiSelectView.vue'),
    },
    {
        path: '/tag-input',
        name: 'tag-input',
        meta: { nav: 'Tag input' },
        component: () => import('./views/TagInputView.vue'),
    },
    {
        path: '/recipient-field',
        name: 'recipient-field',
        meta: { nav: 'Recipient field' },
        component: () => import('./views/RecipientFieldView.vue'),
    },
    {
        path: '/morph-select',
        name: 'morph-select',
        meta: { nav: 'Morph select' },
        component: () => import('./views/MorphSelectView.vue'),
    },
    {
        path: '/segmented-choice',
        name: 'segmented-choice',
        meta: { nav: 'Segmented choice' },
        component: () => import('./views/SegmentedChoiceView.vue'),
    },
    {
        path: '/radio-group',
        name: 'radio-group',
        meta: { nav: 'Radio group' },
        component: () => import('./views/RadioGroupView.vue'),
    },
    {
        path: '/rating',
        name: 'rating',
        meta: { nav: 'Rating' },
        component: () => import('./views/RatingView.vue'),
    },
    {
        path: '/slider',
        name: 'slider',
        meta: { nav: 'Slider' },
        component: () => import('./views/SliderView.vue'),
    },
    {
        path: '/file-preview',
        name: 'file-preview',
        meta: { nav: 'File preview' },
        component: () => import('./views/FilePreviewView.vue'),
    },
    {
        path: '/record-avatar',
        name: 'record-avatar',
        meta: { nav: 'Record avatar' },
        component: () => import('./views/RecordAvatarView.vue'),
    },
    {
        path: '/change-diff',
        name: 'change-diff',
        meta: { nav: 'Change diff' },
        component: () => import('./views/ChangeDiffView.vue'),
    },
    {
        path: '/description-list',
        name: 'description-list',
        meta: { nav: 'Description list' },
        component: () => import('./views/DescriptionListView.vue'),
    },
    {
        path: '/chip',
        name: 'chip',
        meta: { nav: 'Chip' },
        component: () => import('./views/ChipView.vue'),
    },
    {
        path: '/copy',
        name: 'copy',
        meta: { nav: 'Copy' },
        component: () => import('./views/CopyView.vue'),
    },
    {
        path: '/qr-code',
        name: 'qr-code',
        meta: { nav: 'QR code' },
        component: () => import('./views/QrCodeView.vue'),
    },
    {
        path: '/keycap',
        name: 'keycap',
        meta: { nav: 'Keycap' },
        component: () => import('./views/KeycapView.vue'),
    },
    {
        path: '/filter-bar',
        name: 'filter-bar',
        meta: { nav: 'Filter bar' },
        component: () => import('./views/FilterBarView.vue'),
    },
    {
        path: '/rule-builder',
        name: 'rule-builder',
        meta: { nav: 'Rule builder' },
        component: () => import('./views/RuleBuilderView.vue'),
    },
    {
        path: '/workflow-builder',
        name: 'workflow-builder',
        meta: { nav: 'Workflow builder' },
        component: () => import('./views/WorkflowBuilderView.vue'),
    },
    {
        path: '/message-list',
        name: 'message-list',
        meta: { nav: 'Message list' },
        component: () => import('./views/MessageListView.vue'),
    },
    {
        path: '/message-reader',
        name: 'message-reader',
        meta: { nav: 'Message reader' },
        component: () => import('./views/MessageReaderView.vue'),
    },
    {
        path: '/search-field',
        name: 'search-field',
        meta: { nav: 'Search field' },
        component: () => import('./views/SearchFieldView.vue'),
    },
    {
        path: '/spinner',
        name: 'spinner',
        meta: { nav: 'Spinner' },
        component: () => import('./views/SpinnerView.vue'),
    },
    {
        path: '/callout',
        name: 'callout',
        meta: { nav: 'Callout' },
        component: () => import('./views/CalloutView.vue'),
    },
    {
        path: '/disclosure',
        name: 'disclosure',
        meta: { nav: 'Disclosure' },
        component: () => import('./views/DisclosureView.vue'),
    },
    {
        path: '/empty-state',
        name: 'empty-state',
        meta: { nav: 'Empty state' },
        component: () => import('./views/EmptyStateView.vue'),
    },
    {
        path: '/relative-time',
        name: 'relative-time',
        meta: { nav: 'Relative time' },
        component: () => import('./views/RelativeTimeView.vue'),
    },
    {
        path: '/tooltip',
        name: 'tooltip',
        meta: { nav: 'Tooltip' },
        component: () => import('./views/TooltipView.vue'),
    },
    {
        path: '/breadcrumbs',
        name: 'breadcrumbs',
        meta: { nav: 'Breadcrumbs' },
        component: () => import('./views/BreadcrumbsView.vue'),
    },
    {
        path: '/stepper',
        name: 'stepper',
        meta: { nav: 'Stepper' },
        component: () => import('./views/StepperView.vue'),
    },
    {
        path: '/section-nav',
        name: 'section-nav',
        meta: { nav: 'Section nav' },
        component: () => import('./views/SectionNavView.vue'),
    },
    {
        path: '/detail-layout',
        name: 'detail-layout',
        meta: { nav: 'Detail layout' },
        component: () => import('./views/DetailLayoutView.vue'),
    },
    {
        path: '/page-header',
        name: 'page-header',
        meta: { nav: 'Page header' },
        component: () => import('./views/PageHeaderView.vue'),
    },
    {
        path: '/panel-stack',
        name: 'panel-stack',
        meta: { nav: 'Panel stack' },
        component: () => import('./views/PanelStackView.vue'),
    },
    {
        path: '/dialog',
        name: 'dialog',
        meta: { nav: 'Dialog' },
        component: () => import('./views/DialogView.vue'),
    },
    {
        path: '/confirm-dialog',
        name: 'confirm-dialog',
        meta: { nav: 'Confirm dialog' },
        component: () => import('./views/ConfirmDialogView.vue'),
    },
    {
        path: '/tabs',
        name: 'tabs',
        meta: { nav: 'Tabs' },
        component: () => import('./views/TabsView.vue'),
    },
    {
        path: '/table',
        name: 'table',
        meta: { nav: 'Table' },
        component: () => import('./views/TableView.vue'),
    },
    {
        path: '/data-table',
        name: 'data-table',
        meta: { nav: 'Data table' },
        component: () => import('./views/DataTableView.vue'),
    },
    {
        path: '/tile-grid',
        name: 'tile-grid',
        meta: { nav: 'Tile grid' },
        component: () => import('./views/TileGridView.vue'),
    },
    {
        path: '/chart',
        name: 'chart',
        meta: { nav: 'Chart' },
        component: () => import('./views/ChartView.vue'),
    },
    {
        path: '/progress-bar',
        name: 'progress-bar',
        meta: { nav: 'Progress bar' },
        component: () => import('./views/ProgressBarView.vue'),
    },
    {
        path: '/meter',
        name: 'meter',
        meta: { nav: 'Meter' },
        component: () => import('./views/MeterView.vue'),
    },
    {
        path: '/heatmap',
        name: 'heatmap',
        meta: { nav: 'Heatmap' },
        component: () => import('./views/HeatmapView.vue'),
    },
    {
        path: '/treemap-chart',
        name: 'treemap-chart',
        meta: { nav: 'Treemap and sunburst' },
        component: () => import('./views/TreemapChartView.vue'),
    },
    {
        path: '/radar-chart',
        name: 'radar-chart',
        meta: { nav: 'Radar chart' },
        component: () => import('./views/RadarChartView.vue'),
    },
    {
        path: '/distribution-chart',
        name: 'distribution-chart',
        meta: { nav: 'Distribution chart' },
        component: () => import('./views/DistributionChartView.vue'),
    },
    {
        path: '/funnel-chart',
        name: 'funnel-chart',
        meta: { nav: 'Funnel chart' },
        component: () => import('./views/FunnelChartView.vue'),
    },
    {
        path: '/waterfall-chart',
        name: 'waterfall-chart',
        meta: { nav: 'Waterfall chart' },
        component: () => import('./views/WaterfallChartView.vue'),
    },
    {
        path: '/pie-chart',
        name: 'pie-chart',
        meta: { nav: 'Pie chart' },
        component: () => import('./views/PieChartView.vue'),
    },
    {
        path: '/sankey-chart',
        name: 'sankey-chart',
        meta: { nav: 'Sankey chart' },
        component: () => import('./views/SankeyChartView.vue'),
    },
    {
        path: '/segmented-bar',
        name: 'segmented-bar',
        meta: { nav: 'Segmented bar' },
        component: () => import('./views/SegmentedBarView.vue'),
    },
    {
        path: '/sparkline',
        name: 'sparkline',
        meta: { nav: 'Sparkline' },
        component: () => import('./views/SparklineView.vue'),
    },
    {
        path: '/stat-tile',
        name: 'stat-tile',
        meta: { nav: 'Stat tile' },
        component: () => import('./views/StatTileView.vue'),
    },
    {
        path: '/json-viewer',
        name: 'json-viewer',
        meta: { nav: 'JSON viewer' },
        component: () => import('./views/JsonViewerView.vue'),
    },
    {
        path: '/diff-view',
        name: 'diff-view',
        meta: { nav: 'Diff view' },
        component: () => import('./views/DiffViewView.vue'),
    },
    {
        path: '/log-viewer',
        name: 'log-viewer',
        meta: { nav: 'Log viewer' },
        component: () => import('./views/LogViewerView.vue'),
    },
    {
        path: '/timeline',
        name: 'timeline',
        meta: { nav: 'Timeline' },
        component: () => import('./views/TimelineView.vue'),
    },
    {
        path: '/timer-chip',
        name: 'timer-chip',
        meta: { nav: 'Timer chip' },
        component: () => import('./views/TimerChipView.vue'),
    },
    {
        path: '/filter-menu',
        name: 'filter-check-menu',
        meta: { nav: 'Filter menu' },
        component: () => import('./views/FilterMenuView.vue'),
    },
    {
        path: '/sortable-list',
        name: 'sortable-list',
        meta: { nav: 'Sortable list' },
        component: () => import('./views/SortableListView.vue'),
    },
    {
        path: '/sortable-tree',
        name: 'sortable-tree',
        meta: { nav: 'Sortable tree' },
        component: () => import('./views/SortableTreeView.vue'),
    },
    {
        path: '/tree-diagram',
        name: 'tree-diagram',
        meta: { nav: 'Tree diagram' },
        component: () => import('./views/TreeDiagramView.vue'),
    },
    {
        path: '/network-graph',
        name: 'network-graph',
        meta: { nav: 'Network graph' },
        component: () => import('./views/NetworkGraphView.vue'),
    },
    {
        path: '/board',
        name: 'board',
        meta: { nav: 'Board' },
        component: () => import('./views/BoardView.vue'),
    },
    {
        path: '/dashboard-grid',
        name: 'dashboard-grid',
        meta: { nav: 'Dashboard grid' },
        component: () => import('./views/DashboardGridView.vue'),
    },
    {
        path: '/pagination',
        name: 'pagination',
        meta: { nav: 'Pagination' },
        component: () => import('./views/PaginationView.vue'),
    },
    {
        path: '/split-button',
        name: 'split-button',
        meta: { nav: 'Split button' },
        component: () => import('./views/SplitButtonView.vue'),
    },
    {
        path: '/context-menu',
        name: 'context-menu',
        meta: { nav: 'Context menu' },
        component: () => import('./views/ContextMenuView.vue'),
    },
    {
        path: '/row-actions',
        name: 'row-actions',
        meta: { nav: 'Row actions' },
        component: () => import('./views/RowActionsView.vue'),
    },
    {
        path: '/toast',
        name: 'toast',
        meta: { nav: 'Toast' },
        component: () => import('./views/ToastView.vue'),
    },
    {
        path: '/appearance',
        name: 'appearance',
        meta: { nav: 'Appearance' },
        component: () => import('./views/AppearanceView.vue'),
    },
    {
        path: '/date-picker',
        name: 'date-picker',
        meta: { nav: 'Date picker' },
        component: () => import('./views/DatePickerView.vue'),
    },
    {
        path: '/date-range-picker',
        name: 'date-range-picker',
        meta: { nav: 'Date range' },
        component: () => import('./views/DateRangePickerView.vue'),
    },
    {
        path: '/date-time-picker',
        name: 'date-time-picker',
        meta: { nav: 'Date + time' },
        component: () => import('./views/DateTimePickerView.vue'),
    },
    {
        path: '/calendar-view',
        name: 'calendar-view',
        meta: { nav: 'Calendar view' },
        component: () => import('./views/CalendarViewView.vue'),
    },
    {
        path: '/gantt-chart',
        name: 'gantt-chart',
        meta: { nav: 'Gantt chart' },
        component: () => import('./views/GanttChartView.vue'),
    },
    {
        path: '/timeline-rows',
        name: 'timeline-rows',
        meta: { nav: 'Timeline rows' },
        component: () => import('./views/TimelineRowsView.vue'),
    },
    {
        path: '/availability-grid',
        name: 'availability-grid',
        meta: { nav: 'Availability grid' },
        component: () => import('./views/AvailabilityGridView.vue'),
    },
    {
        path: '/month-navigator',
        name: 'month-navigator',
        meta: { nav: 'Month navigator' },
        component: () => import('./views/MonthNavigatorView.vue'),
    },
    {
        path: '/time-picker',
        name: 'time-picker',
        meta: { nav: 'Time picker' },
        component: () => import('./views/TimePickerView.vue'),
    },
    {
        path: '/popover-panel',
        name: 'popover-panel',
        meta: { nav: 'Popover panel' },
        component: () => import('./views/PopoverPanelView.vue'),
    },
    {
        path: '/menu',
        name: 'menu',
        meta: { nav: 'Menu' },
        component: () => import('./views/MenuView.vue'),
    },
    {
        path: '/dropdown',
        name: 'dropdown',
        meta: { nav: 'Dropdown' },
        component: () => import('./views/DropdownView.vue'),
    },
    {
        path: '/file-upload',
        name: 'file-upload',
        meta: { nav: 'File upload' },
        component: () => import('./views/FileUploadView.vue'),
    },
    {
        path: '/drop-area',
        name: 'drop-area',
        meta: { nav: 'Drop area' },
        component: () => import('./views/DropAreaView.vue'),
    },
    {
        path: '/image-upload',
        name: 'image-upload',
        meta: { nav: 'Image upload' },
        component: () => import('./views/ImageUploadView.vue'),
    },
    {
        path: '/image-crop-dialog',
        name: 'image-crop-dialog',
        meta: { nav: 'Image crop' },
        component: () => import('./views/ImageCropDialogView.vue'),
    },
    {
        path: '/rich-editor',
        name: 'rich-editor',
        meta: { nav: 'Rich editor' },
        component: () => import('./views/RichEditorView.vue'),
    },
    {
        path: '/code-editor',
        name: 'code-editor',
        meta: { nav: 'Code editor' },
        component: () => import('./views/CodeEditorView.vue'),
    },
    {
        path: '/colour-picker',
        name: 'colour-picker',
        meta: { nav: 'Colour picker' },
        component: () => import('./views/ColourPickerView.vue'),
    },
    {
        path: '/icon-picker',
        name: 'icon-picker',
        meta: { nav: 'Icon picker' },
        component: () => import('./views/IconPickerView.vue'),
    },
    {
        path: '/pin-field',
        name: 'pin-field',
        meta: { nav: 'PIN field' },
        component: () => import('./views/PinFieldView.vue'),
    },
    {
        path: '/numeric-keypad',
        name: 'numeric-keypad',
        meta: { nav: 'Numeric keypad' },
        component: () => import('./views/NumericKeypadView.vue'),
    },
    {
        path: '/address-field',
        name: 'address-field',
        meta: { nav: 'Address field' },
        component: () => import('./views/AddressFieldView.vue'),
    },
    {
        path: '/frames',
        name: 'frames',
        meta: { nav: 'Frames' },
        component: () => import('./views/FramesView.vue'),
    },
    {
        path: '/frame-sidebar',
        name: 'frame-sidebar',
        meta: { nav: 'Frame sidebar', bleed: true },
        component: () => import('./views/FrameSidebarView.vue'),
    },
    {
        path: '/frame-list-detail',
        name: 'frame-list-detail',
        meta: { nav: 'Frame list and detail', bleed: true },
        component: () => import('./views/FrameListDetailView.vue'),
    },
    {
        path: '/frame-centred',
        name: 'frame-centred',
        meta: { nav: 'Frame centred', bleed: true },
        component: () => import('./views/FrameCentredView.vue'),
    },
    {
        path: '/containers',
        name: 'containers',
        meta: { nav: 'Containers' },
        component: () => import('./views/ContainersView.vue'),
    },
    {
        path: '/jobs',
        name: 'jobs',
        meta: { nav: 'Jobs table' },
        component: () => import('./views/JobsView.vue'),
    },
    {
        path: '/jobs/w-1042',
        name: 'job',
        meta: { nav: 'Job record' },
        component: () => import('./views/JobRecordView.vue'),
    },
] satisfies RouteRecordRaw[];

/**
 * Anything else goes to the overview. The image serves `index.html` for every path that is
 * not a file, which is what makes the client-side routes work — but it also means a typo or
 * a stale link reaches the application rather than a 404, and without this the router
 * matches nothing, renders nothing, and leaves a blank page with a console warning as the
 * only sign of what happened.
 *
 * It is kept out of `routes` because every entry there is a page with a navigation label;
 * this one is a fallback, has no label, and must stay last.
 */
export const fallbackRoute = {
    path: '/:pathMatch(.*)*',
    name: 'fallback',
    redirect: '/',
} satisfies RouteRecordRaw;
