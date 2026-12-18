/** One option of a meter list, in the shape both packages' `MeterItem` takes. */
interface MeterItem {
    id: string;
    label: string;
    value: number;
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
    role?: string;
}

/** A customer survey: the Saturday opening hours the workshop asked about, one answer each. */
export const openingHours: MeterItem[] = [
    { id: 'early', label: '08:00 to 12:00', value: 41 },
    { id: 'midday', label: '09:00 to 14:00', value: 27 },
    {
        id: 'late',
        label: '10:00 to 16:00, with a late pick-up window for jobs left over the week',
        value: 15,
    },
    { id: 'closed', label: 'Closed on Saturdays', value: 4 },
];

/** Services booked this year by 64 customers, several each: shares of the 64. */
export const servicesBooked: MeterItem[] = [
    { id: 'service', label: 'Service', value: 52 },
    { id: 'tyres', label: 'Tyre change', value: 38 },
    { id: 'brakes', label: 'Brake bleed', value: 17 },
    { id: 'wheels', label: 'Wheel build', value: 6 },
];

/** The evening workshop day: two days tie for the most answers. */
export const eveningDay: MeterItem[] = [
    { id: 'tuesday', label: 'Tuesday', value: 12 },
    { id: 'thursday', label: 'Thursday', value: 12 },
    { id: 'friday', label: 'Friday', value: 5 },
];

/** Pick-up slots next week, before anyone has answered. */
export const pickUpSlots: MeterItem[] = [
    { id: 'monday', label: 'Monday morning', value: 0 },
    { id: 'wednesday', label: 'Wednesday afternoon', value: 0 },
    { id: 'saturday', label: 'Saturday morning', value: 0 },
];

/** One option per series role, for the colours a caller can name. */
export const seriesRoles: MeterItem[] = [1, 2, 3, 4, 5].map((step) => ({
    id: `series-${step}`,
    label: `--series-${step}`,
    value: 10 + step * 6,
    role: `--series-${step}`,
}));

/** One option per state tone. */
export const stateTones: MeterItem[] = (
    ['neutral', 'info', 'success', 'warning', 'danger'] as const
).map((tone, at) => ({ id: tone, label: tone, value: 12 + at * 7, tone }));

/** The single meters on a card: a value out of a maximum each. */
export const cardMeters = [
    { id: 'tubes', label: 'Inner tubes on the shelf', value: 14, max: 40 },
    { id: 'chains', label: 'Chains in stock', value: 18, max: 20, tone: 'success' },
    {
        id: 'bench',
        label: 'Bench hours booked this week',
        value: 31,
        max: 40,
        unit: 'h',
        tone: 'warning',
    },
    {
        id: 'overtime',
        label: 'Bench hours, last week',
        value: 44,
        max: 40,
        unit: 'h',
        tone: 'danger',
    },
    { id: 'loaners', label: 'Loan bikes out', value: 3, max: 8, tone: 'neutral' },
] as const;
