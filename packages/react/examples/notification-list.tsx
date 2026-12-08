import { NotificationList } from '@noix-dev/brix-react';

const items = [
    { id: 'W-1043', readAt: null },
    { id: 'W-1044', readAt: '2026-12-07T09:00:00Z' },
];
const filters = [{ key: 'all', label: 'All' }];

export function Example() {
    return (
        <NotificationList
            items={items}
            filters={filters}
            activeFilter="all"
            row={({ item }) => <>Job {item.id} is ready</>}
        />
    );
}
