import { BarChart, LineChart } from '@noix-dev/brix-react/chart';

const hours = ['2026-12-09T09:00Z', '2026-12-09T10:00Z', '2026-12-09T11:00Z'];
const series = [{ id: 'bench', label: 'On the bench', values: [4, 7, 5] }];

export function Example() {
    return (
        <>
            <BarChart
                label="Hours booked this week"
                labels={['Mon', 'Tue', 'Wed']}
                values={[4, 7, 5]}
            />
            <LineChart label="Bikes on the bench" timestamps={hours} series={series} />
        </>
    );
}
