import { CalendarHeatmap, MatrixHeatmap, type HeatmapCategory } from '@noix-dev/brix-react';

const finished = { '2026-12-01': 7, '2026-12-02': 4, '2026-12-03': 0, '2026-12-04': 9 };

const weekdays: HeatmapCategory[] = [
    { id: 'mon', label: 'Monday' },
    { id: 'tue', label: 'Tuesday' },
    { id: 'wed', label: 'Wednesday' },
];
const hours: HeatmapCategory[] = [
    { id: '9', label: '09' },
    { id: '10', label: '10' },
    { id: '11', label: '11' },
];
const checkIns = [2, 5, 1, 0, 6, 3, 4, null, 2];

export function Example() {
    return (
        <>
            <CalendarHeatmap
                label="Repair jobs finished"
                days={finished}
                start="2026-11-01"
                end="2026-12-22"
            />
            <MatrixHeatmap
                label="Bench check-ins"
                rows={weekdays}
                columns={hours}
                values={checkIns}
            />
        </>
    );
}
