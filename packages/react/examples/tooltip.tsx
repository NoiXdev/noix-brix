import { Button, Tooltip } from '@noix-dev/brix-react';

export function Example() {
    return (
        <Tooltip
            trigger={<Button>Delete</Button>}
            content="Removes repair job 1042 from the bench"
        />
    );
}
