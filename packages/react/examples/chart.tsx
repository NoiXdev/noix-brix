import { BarChart, ComboChart, LineChart, ScatterChart } from '@noix-dev/brix-react/chart';

const hours = ['2026-12-09T09:00Z', '2026-12-09T10:00Z', '2026-12-09T11:00Z'];
const series = [{ id: 'bench', label: 'On the bench', values: [4, 7, 5] }];
const repairs = [{ id: 'repairs', label: 'Repairs', values: [9200, 6100, 3900] }];
const plans = [{ id: 'plans', label: 'Service plans', values: [3750, 3800, 3850] }];
const jobs = [
    {
        id: 'brakes',
        label: 'Brakes',
        points: [
            { x: 1.5, y: 120 },
            { x: 0.5, y: 45 },
        ],
    },
];

export function Example() {
    return (
        <>
            <BarChart
                label="Hours booked this week"
                labels={['Mon', 'Tue', 'Wed']}
                values={[4, 7, 5]}
            />
            <LineChart label="Bikes on the bench" timestamps={hours} series={series} />
            <ScatterChart label="Bills against time" xLabel="Hours" yLabel="Bill" series={jobs} />
            <ComboChart
                label="Revenue by month"
                labels={['Oct', 'Nov', 'Dec']}
                bars={repairs}
                lines={plans}
            />
        </>
    );
}
