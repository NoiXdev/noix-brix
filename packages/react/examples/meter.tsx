import { Meter, MeterList, type MeterItem } from '@noix-dev/brix-react';

const answers: MeterItem[] = [
    { id: 'early', label: '08:00 to 12:00', value: 41 },
    { id: 'midday', label: '09:00 to 14:00', value: 27 },
    { id: 'late', label: '10:00 to 16:00', value: 15 },
    { id: 'closed', label: 'Closed on Saturdays', value: 4 },
];

export function Example() {
    return (
        <>
            <Meter label="Bench hours booked this week" value={31} max={40} unit="h" />
            <MeterList label="Saturday opening hours" items={answers} />
        </>
    );
}
