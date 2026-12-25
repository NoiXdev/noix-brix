/** One booking, in the shape both packages' `CalendarEvent` takes. */
interface BenchEvent {
    id: string;
    title: string;
    start: string;
    end?: string;
    allDay?: boolean;
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
    status?: string;
    state?: 'tentative' | 'cancelled';
    /** The bench the job is booked on; the calendar ignores it, a page reads it by `id`. */
    bench?: string;
}

/** The instant the pages call now: Wednesday 9 December 2026, 10:40 in Berlin. */
export const benchNow = '2026-12-09T10:40:00+01:00';

/** The workshop's December: services, wheel builds, pick-ups and a bench out of use. */
export const benchCalendar: BenchEvent[] = [
    {
        id: 'svc-mara',
        title: 'Service, Mara Linden',
        start: '2026-12-08T09:00:00+01:00',
        end: '2026-12-08T10:30:00+01:00',
        tone: 'success',
        status: 'Done',
    },
    {
        id: 'svc-jan',
        title: 'Service, Jan Vogt',
        start: '2026-12-09T08:30:00+01:00',
        end: '2026-12-09T09:30:00+01:00',
        tone: 'success',
        status: 'Done',
        bench: 'Bench 1',
    },
    {
        id: 'wheel',
        title: 'Wheel build #1042',
        start: '2026-12-09T11:30:00+01:00',
        end: '2026-12-09T13:00:00+01:00',
        tone: 'info',
        status: 'On the bench',
        bench: 'Bench 2',
    },
    {
        id: 'fitting',
        title: 'Fitting, Ida Roth',
        start: '2026-12-09T12:00:00+01:00',
        end: '2026-12-09T13:30:00+01:00',
        bench: 'Bench 3',
    },
    { id: 'pick-1042', title: 'Pick-up #1042', start: '2026-12-09T16:30:00+01:00' },
    {
        id: 'brakes',
        title: 'Brake bleed #1045',
        start: '2026-12-10T10:00:00+01:00',
        end: '2026-12-10T11:00:00+01:00',
        tone: 'warning',
        status: 'Waiting for parts',
        bench: 'Bench 1',
    },
    { id: 'supplier', title: 'Supplier visit', start: '2026-12-11', allDay: true, tone: 'info' },
    {
        id: 'bench-2',
        title: 'Bench 2 out of use',
        start: '2026-12-12',
        end: '2026-12-15',
        allDay: true,
        tone: 'warning',
    },
    {
        id: 'frame',
        title: 'Frame check #1047',
        start: '2026-12-14T14:00:00+01:00',
        end: '2026-12-14T15:00:00+01:00',
        tone: 'danger',
        status: 'Crack found',
    },
    {
        id: 'svc-ola',
        title: 'Service, Ola Berg',
        start: '2026-12-16T09:00:00+01:00',
        end: '2026-12-16T10:00:00+01:00',
    },
    { id: 'stock', title: 'Stock count', start: '2026-12-21', allDay: true, tone: 'neutral' },
    {
        id: 'closed',
        title: 'Workshop closed',
        start: '2026-12-24',
        end: '2026-12-27',
        allDay: true,
        tone: 'neutral',
    },
];

/**
 * The same December with two jobs that cross midnight, for the compact presentation: a respray
 * over three days and a soak test that runs past midnight into the next day.
 */
export const benchCalendarPhone: BenchEvent[] = [
    ...benchCalendar,
    {
        id: 'respray',
        title: 'Frame respray #1038',
        start: '2026-12-08T14:00:00+01:00',
        end: '2026-12-10T11:00:00+01:00',
        tone: 'info',
        status: 'In the paint booth',
    },
    {
        id: 'soak',
        title: 'Hub bearing soak test',
        start: '2026-12-10T22:00:00+01:00',
        end: '2026-12-11T02:00:00+01:00',
    },
];

/** The same December with each of the four booked benches as the event's `detail`. */
export const benchCalendarDetails: (BenchEvent & { detail?: string })[] = benchCalendar.map(
    (booking) => (booking.bench === undefined ? booking : { ...booking, detail: booking.bench }),
);

/** The workshop's note on four bookings, which a three-line event draws under its time and bench. */
export const benchNotes: Record<string, string> = {
    'svc-jan': 'Customer waits in the shop',
    wheel: 'Spokes arrive at 11:00',
    fitting: 'Bring the old saddle',
    brakes: 'Calipers on order',
};

/** What the workshop writes above two days: a closed bench and the day the parts come in. */
export const benchDayHeaders: Record<string, string> = {
    '2026-12-12': 'Bench closed',
    '2026-12-10': 'Parts day',
};

/**
 * Notes longer than a line, for the day header that grows (stage 22, H): Wednesday's wraps over
 * several lines in a month cell and a week's column head, Saturday's over two.
 */
export const benchLongDayHeaders: Record<string, string> = {
    '2026-12-09': 'Workshop closed from 15:00 for the stock count',
    '2026-12-12': 'Open 10:00 to 14:00 only',
};

/**
 * Week 50 to edit: the same December with a test ride not yet confirmed and a service the customer
 * called off, so that the tentative and the cancelled look sit beside the blocks that can move.
 */
export const benchCalendarEditing: BenchEvent[] = [
    ...benchCalendar,
    {
        id: 'ride',
        title: 'Test ride, Ole Brandt',
        start: '2026-12-11T14:00:00+01:00',
        end: '2026-12-11T15:00:00+01:00',
        tone: 'info',
        state: 'tentative',
    },
    {
        id: 'svc-ida',
        title: 'Service, Ida Roth',
        start: '2026-12-10T15:00:00+01:00',
        end: '2026-12-10T16:00:00+01:00',
        state: 'cancelled',
    },
];
