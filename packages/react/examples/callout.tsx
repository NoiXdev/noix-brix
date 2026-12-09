import { useState } from 'react';
import { Button, Callout } from '@noix-dev/brix-react';

export function Example() {
    const [open, setOpen] = useState(true);

    return (
        open && (
            <Callout
                tone="warning"
                title="Waiting for a part for 9 days"
                actions={
                    <Button variant="outline" size="sm">
                        Order elsewhere
                    </Button>
                }
                dismissible
                onDismiss={() => setOpen(false)}
            >
                The rear derailleur for job 1043 has not been delivered.
            </Callout>
        )
    );
}
