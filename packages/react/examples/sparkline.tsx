import { Sparkline } from '@noix-dev/brix-react';

const closed = [3, 5, 4, 7, 6, 9, 8, 5, 6, 10, 9, 12, 11, 14];
const bench = [6, 7, 5, null, null, 8, 7, 9, 6, 8, 7, 10, 9, 8];

export function Example() {
    return (
        <>
            <Sparkline label="Jobs closed per day, last 14 days" values={closed} />
            <Sparkline label="Bench hours per day, last 14 days" values={bench} />
        </>
    );
}
