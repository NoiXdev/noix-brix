import { NavSidebar, type NavNode } from '@noix-dev/brix-react';

const items: NavNode[] = [
    { label: 'Repair jobs', to: '/jobs' },
    { label: 'Parts', to: '/parts' },
];

export function Example() {
    return (
        <NavSidebar
            aria-label="Workshop"
            items={items}
            current="/jobs"
            onNavigate={(to, event) => {
                event.preventDefault();
                window.history.pushState(null, '', to);
            }}
        />
    );
}
