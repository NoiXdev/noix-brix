import { Board, type BoardCard, type BoardColumn, type BoardMove } from '@noix-dev/brix-react';
import { useState } from 'react';

const COLUMNS: BoardColumn[] = [
    { id: 'waiting', title: 'Waiting' },
    { id: 'bench', title: 'On the bench', limit: 2 },
    { id: 'parts', title: 'Waiting for parts' },
    { id: 'ready', title: 'Ready for pick-up' },
];

const JOBS: BoardCard[] = [
    { id: '1046', columnId: 'waiting', label: '#1046 Gravel bike' },
    { id: '1042', columnId: 'bench', label: '#1042 City bike' },
    { id: '1038', columnId: 'ready', label: '#1038 Cargo bike' },
];

export function Example() {
    const [jobs, setJobs] = useState(JOBS);
    function move({ card, to, toIndex }: BoardMove) {
        if (to === 'ready' && card.columnId === 'waiting') {
            return 'it has not been on the bench yet.';
        }
        setJobs((was) => {
            const rest = was.filter((job) => job.id !== card.id);
            const anchor = rest.filter((job) => job.columnId === to)[toIndex];
            const at = anchor ? rest.indexOf(anchor) : rest.length;
            rest.splice(at, 0, { ...card, columnId: to });
            return rest;
        });
    }
    return <Board columns={COLUMNS} cards={jobs} onMove={move} />;
}
