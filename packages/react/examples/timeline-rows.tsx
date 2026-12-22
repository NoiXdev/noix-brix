import { TimelineRows } from '@noix-dev/brix-react';
import type { TimelineBlock, TimelineRow, TimelineRowsChange } from '@noix-dev/brix-react';
import { useState } from 'react';

const rows: TimelineRow[] = [
    { id: 'bench-1', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
    { id: 'bench-2', label: 'Bench 2', window: { start: '13:00', end: '17:00' } },
];
const jobs: TimelineBlock[] = [
    { id: 'truing', rowId: 'bench-1', start: '09:00', end: '10:30', title: 'Wheel truing' },
    { id: 'brakes', rowId: 'bench-1', start: '10:00', end: '11:00', title: 'Brake bleed' },
    { id: 'fork', rowId: 'bench-2', start: '14:00', end: '15:30', title: 'Fork service' },
];

export function Example() {
    const [blocks, setBlocks] = useState(jobs);
    function change(moved: TimelineRowsChange): void {
        setBlocks((all) =>
            all.map((block) =>
                block.id === moved.id
                    ? { ...block, rowId: moved.rowId, start: moved.start, end: moved.end }
                    : block,
            ),
        );
    }
    return <TimelineRows rows={rows} blocks={blocks} onChange={change} />;
}
