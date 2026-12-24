import { NavSidebar, NavTabBar, type NavNode } from '@noix-dev/brix-react';

const items: NavNode[] = [
    { label: 'Repair jobs', to: '/jobs' },
    { label: 'Parts', to: '/parts' },
    { label: 'Customers', to: '/customers' },
];

export function Example() {
    const navigate = (to: string, event: { preventDefault(): void }) => {
        event.preventDefault();
        window.history.pushState(null, '', to);
    };
    return (
        <>
            <NavSidebar aria-label="Workshop" items={items} current="/jobs" onNavigate={navigate} />
            <NavTabBar label="Workshop" items={items} current="/jobs" onNavigate={navigate} />
        </>
    );
}
