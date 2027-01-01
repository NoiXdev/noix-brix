/**
 * The workshop's free and busy time on Thursday 10 December 2026, in Berlin: three mechanics,
 * one apprentice whose calendar the viewer may not see, and the paint booth. Shared by both
 * playgrounds' availability grid pages.
 */
export const availabilityZone = 'Europe/Berlin';
export const availabilityDay = '2026-12-10';
export const availabilityNow = '2026-12-10T10:40:00+01:00';

const at = (time: string, day = availabilityDay) => `${day}T${time}:00+01:00`;
const workday = (day = availabilityDay) => ({ start: at('09:00', day), end: at('17:00', day) });

export interface AvailabilityFixtureRow {
    id: string;
    name: string;
    secondary?: string;
    kind?: 'person' | 'resource';
    initials?: string;
    presence?: 'available' | 'busy' | 'meeting' | 'away' | 'do-not-disturb' | 'unknown';
    access?: 'shown' | 'no-permission' | 'loading' | 'error';
    blocks?: {
        start: string;
        end: string;
        kind?: 'busy' | 'tentative' | 'out-of-office';
        title?: string;
        tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
    }[];
    workingHours?: { start: string; end: string }[];
    closures?: { start: string; end: string; label?: string }[];
    dayMarks?: {
        day: string;
        label: string;
        tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
    }[];
    pressable?: boolean;
}

export const availabilityRows: AvailabilityFixtureRow[] = [
    {
        id: 'jonas',
        name: 'Jonas Weber',
        secondary: 'Mechanic, frames',
        presence: 'meeting',
        blocks: [
            { start: at('09:00'), end: at('10:30'), title: 'Frame alignment #1041' },
            { start: at('15:00'), end: at('15:30'), title: 'Brake bleed #1045' },
        ],
        workingHours: [workday()],
    },
    {
        id: 'mara',
        name: 'Mara Linden',
        secondary: 'Mechanic, wheels',
        presence: 'available',
        blocks: [
            { start: at('11:00'), end: at('12:00'), title: 'Wheel build' },
            { start: at('15:30'), end: at('16:30'), kind: 'tentative', title: 'Wheel truing' },
        ],
        workingHours: [{ start: at('08:00'), end: at('16:30') }],
    },
    {
        id: 'ida',
        name: 'Ida Roth',
        secondary: 'Front desk',
        presence: 'away',
        blocks: [{ start: at('07:00'), end: at('12:00'), kind: 'out-of-office' }],
        workingHours: [{ start: at('12:00'), end: at('18:00') }],
    },
    { id: 'nils', name: 'Nils Berg', secondary: 'Apprentice', access: 'no-permission' },
    {
        id: 'booth',
        name: 'Paint booth',
        secondary: 'Bay 3',
        kind: 'resource',
        initials: 'PB',
        blocks: [{ start: at('08:00'), end: at('09:30'), title: 'Frame respray', tone: 'info' }],
    },
];

/** The rows that show no blocks: loading, an error and no permission. */
export const availabilityStateRows: AvailabilityFixtureRow[] = [
    { id: 'tom', name: 'Tom Albers', secondary: 'Mechanic', access: 'loading' },
    { id: 'lea', name: 'Lea Frank', secondary: 'Parts desk', access: 'error' },
    { id: 'nils', name: 'Nils Berg', secondary: 'Apprentice', access: 'no-permission' },
];

/** Three days from the Thursday, each mechanic's working day on each. */
export const availabilityWeekRows: AvailabilityFixtureRow[] = [
    {
        id: 'jonas',
        name: 'Jonas Weber',
        secondary: 'Mechanic, frames',
        presence: 'meeting',
        blocks: [
            { start: at('09:00'), end: at('10:30') },
            {
                start: at('13:00', '2026-12-11'),
                end: at('15:00', '2026-12-11'),
                title: 'Wheel build',
            },
        ],
        workingHours: ['2026-12-10', '2026-12-11', '2026-12-12'].map(workday),
    },
    {
        id: 'mara',
        name: 'Mara Linden',
        secondary: 'Mechanic, wheels',
        presence: 'available',
        blocks: [
            { start: at('09:00', '2026-12-12'), end: at('12:00', '2026-12-12'), kind: 'tentative' },
        ],
        workingHours: ['2026-12-10', '2026-12-11', '2026-12-12'].map(workday),
    },
];

/** The same rows with a second line on their titled bookings. */
export const availabilityDetailRows: AvailabilityFixtureRow[] = availabilityWeekRows.map((row) => ({
    ...row,
    blocks: (row.blocks ?? []).map((block, index) => ({
        ...block,
        title:
            block.title ?? (index === 0 && row.id === 'jonas' ? 'Frame respray #1052' : undefined),
        ...(block.kind === 'tentative' ? {} : { detail: 'With Mara Linden, bench 2' }),
    })),
}));

export const availabilityDraft = { start: at('15:00'), end: at('16:00') };
export const availabilitySuggestion = { start: at('13:00'), end: at('14:00') };

/**
 * The workbenches as rows, for creating a booking on a press: bench 2 is closed in the morning
 * while its floor is cleaned, and the proposed booking, 10:30 to 11:30, overlaps bench 1's.
 */
