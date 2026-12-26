import { BoxPlot, Histogram, type BoxPlotGroup } from '@noix-dev/brix-react';

const hours: BoxPlotGroup[] = [
    { id: 'tune-up', label: 'Tune-up', values: [0.8, 1.1, 1.2, 1.4, 1.6, 1.8, 2.6, 3.4] },
    { id: 'brakes', label: 'Brakes', values: [0.5, 0.9, 1.1, 1.2, 1.4, 1.6, 2.2] },
    { id: 'drivetrain', label: 'Drivetrain', values: [1.2, 1.8, 2.1, 2.3, 2.7, 3, 4.1] },
];
const bills = [42, 68, 85, 96, 104, 112, 118, 131, 140, 156, 172, 215];

export function Example() {
    return (
        <>
            <BoxPlot groups={hours} label="Hours on the bench by job type" />
            <Histogram values={bills} label="Bill amounts" />
        </>
    );
}
