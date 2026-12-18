import { useState } from 'react';
import { TaskList, type TaskItem } from '@noix-dev/brix-react';

const START: TaskItem[] = [
    {
        id: 'photos',
        name: 'Uploading photos for job 1042',
        state: 'running',
        value: 9.6,
        max: 31,
        readout: '9.6 MB of 31 MB',
        pausable: true,
    },
    { id: 'catalogue', name: 'Importing the parts catalogue', state: 'running' },
    {
        id: 'invoices',
        name: 'Exporting the March invoices',
        state: 'failed',
        error: 'The archive refused the file.',
    },
];

export function Example() {
    const [tasks, setTasks] = useState(START);
    const set = (id: string, state: TaskItem['state']) =>
        setTasks((all) => all.map((task) => (task.id === id ? { ...task, state } : task)));
    return (
        <TaskList
            items={tasks}
            onCancel={(id) => set(id, 'cancelled')}
            onPause={(id) => set(id, 'paused')}
            onResume={(id) => set(id, 'running')}
            onRetry={(id) => set(id, 'queued')}
            onRemove={(id) => setTasks((all) => all.filter((task) => task.id !== id))}
        />
    );
}
