/**
 * Every component family the playground will demonstrate, and every page, in one list.
 *
 * The sidebar and the router must read one list, or a family marked shipped renders a dead
 * link. `route` is the route NAME in `routes.ts` (not a path), and is present exactly when
 * the entry is `shipped`; `catalogue.test.ts` holds both directions of that to the router.
 *
 * Groups marked `pages: true` hold pages rather than component families, so they do not
 * count towards `familyCount`. The group titles and entry names are the labels a reader sees.
 */
export type FamilyStatus = 'shipped' | 'to-port' | 'to-build';

export interface CatalogueEntry {
    name: string;
    status: FamilyStatus;
    route?: string;
}

export interface CatalogueGroup {
    title: string;
    pages?: true;
    entries: CatalogueEntry[];
}

const shipped = (name: string, route: string): CatalogueEntry => ({
    name,
    status: 'shipped',
    route,
});

export const catalogue: CatalogueGroup[] = [
    {
        title: 'Foundations',
        pages: true,
        entries: [shipped('Overview', 'overview')],
    },
    {
        title: 'Controls',
        entries: [
            shipped('Input', 'input'),
            shipped('Textarea', 'textarea'),
            shipped('Label', 'label'),
            shipped('Select', 'select'),
            shipped('Combobox', 'combobox'),
            shipped('Search select', 'search-select'),
            shipped('Time zone select', 'time-zone-select'),
            shipped('Multi select', 'multi-select'),
            shipped('Tag input', 'tag-input'),
            shipped('Recipient field', 'recipient-field'),
            shipped('Search field', 'search-field'),
            shipped('Morph select', 'morph-select'),
            shipped('Checkbox', 'checkbox'),
            shipped('Switch', 'switch'),
            shipped('Segmented choice', 'segmented-choice'),
            shipped('Radio group', 'radio-group'),
            shipped('Rating', 'rating'),
            shipped('Slider', 'slider'),
            shipped('File preview', 'file-preview'),
            shipped('Form field', 'form-field'),
            shipped('Repeatable rows', 'repeatable-rows'),
            shipped('Duration field', 'duration-field'),
            shipped('Location field', 'location-field'),
            shipped('Location map', 'location-map'),
            shipped('Money field', 'money-field'),
            shipped('IP field', 'ip-field'),
            shipped('Web address field', 'web-address-field'),
            shipped('Cron field', 'cron-field'),
            shipped('Settings', 'settings'),
            shipped('Save bar', 'save-bar'),
            shipped('Selection bar', 'selection-bar'),
        ],
    },
    {
        title: 'Display',
        entries: [
            shipped('Badge', 'badge'),
            shipped('Button', 'button'),
            shipped('Callout', 'callout'),
            shipped('Card', 'card'),
            shipped('Change diff', 'change-diff'),
            shipped('Chip', 'chip'),
            shipped('Copy', 'copy'),
            shipped('Description list', 'description-list'),
            shipped('Empty state', 'empty-state'),
            shipped('Record avatar', 'record-avatar'),
            shipped('Keycap', 'keycap'),
            shipped('Prose', 'prose'),
            shipped('Point map', 'point-map'),
            shipped('QR code', 'qr-code'),
            shipped('Relative time', 'relative-time'),
            shipped('Spinner', 'spinner'),
            shipped('Progress bar', 'progress-bar'),
            shipped('Timeline', 'timeline'),
        ],
    },
    {
        title: 'Structure & overlays',
        entries: [
            shipped('Dialog', 'dialog'),
            shipped('Confirm dialog', 'confirm-dialog'),
            shipped('Tabs', 'tabs'),
            shipped('Table', 'table'),
            shipped('Pagination', 'pagination'),
            shipped('Split button', 'split-button'),
            shipped('Toast', 'toast'),
            shipped('Popover panel', 'popover-panel'),
            shipped('Tooltip', 'tooltip'),
            shipped('Disclosure', 'disclosure'),
            shipped('Menu', 'menu'),
            shipped('Dropdown', 'dropdown'),
            shipped('Row actions', 'row-actions'),
            shipped('Context menu', 'context-menu'),
            shipped('Frames', 'frames'),
            shipped('Containers', 'containers'),
            shipped('Navigation', 'nav'),
            shipped('Tree navigation', 'tree-nav'),
            shipped('Breadcrumbs', 'breadcrumbs'),
            shipped('Stepper', 'stepper'),
            shipped('Section nav', 'section-nav'),
            shipped('Detail layout', 'detail-layout'),
            shipped('Page header', 'page-header'),
            shipped('Panel stack', 'panel-stack'),
        ],
    },
    {
        title: 'Date & time',
        entries: [
            shipped('Date picker', 'date-picker'),
            shipped('Date range', 'date-range-picker'),
            shipped('Date + time', 'date-time-picker'),
            shipped('Time picker', 'time-picker'),
            shipped('Calendar view', 'calendar-view'),
            shipped('Month navigator', 'month-navigator'),
            shipped('Availability grid', 'availability-grid'),
            shipped('Timeline rows', 'timeline-rows'),
            shipped('Gantt chart', 'gantt-chart'),
            shipped('Recurrence', 'recurrence-field'),
        ],
    },
    {
        title: 'Files & media',
        entries: [
            shipped('File upload', 'file-upload'),
            shipped('Drop area', 'drop-area'),
            shipped('Image upload', 'image-upload'),
            shipped('Image crop', 'image-crop-dialog'),
        ],
    },
    {
        title: 'Editors',
        entries: [shipped('Rich editor', 'rich-editor'), shipped('Code editor', 'code-editor')],
    },
    {
        title: 'More pickers',
        entries: [
            shipped('Colour picker', 'colour-picker'),
            shipped('Icon picker', 'icon-picker'),
            shipped('PIN field', 'pin-field'),
            shipped('Numeric keypad', 'numeric-keypad'),
            shipped('Address field', 'address-field'),
        ],
    },
    {
        title: 'Data',
        entries: [
            shipped('Data table', 'data-table'),
            shipped('Tile grid', 'tile-grid'),
            shipped('Chart', 'chart'),
            shipped('Segmented bar', 'segmented-bar'),
            shipped('Pie chart', 'pie-chart'),
            shipped('Heatmap', 'heatmap'),
            shipped('Treemap and sunburst', 'treemap-chart'),
            shipped('Sankey chart', 'sankey-chart'),
            shipped('Radar chart', 'radar-chart'),
            shipped('Distribution chart', 'distribution-chart'),
            shipped('Funnel chart', 'funnel-chart'),
            shipped('Waterfall chart', 'waterfall-chart'),
            shipped('Meter', 'meter'),
            shipped('Sparkline', 'sparkline'),
            shipped('Stat tile', 'stat-tile'),
            shipped('JSON viewer', 'json-viewer'),
            shipped('Diff view', 'diff-view'),
            shipped('Log viewer', 'log-viewer'),
            shipped('Filter menu', 'filter-check-menu'),
            shipped('Sortable list', 'sortable-list'),
            shipped('Sortable tree', 'sortable-tree'),
            shipped('Tree diagram', 'tree-diagram'),
            shipped('Network graph', 'network-graph'),
            shipped('Board', 'board'),
            shipped('Dashboard grid', 'dashboard-grid'),
            shipped('Filter bar', 'filter-bar'),
            shipped('Rule builder', 'rule-builder'),
            shipped('Workflow builder', 'workflow-builder'),
            shipped('Message list', 'message-list'),
            shipped('Message reader', 'message-reader'),
        ],
    },
    {
        title: 'Application',
        entries: [
            shipped('Session', 'session'),
            shipped('Timer chip', 'timer-chip'),
            shipped('User menu', 'user-menu'),
            shipped('Notification list', 'notification-list'),
            shipped('Task list', 'task-list'),
            shipped('Comments', 'comments'),
            shipped('Chat', 'chat'),
            shipped('Result window', 'result-window'),
            shipped('Build stamp', 'build-stamp'),
            shipped('Status dot', 'status-dot'),
            shipped('Presence', 'presence'),
            shipped('Update notice', 'update-notice'),
            shipped('Autofill', 'autofill'),
            shipped('Blocking screen', 'blocking-screen'),
        ],
    },
    {
        title: 'Appearance',
        entries: [shipped('Appearance picker', 'appearance')],
    },
    {
        title: 'Patterns',
        pages: true,
        entries: [
            shipped('Jobs table', 'jobs'),
            shipped('Job record', 'job'),
            shipped('Frame sidebar', 'frame-sidebar'),
            shipped('Frame list and detail', 'frame-list-detail'),
            shipped('Frame centred', 'frame-centred'),
        ],
    },
];

const families = catalogue.filter((group) => !group.pages).flatMap((group) => group.entries);

export const familyCount = families.length;
export const shippedCount = families.filter((entry) => entry.status === 'shipped').length;
