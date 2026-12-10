import { Badge, Button, PageHeader } from '@noix-dev/brix-react';

export function Example() {
    return (
        <PageHeader
            title="#1042 Brake service"
            backTo="/jobs"
            backLabel="Jobs"
            badges={<Badge tone="info">On the bench</Badge>}
            actions={<Button>Mark ready</Button>}
        />
    );
}