export const availabilityBenchRows: AvailabilityFixtureRow[] = [
    {
        id: 'bench-1',
        name: 'Bench 1',
        secondary: 'Frames',
        kind: 'resource',
        initials: 'B1',
        blocks: [{ start: at('10:00'), end: at('11:00'), title: 'Frame alignment #1041' }],
        workingHours: [{ start: at('08:00'), end: at('18:00') }],
    },
    {
        id: 'bench-2',
        name: 'Bench 2',
        secondary: 'Wheels',
        kind: 'resource',
        initials: 'B2',
        blocks: [{ start: at('14:00'), end: at('15:30'), title: 'Wheel build #1048' }],
        workingHours: [{ start: at('08:00'), end: at('18:00') }],
        closures: [{ start: at('07:00'), end: at('11:00'), label: 'Floor cleaning' }],
    },
];
export const availabilityBenchDraft = { start: at('10:30'), end: at('11:30') };

/** Every working day of December, 08:00 to 18:00. */
const decemberWorkdays = Array.from(
    { length: 31 },
    (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`,
).filter((day) => {
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    return weekday !== 0 && weekday !== 6;
});

/** The benches over December, for the day columns: bookings, a full day, and the holidays. */
export const availabilityMonthRows: AvailabilityFixtureRow[] = [
    {
        id: 'bench-1',
        name: 'Bench 1',
        secondary: 'Frames',
        kind: 'resource',
        initials: 'B1',
        blocks: [
            { start: at('10:00'), end: at('11:00'), title: 'Frame alignment #1041' },
            { start: at('08:00', '2026-12-14'), end: at('18:00', '2026-12-14') },
            { start: at('09:00', '2026-12-15'), end: at('12:00', '2026-12-15'), tone: 'info' },
            { start: at('12:00', '2026-12-15'), end: at('14:00', '2026-12-15') },
            { start: at('15:00', '2026-12-15'), end: at('16:00', '2026-12-15'), tone: 'warning' },
            { start: at('13:00', '2026-12-17'), end: at('15:00', '2026-12-17') },
        ],
        workingHours: decemberWorkdays.map((day) => ({
            start: at('08:00', day),
            end: at('18:00', day),
        })),
        closures: [
            { start: at('00:00', '2026-12-24'), end: at('00:00', '2026-12-27'), label: 'Holidays' },
        ],
    },
    {
        id: 'bench-2',
        name: 'Bench 2',
        secondary: 'Wheels',
        kind: 'resource',
        initials: 'B2',
        blocks: [
            { start: at('14:00'), end: at('15:30'), title: 'Wheel build #1048' },
            { start: at('08:00', '2026-12-11'), end: at('13:00', '2026-12-11') },
        ],
        workingHours: decemberWorkdays.map((day) => ({
            start: at('08:00', day),
            end: at('18:00', day),
        })),
        closures: [
            { start: at('07:00'), end: at('11:00'), label: 'Floor cleaning' },
            { start: at('00:00', '2026-12-24'), end: at('00:00', '2026-12-27'), label: 'Holidays' },
        ],
    },
];

/**
 * The benches again, for labels and marks: a frame respray that runs over two days, a crowded
 * 15th, a parts delivery and an inspection due.
 */
export const availabilityMonthMarkedRows: AvailabilityFixtureRow[] = availabilityMonthRows.map(
    (row) =>
        row.id === 'bench-1'
            ? {
                  ...row,
                  blocks: [
                      ...(row.blocks ?? []),
                      {
                          start: at('16:00', '2026-12-08'),
                          end: at('12:00', '2026-12-09'),
                          title: 'Frame respray #1058',
                      },
                      {
                          start: at('16:00', '2026-12-15'),
                          end: at('17:30', '2026-12-15'),
                          kind: 'tentative',
                          title: 'Test ride',
                      },
                  ],
                  dayMarks: [
                      { day: '2026-12-15', label: 'Parts delivery', tone: 'info' },
                      { day: '2026-12-17', label: 'Inspection due', tone: 'danger' },
                  ],
              }
            : { ...row, dayMarks: [{ day: '2026-12-11', label: 'Stocktaking prep' }] },
);

/** The marked month with a booth that never says its hours, so its weekends are free days. */
export const availabilityMonthFittedRows: AvailabilityFixtureRow[] = [
    ...availabilityMonthMarkedRows,
    {
        id: 'booth',
        name: 'Paint booth',
        secondary: 'Works every day',
        kind: 'resource',
        initials: 'PB',
        blocks: [
            {
                start: at('09:00', '2026-12-05'),
                end: at('12:00', '2026-12-05'),
                title: 'Clear coat',
            },
            {
                start: at('10:00', '2026-12-12'),
                end: at('11:00', '2026-12-12'),
                title: 'Fork respray',
                tone: 'info',
            },
        ],
    },
];

/** The marked month under a first row that is no bench: it holds the days' notices, and no press. */
export const availabilityMonthNoticeRows: AvailabilityFixtureRow[] = [
    {
        id: 'notices',
        name: 'Notices',
        secondary: 'The whole workshop',
        kind: 'resource',
        initials: 'N',
        pressable: false,
        dayMarks: [
            { day: '2026-12-11', label: 'Stocktaking, no walk-ins', tone: 'warning' },
            { day: '2026-12-24', label: 'Closes at noon', tone: 'info' },
        ],
    },
    ...availabilityMonthRows,
];
