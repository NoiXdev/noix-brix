/**
 * The pages this application has, without their views: the path of each and, for a family's
 * page, the family. The Vue playground's framework switch needs the list to tell which pages
 * its counterpart can open, and it compiles this file, so it holds no import: a view would pull
 * JSX into the Vue build.
 *
 * It restates `routes.ts` in the same order. `routes.test.ts` holds the two equal, and
 * `catalogue.test.ts` holds the family count to `portedCount`, so a page added to one side only
 * fails there. Add an entry here in the commit that adds the route.
 */
export interface PortedPage {
    path: string;
    family?: string;
}

export const portedPages: readonly PortedPage[] = [
    { path: '/address-field', family: 'address-field' },
    { path: '/appearance', family: 'appearance-picker' },
    { path: '/autofill', family: 'autofill' },
    { path: '/badge', family: 'badge' },
    { path: '/breadcrumbs', family: 'breadcrumbs' },
    { path: '/stepper', family: 'stepper' },
    { path: '/button', family: 'button' },
    { path: '/build-stamp', family: 'build-stamp' },
    { path: '/status-dot', family: 'status-dot' },
    { path: '/callout', family: 'callout' },
    { path: '/card', family: 'card' },
    { path: '/chart', family: 'chart' },
    { path: '/segmented-bar', family: 'segmented-bar' },
    { path: '/sparkline', family: 'sparkline' },
    { path: '/stat-tile', family: 'stat-tile' },
    { path: '/json-viewer', family: 'json-viewer' },
    { path: '/diff-view', family: 'diff-view' },
    { path: '/log-viewer', family: 'log-viewer' },
    { path: '/checkbox', family: 'checkbox' },
    { path: '/change-diff', family: 'change-diff' },
    { path: '/chip', family: 'chip' },
    { path: '/copy', family: 'copy' },
    { path: '/code-editor', family: 'code-editor' },
    { path: '/colour-picker', family: 'colour-picker' },
    { path: '/combobox', family: 'combobox' },
    { path: '/comments', family: 'comments' },
    { path: '/confirm-dialog', family: 'confirm-dialog' },
    { path: '/containers', family: 'containers' },
    { path: '/data-table', family: 'data-table' },
    { path: '/date-picker', family: 'date-picker' },
    { path: '/date-range-picker', family: 'date-range-picker' },
    { path: '/date-time-picker', family: 'date-time-picker' },
    { path: '/description-list', family: 'description-list' },
    { path: '/dialog', family: 'dialog' },
    { path: '/dropdown', family: 'dropdown' },
    { path: '/file-preview', family: 'file-preview' },
    { path: '/file-upload', family: 'file-upload' },
    { path: '/filter-menu', family: 'filter-check-menu' },
    { path: '/sortable-list', family: 'sortable-list' },
    { path: '/board', family: 'board' },
    { path: '/repeatable-rows', family: 'repeatable-rows' },
    { path: '/form-field', family: 'form-field' },
    { path: '/frame-centred' },
    { path: '/frame-sidebar' },
    { path: '/frames', family: 'frames' },
    { path: '/icon-picker', family: 'icon-picker' },
    { path: '/image-crop-dialog', family: 'image-crop-dialog' },
    { path: '/image-upload', family: 'image-upload' },
    { path: '/input', family: 'input' },
    { path: '/keycap', family: 'keycap' },
    { path: '/spinner', family: 'spinner' },
    { path: '/label', family: 'label' },
    { path: '/menu', family: 'menu' },
    { path: '/morph-select', family: 'morph-select' },
    { path: '/nav', family: 'nav' },
    { path: '/notification-list', family: 'notification-list' },
    { path: '/pagination', family: 'pagination' },
    { path: '/pin-field', family: 'pin-field' },
    { path: '/duration-field', family: 'duration-field' },
    { path: '/popover-panel', family: 'popover-panel' },
    { path: '/rating', family: 'rating' },
    { path: '/record-avatar', family: 'record-avatar' },
    { path: '/empty-state', family: 'empty-state' },
    { path: '/disclosure', family: 'disclosure' },
    { path: '/relative-time', family: 'relative-time' },
    { path: '/result-window', family: 'result-window' },
    { path: '/rich-editor', family: 'rich-editor' },
    { path: '/row-actions', family: 'row-actions' },
    { path: '/search-select', family: 'search-select' },
    { path: '/multi-select', family: 'multi-select' },
    { path: '/tag-input', family: 'tag-input' },
    { path: '/segmented-choice', family: 'segmented-choice' },
    { path: '/radio-group', family: 'radio-group' },
    { path: '/select', family: 'select' },
    { path: '/session', family: 'session' },
    { path: '/timeline', family: 'timeline' },
    { path: '/timer-chip', family: 'timer-chip' },
    { path: '/split-button', family: 'split-button' },
    { path: '/switch', family: 'switch' },
    { path: '/table', family: 'table' },
    { path: '/tabs', family: 'tabs' },
    { path: '/textarea', family: 'textarea' },
    { path: '/time-picker', family: 'time-picker' },
    { path: '/toast', family: 'toast' },
    { path: '/tooltip', family: 'tooltip' },
    { path: '/update-notice', family: 'update-notice' },
    { path: '/user-menu', family: 'user-menu' },
];

/** Pages with a family are the ported families; the rest are pages of the Vue catalogue's groups of pages. */
export const portedFamilyCount: number = portedPages.filter(
    (page) => page.family !== undefined,
).length;
