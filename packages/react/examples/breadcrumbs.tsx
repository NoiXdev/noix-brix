import { Breadcrumbs, type BreadcrumbItem } from '@noix-dev/brix-react';

const trail: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/' },
    { label: 'Customers', to: '/customers' },
    { label: 'Mara Linden', to: '/customers/mara-linden' },
    { label: 'Jobs', to: '/customers/mara-linden/jobs' },
    { label: 'Job #1042' },
];

export function Example() {
    return (
        <Breadcrumbs
            items={trail}
            onNavigate={(to, event) => {
                event.preventDefault();
                console.log('go to', to);
            }}
        />
    );
}
