/** Hours on the bench by job type, and this month's bill amounts: the distribution page's data. */
export interface BenchHours {
    id: string;
    label: string;
    values: number[];
}

export const hoursByJob: BenchHours[] = [
    { id: 'tune-up', label: 'Tune-up', values: [0.8, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.8, 2.1, 3.4] },
    { id: 'brakes', label: 'Brakes', values: [0.5, 0.7, 0.9, 1, 1.1, 1.2, 1.4, 1.6, 2.2] },
    { id: 'wheels', label: 'Wheels and tyres', values: [0.6, 0.8, 1, 1.2, 1.5, 1.7, 2, 2.4] },
    { id: 'drivetrain', label: 'Drivetrain', values: [1.2, 1.6, 1.8, 2.1, 2.3, 2.7, 3, 3.4, 4.1] },
    { id: 'e-bike', label: 'E-bike service', values: [1.5, 2, 2.4, 2.8, 3.1, 3.5, 4, 6.2] },
];

export const billAmounts: number[] = [
    18, 24, 31, 36, 42, 45, 48, 52, 55, 58, 61, 64, 66, 69, 72, 74, 77, 81, 84, 88, 92, 95, 99, 104,
    108, 112, 118, 124, 131, 138, 146, 155, 168, 184, 215, 262,
];
