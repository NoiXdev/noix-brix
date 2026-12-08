import { Button, ConfirmDialog } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)}>Cancel job</Button>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                title="Cancel repair job 1042?"
                onConfirm={() => setOpen(false)}
            />
        </>
    );
}
