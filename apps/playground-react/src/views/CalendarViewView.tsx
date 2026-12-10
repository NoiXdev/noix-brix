import { useState } from 'react';
import { Badge, FormField } from '@noix-dev/brix-react';
import { CalendarView, type CalendarViewName } from '@noix-dev/brix-react/calendar-view';
import { DatePicker } from '@noix-dev/brix-react/date-picker';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { benchCalendar, benchNow } from '../../../playground/src/fixtures/benchCalendar';

const zone = 'Europe/Berlin';

export function CalendarViewView() {
    const [monthDate, setMonthDate] = useState('2026-12-09');
    const [weekDate, setWeekDate] = useState('2026-12-09');
    const [weekView, setWeekView] = useState<CalendarViewName>('week');
    const [agendaDate, setAgendaDate] = useState('2026-12-09');
    const [agendaView, setAgendaView] = useState<CalendarViewName>('agenda');
    const [emptyDate, setEmptyDate] = useState('2026-12-30');
    const [emptyView, setEmptyView] = useState<CalendarViewName>('agenda');
    const [sundayDate, setSundayDate] = useState('2026-12-09');
    const [sundayView, setSundayView] = useState<CalendarViewName>('month');
    const [jumpDate, setJumpDate] = useState('2026-12-09');
    const [opened, setOpened] = useState('none yet');

    return (
        <FamilyPage
            family="calendar-view"
            crumb="Date & time · Calendar view"
            title="Calendar view"
            lead="A read-only month, week or agenda over the caller's events. One zone decides every
              day, one language writes every word, and the range belongs to the caller."
            variants={
                <>
                    <DemoBlock
                        title="Month"
                        note="Three rows a day; a crowded day draws two and '+n more'. A span is one bar,
                      drawn as a piece per day so each day holds its own copy. The arrow keys walk
                      the days, Tab walks the active day's events."
                    >
                        <CalendarView
                            date={monthDate}
                            onDateChange={setMonthDate}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            weekNumbers
                            data-testid="calendar-month"
                            onEventOpen={(event) => setOpened(event.title)}
                        />
                        <p className="text-muted-foreground mt-2 text-sm">Last opened: {opened}</p>
                    </DemoBlock>
                    <DemoBlock
                        title="Week"
                        note="The hours from 7 to 19; overlapping jobs sit side by side and the now line
                      marks 10:40. All-day bookings are bars above the hours."
                    >
                        <CalendarView
                            date={weekDate}
                            onDateChange={setWeekDate}
                            view={weekView}
                            onViewChange={setWeekView}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            hours={[7, 19]}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Agenda with status badges"
                        note="No grid: a heading per day that has events and a list of buttons, each with
                      the caller's status at its end."
                    >
                        <CalendarView
                            date={agendaDate}
                            onDateChange={setAgendaDate}
                            view={agendaView}
                            onViewChange={setAgendaView}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            eventStatus={({ event }) =>
                                event.status ? (
                                    <Badge tone={event.tone ?? 'neutral'}>{event.status}</Badge>
                                ) : null
                            }
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="An empty week"
                        note="The agenda of a week with nothing booked says so, with the range in words."
                    >
                        <CalendarView
                            view={emptyView}
                            onViewChange={setEmptyView}
                            date={emptyDate}
                            onDateChange={setEmptyDate}
                            events={[]}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Sunday first"
                        note='`weekStart="sun"` moves the first column; without it the week starts where
                      the date fields start it, on Monday.'
                    >
                        <CalendarView
                            date={sundayDate}
                            onDateChange={setSundayDate}
                            view={sundayView}
                            onViewChange={setSundayView}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            weekStart="sun"
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a date field"
                    note="The field and the calendar share one date: typing a day moves the range, and
                      Previous and Next move the field."
                >
                    <div className="grid gap-4">
                        <FormField label="Go to day" className="w-64">
                            {({ id }) => (
                                <DatePicker
                                    id={id}
                                    value={jumpDate}
                                    onValueChange={setJumpDate}
                                    data-testid="calendar-jump"
                                />
                            )}
                        </FormField>
                        <CalendarView
                            date={jumpDate}
                            onDateChange={setJumpDate}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { CalendarView, type CalendarEvent } from '@noix-dev/brix-react/calendar-view';

<CalendarView date={date} onDateChange={setDate} view={view} onViewChange={setView}
    events={events} timeZone="Europe/Berlin" onRangeChange={load} onEventOpen={open} />

\`events\` are \`{ id, start, end?, title, allDay?, tone?, status? }\`. \`onRangeChange\` gives the
first and last day on mount and on every change, so the caller loads only what is shown.
It is a door: the week start comes from the date fields' calendar, so install
\`react-aria\`, \`react-stately\` and \`@internationalized/date\` as for the date fields.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
