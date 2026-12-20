/** One part of a bar, in the shape both packages' `BarSegment` takes. */
interface BarSegment {
    id: string;
    label: string;
    value: number;
    role?: string;
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}

/** The labour on one repair job, phase by phase, in minutes. */
export const repairPhases: BarSegment[] = [
    { id: 'diagnosis', label: 'Diagnosis', value: 25 },
    { id: 'strip-down', label: 'Strip-down', value: 40 },
    { id: 'repair', label: 'Repair', value: 110 },
    { id: 'test-ride', label: 'Test ride', value: 15 },
    { id: 'clean-up', label: 'Clean-up', value: 20 },
];

/** The value on the shelf by part group, in percent of the whole; the last group is tiny. */
export const shelfGroups: BarSegment[] = [
    { id: 'tyres', label: 'Tyres and tubes', value: 41 },
    { id: 'drivetrain', label: 'Drivetrain', value: 31 },
    { id: 'brakes', label: 'Brakes', value: 18 },
    { id: 'cables', label: 'Cables', value: 9.4 },
    { id: 'bearings', label: 'Bearings', value: 0.6 },
];

/** Three jobs on the bench, each with the phases it has had so far, in minutes. */
export const benchJobs: { job: string; total: string; phases: BarSegment[] }[] = [
    { job: '#1042', total: '3 h 30', phases: repairPhases },
    {
        job: '#1043',
        total: '55 min',
        phases: [
            { id: 'diagnosis', label: 'Diagnosis', value: 10 },
            { id: 'strip-down', label: 'Strip-down', value: 0 },
            { id: 'repair', label: 'Repair', value: 35 },
            { id: 'test-ride', label: 'Test ride', value: 10 },
            { id: 'clean-up', label: 'Clean-up', value: 0 },
        ],
    },
    {
        job: '#1044',
        total: '1 h 15',
        phases: [
            { id: 'diagnosis', label: 'Diagnosis', value: 15 },
            { id: 'strip-down', label: 'Strip-down', value: 20 },
            { id: 'repair', label: 'Repair', value: 30 },
            { id: 'test-ride', label: 'Test ride', value: 5 },
            { id: 'clean-up', label: 'Clean-up', value: 5 },
        ],
    },
];

/** A job just booked in: every phase is still at 0. */
export const bookedIn: BarSegment[] = repairPhases.map((phase) => ({ ...phase, value: 0 }));

/** This week's repair jobs by state, each part in the tone its state takes. */
export const jobsByState: BarSegment[] = [
    { id: 'ready', label: 'Ready for pickup', value: 14, tone: 'success' },
    { id: 'bench', label: 'On the bench', value: 6, tone: 'info' },
    { id: 'failed', label: 'Failed the test ride', value: 2, tone: 'danger' },
    { id: 'parts', label: 'Waiting for parts', value: 4, tone: 'neutral' },
];

/** A few of those jobs, as a list of status dots in the same tones. */
export const jobStates: {
    job: string;
    tone: 'success' | 'info' | 'danger' | 'neutral';
    state: string;
}[] = [
    { job: 'Job #1051, city bike', tone: 'success', state: 'Ready for pickup' },
    { job: 'Job #1052, cargo bike', tone: 'info', state: 'On the bench' },
    { job: 'Job #1053, road bike', tone: 'danger', state: 'Failed the test ride' },
    { job: 'Job #1054, tandem', tone: 'neutral', state: 'Waiting for parts' },
];
