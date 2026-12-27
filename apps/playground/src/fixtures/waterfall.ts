// The waterfall page's steps: how the bill for one repair job is built up, in the workshop.
export interface WaterfallFixtureStep {
    id: string;
    label: string;
    value: number;
    kind?: 'change' | 'total';
}

export const jobBill: WaterfallFixtureStep[] = [
    { id: 'labour', label: 'Labour', value: 180 },
    { id: 'parts', label: 'Parts', value: 95 },
    { id: 'discount', label: 'Loyalty discount', value: -30 },
    { id: 'subtotal', label: 'Subtotal', value: 0, kind: 'total' },
    { id: 'deposit', label: 'Deposit paid', value: -50 },
    { id: 'due', label: 'Due on pick-up', value: 0, kind: 'total' },
];
