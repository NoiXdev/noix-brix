import { UserMenu } from '@noix-dev/brix-react';

const items = [
    { id: 'jobs', label: 'My repair jobs' },
    { id: 'settings', label: 'Settings' },
];

export function Example() {
    return <UserMenu name="Mara Quist" items={items} />;
}
