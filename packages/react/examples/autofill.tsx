import { AutoFillDialog, Button } from '@noix-dev/brix-react';
import { useState } from 'react';

const entries = [
    { value: 'chain', label: 'New chain' },
    { value: 'tyre', label: 'Tyre change' },
];

export function Example() {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)}>Add a task</Button>
            <AutoFillDialog
                open={open}
                onOpenChange={setOpen}
                title="Add a task"
                entries={entries}
                searchPlaceholder="Search tasks"
                cancelLabel="Cancel"
                confirmLabel={(count) => `Add ${count} tasks`}
                alreadyLabel="On the job"
                emptyLabel="No task found"
            />
        </>
    );
}
