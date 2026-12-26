import { RadarChart, type RadarAxis, type RadarSeries } from '@noix-dev/brix-react';

const checks: RadarAxis[] = [
    { id: 'brakes', label: 'Brakes', max: 5 },
    { id: 'gears', label: 'Gears', max: 5 },
    { id: 'wheels', label: 'Wheels', max: 5 },
    { id: 'frame', label: 'Frame', max: 5 },
    { id: 'lights', label: 'Lights', max: 5 },
    { id: 'tyres', label: 'Tyres', max: 5 },
];
const bike: RadarSeries[] = [
    { id: 'before', label: 'Before the service', values: [2, 3, 4, 5, 1, 2] },
    { id: 'after', label: 'After the service', values: [5, 4, 5, 5, 4, 5] },
];

export function Example() {
    return <RadarChart axes={checks} series={bike} label="Bench check" />;
}
