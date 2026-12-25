import { PresenceChip, UserMenu } from '@noix-dev/brix-react';

const items = [
    { id: 'jobs', label: 'My repair jobs' },
    { id: 'status', label: 'Change status…' },
    { id: 'settings', label: 'Settings' },
];

export function Example() {
    return (
        <UserMenu name="Mara Quist" items={items} status={<PresenceChip presence="available" />} />
    );
}
