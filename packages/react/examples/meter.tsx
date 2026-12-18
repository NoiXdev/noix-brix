import { Meter } from '@noix-dev/brix-react';

export function Example() {
    return <Meter label="Bench hours booked this week" value={31} max={40} unit="h" />;
}
