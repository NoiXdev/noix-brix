/**
 * The workshop's job categories, each with the colour a person picked for it, stored as text the
 * way an application stores it. The six are the approved page's (`stage-12-custom-tones.html`): a
 * pale yellow, a mid grey, a saturated blue, a near-black, a green outside sRGB and an orange. Both
 * playgrounds draw them as colour tones, `{ colour }`, and the derivation finds each one's ink.
 */
export const jobCategories = [
    { name: 'Rental', colour: '#fde68a' },
    { name: 'Storage', colour: '#808080' },
    { name: 'E-bike', colour: '#0000ff' },
    { name: 'Frame repair', colour: '#14161a' },
    { name: 'Tyres', colour: 'oklch(0.72 0.3 145)' },
    { name: 'Brake service', colour: '#f97316' },
] as const;

/** A category's colour tone, by name. */
export function categoryTone(name: (typeof jobCategories)[number]['name']): { colour: string } {
    return { colour: jobCategories.find((category) => category.name === name)!.colour };
}

/** One booking in a category, in the shape both packages' `CalendarEvent` takes. */
interface CategoryEvent {
    id: string;
    title: string;
    start: string;
    end?: string;
    allDay?: boolean;
    tone: { colour: string };
    /** The category's word: read as part of the event's name, where the colour is not. */
    status: string;
}

const booked = (
    id: string,
    title: string,
    category: (typeof jobCategories)[number]['name'],
    start: string,
    end?: string,
    allDay?: boolean,
): CategoryEvent => ({
    id,
    title,
    start,
    ...(end === undefined ? {} : { end }),
    ...(allDay ? { allDay } : {}),
    tone: categoryTone(category),
    status: category,
});

/** Three days in the week of 14 December 2026, each booking drawn in its category's colour. */
export const categoryCalendar: CategoryEvent[] = [
    booked(
        'cat-rental-pick-up',
        'Rental pick-up, two city bikes',
        'Rental',
        '2026-12-14T09:00:00+01:00',
        '2026-12-14T09:30:00+01:00',
    ),
    booked(
        'cat-brake-1042',
        'Brake service, job #1042',
        'Brake service',
        '2026-12-14T11:30:00+01:00',
        '2026-12-14T12:15:00+01:00',
    ),
    booked(
        'cat-storage',
        'Storage check-in',
        'Storage',
        '2026-12-14T14:00:00+01:00',
        '2026-12-14T14:30:00+01:00',
    ),
    booked(
        'cat-frame',
        'Frame repair, steel tourer',
        'Frame repair',
        '2026-12-15',
        '2026-12-16',
        true,
    ),
    booked(
        'cat-battery',
        'E-bike battery test',
        'E-bike',
        '2026-12-15T10:00:00+01:00',
        '2026-12-15T11:00:00+01:00',
    ),
    booked('cat-tyres', 'Tyre day', 'Tyres', '2026-12-16', undefined, true),
    booked('cat-fleet', 'Rental fleet service', 'Rental', '2026-12-16', undefined, true),
];
