import { FunnelChart, type FunnelStep } from '@noix-dev/brix-react';

const steps: FunnelStep[] = [
    { id: 'quoted', label: 'Quotes sent', value: 220 },
    { id: 'accepted', label: 'Accepted', value: 164 },
    { id: 'dropped-off', label: 'Bike dropped off', value: 151 },
    { id: 'repaired', label: 'Repaired', value: 147 },
    { id: 'paid', label: 'Paid', value: 139 },
];

export function Example() {
    return <FunnelChart steps={steps} label="From quote to paid" valueLabel="Jobs" />;
}
