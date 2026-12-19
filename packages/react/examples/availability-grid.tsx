import { AvailabilityGrid } from '@noix-dev/brix-react';
import type { AvailabilityDraft, AvailabilityRow } from '@noix-dev/brix-react';
import { useState } from 'react';

const at = (time: string) => `2026-12-10T${time}:00+01:00`;
const proposed: AvailabilityDraft = { start: at('15:00'), end: at('16:00') };

const rows: AvailabilityRow[] = [
    {
        id: 'jonas',
        name: 'Jonas Weber',
        secondary: 'Mechanic',
        presence: 'meeting',
        blocks: [{ start: at('09:00'), end: at('10:30') }],
        workingHours: [{ start: at('09:00'), end: at('17:00') }],
    },
    {
        id: 'booth',
        name: 'Paint booth',
        kind: 'resource',
        blocks: [
            { start: at('15:30'), end: at('16:30'), kind: 'tentative', title: 'Frame respray' },
        ],
    },
];

export function Example() {
    const [date, setDate] = useState('2026-12-10');
    const [draft, setDraft] = useState<AvailabilityDraft | null>(proposed);
    return (
        <AvailabilityGrid
            rows={rows}
            date={date}
            onDateChange={setDate}
            draft={draft}
            onDraftChange={setDraft}
        />
    );
}
