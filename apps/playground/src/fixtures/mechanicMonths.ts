/**
 * The workshop's November, per mechanic: the jobs closed, the hours on the bench, the hours that
 * were charged and what they came to. The data table's totals row adds up every number column.
 */

export interface MechanicMonth {
    id: string;
    mechanic: string;
    jobs: number;
    hours: number;
    charged: number;
    amountCents: number;
}

export const mechanicMonths: MechanicMonth[] = [
    { id: 'ines', mechanic: 'Ines', jobs: 38, hours: 142, charged: 131, amountCents: 851_500 },
    { id: 'pavel', mechanic: 'Pavel', jobs: 31, hours: 128, charged: 117, amountCents: 760_500 },
    { id: 'ruth', mechanic: 'Ruth', jobs: 24, hours: 97, charged: 88, amountCents: 572_000 },
    { id: 'tomas', mechanic: 'Tomás', jobs: 12, hours: 54, charged: 46, amountCents: 299_000 },
];

/** The sum of one number column over the month. */
export function monthTotal(
    key: 'jobs' | 'hours' | 'charged' | 'amountCents',
    rows: readonly MechanicMonth[] = mechanicMonths,
): number {
    return rows.reduce((sum, row) => sum + row[key], 0);
}
