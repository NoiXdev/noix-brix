import { Button, Dialog } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)}>Show job</Button>
            <Dialog open={open} onOpenChange={setOpen} title="Repair job 1042">
                New rear tyre and a brake adjustment.
            </Dialog>
        </>
    );
}
