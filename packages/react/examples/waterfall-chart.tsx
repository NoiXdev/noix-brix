import { WaterfallChart, type WaterfallStep } from '@noix-dev/brix-react';

const steps: WaterfallStep[] = [
    { id: 'labour', label: 'Labour', value: 180 },
    { id: 'parts', label: 'Parts', value: 95 },
    { id: 'discount', label: 'Loyalty discount', value: -30 },
    { id: 'subtotal', label: 'Subtotal', value: 0, kind: 'total' },
    { id: 'deposit', label: 'Deposit paid', value: -50 },
    { id: 'due', label: 'Due on pick-up', value: 0, kind: 'total' },
];

export function Example() {
    return <WaterfallChart steps={steps} label="Bill for job 2417" />;
}
