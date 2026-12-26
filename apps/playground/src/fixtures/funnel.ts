// The funnel page's steps: December's quotes on their way to a paid bill, in the workshop.
export interface FunnelFixtureStep {
    id: string;
    label: string;
    value: number;
}

export const quoteToPaid: FunnelFixtureStep[] = [
    { id: 'quoted', label: 'Quotes sent', value: 220 },
    { id: 'accepted', label: 'Accepted', value: 164 },
    { id: 'dropped-off', label: 'Bike dropped off', value: 151 },
    { id: 'repaired', label: 'Repaired', value: 147 },
    { id: 'paid', label: 'Paid', value: 139 },
];

/** A week where more bikes came in than were booked: walk-ins took the step past the one before. */
export const walkInWeek: FunnelFixtureStep[] = [
    { id: 'booked', label: 'Booked', value: 40 },
    { id: 'arrived', label: 'Arrived', value: 46 },
    { id: 'repaired', label: 'Repaired', value: 41 },
];
