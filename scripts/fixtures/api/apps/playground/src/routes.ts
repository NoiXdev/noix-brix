export const routes = [
    { path: '/', name: 'overview', component: () => import('./views/OverviewView.vue') },
    {
        path: '/bell-toggle',
        name: 'bell-toggle',
        component: () => import('./views/BellToggleView.vue'),
    },
    { path: '/parts', name: 'part-list', component: () => import('./views/PartListView.vue') },
];
