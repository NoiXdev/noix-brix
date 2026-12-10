import { CalendarView, type CalendarEvent } from '@noix-dev/brix-react/calendar-view';
import { useState } from 'react';

const events: CalendarEvent[] = [
    { id: 1, title: 'Service, Mara Linden', start: '2026-12-08T09:00:00+01:00', tone: 'success' },
    {
        id: 2,
        title: 'Wheel build',
        start: '2026-12-09T11:30:00+01:00',
        end: '2026-12-09T13:00:00+01:00',
    },
    { id: 3, title: 'Supplier visit', start: '2026-12-11', allDay: true, tone: 'info' },
    { id: 4, title: 'Pick-up #1042', start: '2026-12-15T16:30:00+01:00' },
];

export function Example() {
    const [date, setDate] = useState('2026-12-09');
    return <CalendarView date={date} onDateChange={setDate} events={events} />;
}
