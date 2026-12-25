/** The workshop's repair jobs this month, by type: the pie chart page's demo data. */
export interface JobType {
    id: string;
    label: string;
    value: number;
    role?: string;
}

export const jobsByType: JobType[] = [
    { id: 'tune-up', label: 'Tune-up', value: 42 },
    { id: 'brakes', label: 'Brakes', value: 28 },
    { id: 'wheels', label: 'Wheels and tyres', value: 23 },
    { id: 'drivetrain', label: 'Drivetrain', value: 17 },
    { id: 'e-bike', label: 'E-bike service', value: 11 },
    { id: 'bells', label: 'Bells', value: 5 },
    { id: 'lights', label: 'Lights', value: 4 },
];

/** Three kinds of bicycle on the bench, one of them with nothing booked yet. */
export const bikesOnBench: JobType[] = [
    { id: 'city', label: 'City bikes', value: 14 },
    { id: 'road', label: 'Road bikes', value: 9 },
    { id: 'cargo', label: 'Cargo bikes', value: 3 },
    { id: 'tandem', label: 'Tandems', value: 0 },
];

/** A month that has not started: nothing to draw. */
export const nothingBooked: JobType[] = [{ id: 'tune-up', label: 'Tune-up', value: 0 }];
