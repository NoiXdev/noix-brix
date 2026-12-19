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

export const availabilityDraft = { start: at('15:00'), end: at('16:00') };
export const availabilitySuggestion = { start: at('13:00'), end: at('14:00') };
