import { useCallback, useState, type MouseEvent } from 'react';
import { Badge, FormField, SegmentedChoice, SwitchField } from '@noix-dev/brix-react';
import {
    CalendarView,
    type CalendarDayScope,
    type CalendarEvent,
    type CalendarEventChange,
    type CalendarEventScope,
    type CalendarRangeSelect,
    type CalendarViewName,
} from '@noix-dev/brix-react/calendar-view';
import { DatePicker } from '@noix-dev/brix-react/date-picker';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    benchCalendar,
    benchCalendarDetails,
    benchCalendarEditing,
    benchCalendarPhone,
    benchDayHeaders,
    benchLongDayHeaders,
    benchNotes,
    benchNow,
} from '../../../playground/src/fixtures/benchCalendar';
import { categoryCalendar } from '../../../playground/src/fixtures/jobCategories';

const zone = 'Europe/Berlin';

/** The bench a booking is on, read by its id: the calendar's events carry no such field. */
const EDIT_VIEWS: CalendarViewName[] = ['day', 'workweek', 'week'];
const AGENDA_ONLY: CalendarViewName[] = ['agenda'];
const MONTH_ONLY: CalendarViewName[] = ['month'];
const SPAN_VIEWS: CalendarViewName[] = ['day', 'days', 'week'];
const NOTES_VIEWS: CalendarViewName[] = ['week', 'month'];
const GROW_VIEWS: CalendarViewName[] = ['workweek', 'month', 'agenda'];
/** The job's title, and on the third line the workshop's note. */
const noteContent = ({ event, area }: CalendarEventScope) =>
    area === 'note' ? (benchNotes[String(event.id)] ?? '') : event.title;
const EDIT_HOURS: [number, number] = [7, 19];
const TALL_VIEWS: CalendarViewName[] = ['day', 'workweek', 'week'];
const HOUR_HEIGHTS = [
    { value: '40', label: '40px' },
    { value: '56', label: '56px' },
];
const benches = new Map(benchCalendar.map((booking) => [booking.id, booking.bench]));
const benchOf = (event: CalendarEvent) => benches.get(String(event.id));
const linkedLabel = ({ event, name }: { event: CalendarEvent; name: string }) => {
    const bench = benchOf(event);
    return bench === undefined ? name : `${name}, ${bench}`;
};
/** A job's record: the playground has one, for #1042. */
const linkedHref = (event: CalendarEvent) =>
    event.title.includes('#1042') ? '/jobs/w-1042' : undefined;
const lineOptions = [
    { value: '1', label: 'One line' },
    { value: '2', label: 'Two lines' },
];
/** What the workshop writes above a day; a module function, so it is one value every render. */
const dayHeader = ({ day }: CalendarDayScope) => benchDayHeaders[day];
/** Notes longer than a line, for the day header that grows. */
const longDayHeader = ({ day }: CalendarDayScope) => benchLongDayHeaders[day];

/** The title and the bench after it; a module function, so every event keeps its memo. */
const linkedContent = ({ event }: CalendarEventScope) => {
    const bench = benchOf(event);
    return bench === undefined ? event.title : `${event.title} · ${bench}`;
};

export function CalendarViewView() {
    const [monthDate, setMonthDate] = useState('2026-12-09');
    const [growDate, setGrowDate] = useState('2026-12-09');
    const [growView, setGrowView] = useState<CalendarViewName>('month');
    const [weekDate, setWeekDate] = useState('2026-12-09');
    const [weekView, setWeekView] = useState<CalendarViewName>('week');
    const [agendaDate, setAgendaDate] = useState('2026-12-09');
    const [phoneDate, setPhoneDate] = useState('2026-12-10');
    const [agendaView, setAgendaView] = useState<CalendarViewName>('agenda');
    const [emptyDate, setEmptyDate] = useState('2026-12-30');
    const [emptyView, setEmptyView] = useState<CalendarViewName>('agenda');
    const [sundayDate, setSundayDate] = useState('2026-12-09');
    const [sundayView, setSundayView] = useState<CalendarViewName>('month');
    const [jumpDate, setJumpDate] = useState('2026-12-09');
    const [opened, setOpened] = useState('none yet');
    const [linkedDate, setLinkedDate] = useState('2026-12-09');
    const [lastRoute, setLastRoute] = useState('none yet');
    const [colourMonthDate, setColourMonthDate] = useState('2026-12-14');
    const [colourWeekDate, setColourWeekDate] = useState('2026-12-14');
    const [colourWeekView, setColourWeekView] = useState<CalendarViewName>('week');
    const [detailDate, setDetailDate] = useState('2026-12-09');
    const [detailView, setDetailView] = useState<CalendarViewName>('month');
    const [detailLines, setDetailLines] = useState<'1' | '2'>('2');
    const [monthAgendaDate, setMonthAgendaDate] = useState('2026-12-09');
    const [newJobDate, setNewJobDate] = useState('2026-12-09');
    const [spanDate, setSpanDate] = useState('2026-12-09');
    const [spanView, setSpanView] = useState<CalendarViewName>('days');
    const [notesDate, setNotesDate] = useState('2026-12-09');
    const [notesView, setNotesView] = useState<CalendarViewName>('month');
    const [newJob, setNewJob] = useState('none yet');
    const [tallDate, setTallDate] = useState('2026-12-09');
    const [tallView, setTallView] = useState<CalendarViewName>('workweek');
    const [hourHeight, setHourHeight] = useState<'40' | '56'>('56');
    const [editDate, setEditDate] = useState('2026-12-09');
    const [editView, setEditView] = useState<CalendarViewName>('workweek');
    const [editable, setEditable] = useState(true);
    const [selectable, setSelectable] = useState(true);
    const [editEvents, setEditEvents] = useState<CalendarEvent[]>(benchCalendarEditing);
    const [editLog, setEditLog] = useState('nothing yet');
    // The page is the caller: it takes the change into its own events and writes what it was given.
    const changeEvent = ({ event, start, end, kind, by }: CalendarEventChange) => {
        setEditEvents((all) =>
            all.map((one) => (one.id === event.id ? { ...one, start, end } : one)),
        );
        setEditLog(`${kind} by ${by}: ${event.title}, ${start} to ${end}`);
    };
    const selectRange = ({ start, end, by }: CalendarRangeSelect) =>
        setEditLog(`range by ${by}: ${start} to ${end}`);
    // A page of this application, which the reference shows below instead of routing.
    const route = useCallback((to: string, event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        setLastRoute(to);
    }, []);

    return (
        <FamilyPage
            family="calendar-view"
            crumb="Date & time · Calendar view"
            title="Calendar view"
            lead="A month, week or agenda over the caller's events, which the reader may move when the
              caller lets them. One zone decides every day, one language writes every word, and the
              range belongs to the caller."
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
                    <DemoBlock
                        title="Linked jobs with their bench"
                        note="Every booking of a day is listed, its bench is drawn after its title and read
                      in its name, and a job is a link to its record."
                    >
                        <CalendarView
                            date={linkedDate}
                            onDateChange={setLinkedDate}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            showAllEvents
                            eventContent={linkedContent}
                            eventLabel={linkedLabel}
                            eventHref={linkedHref}
                            onNavigate={route}
                            data-testid="calendar-linked"
                        />
                        <p className="text-muted-foreground mt-2 text-sm">
                            Last route: <b className="text-foreground">{lastRoute}</b>
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="On a phone"
                        note="Below 640px the view draws this by itself: the week's days with a dot per event,
                      then the chosen day's events. A job over several days is listed from 00:00 and
                      until 24:00, and a day in the middle of it reads all day. The chosen day is the
                      date model."
                    >
                        <div className="max-w-[375px]" data-testid="calendar-phone">
                            <CalendarView
                                date={phoneDate}
                                onDateChange={setPhoneDate}
                                layout="compact"
                                events={benchCalendarPhone}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                eventStatus={({ event }) =>
                                    event.status ? (
                                        <Badge tone={event.tone ?? 'neutral'}>{event.status}</Badge>
                                    ) : null
                                }
                            />
                        </div>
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
                <>
                    <DemoBlock
                        title="Colour tones"
                        note="Each booking in its job category's colour, `tone: { colour }`, with the
                      category's word in `status`, read in the event's name. A timed row draws the
                      derived mark as its dot; a bar and a block draw the 10% wash, the derived ink
                      and a start edge in the mark, each with its own value in dark."
                    >
                        <div className="grid gap-4" data-testid="calendar-colour-tones">
                            <CalendarView
                                date={colourMonthDate}
                                onDateChange={setColourMonthDate}
                                events={categoryCalendar}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                data-testid="calendar-colour-month"
                            />
                            <CalendarView
                                date={colourWeekDate}
                                onDateChange={setColourWeekDate}
                                view={colourWeekView}
                                onViewChange={setColourWeekView}
                                events={categoryCalendar}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                hours={[8, 16]}
                                data-testid="calendar-colour-week"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Day header and details"
                        note="A `dayHeader` writes above two days, beside the month's number, under
                      the week's weekday and on a line beneath the agenda's and the '+n more' panel's
                      day name; the day is described by it. Four bookings carry their bench as `detail`,
                      read in the name and drawn under the title with `eventLines` 2, in a tall
                      enough week block and in the agenda."
                    >
                        <div className="grid gap-3" data-testid="calendar-day-header">
                            <SegmentedChoice
                                value={detailLines}
                                options={lineOptions}
                                groupLabel="Event lines"
                                testidPrefix="calendar-lines"
                                onValueChange={(value) => setDetailLines(value as '1' | '2')}
                            />
                            <CalendarView
                                date={detailDate}
                                onDateChange={setDetailDate}
                                view={detailView}
                                onViewChange={setDetailView}
                                events={benchCalendarDetails}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                eventLines={detailLines === '2' ? 2 : 1}
                                dayHeader={dayHeader}
                                data-testid="calendar-details"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A day header that grows"
                        note="A header longer than a line wraps with no cap. In the month the week row
                      carries the tracks and its cells take them as a subgrid, so Wednesday's three
                      lines set the week's head and every lane of the week moves down with it; the
                      course bar stays one bar. The work week's heads grow to the tallest, never
                      under 52px, and in the agenda the header is a line of its own beneath the
                      day's heading."
                    >
                        <CalendarView
                            date={growDate}
                            onDateChange={setGrowDate}
                            view={growView}
                            onViewChange={setGrowView}
                            views={GROW_VIEWS}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            dayHeader={longDayHeader}
                            data-testid="calendar-grow"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="On a wall"
                        note="With `layout` set to `wall` the view's days are columns with nothing to press: the
                      week at 18px, the work week at 15px, and a box under 9em a day, which stacks its
                      days, right to left. Today's day takes the bar, an ended job is muted and the
                      one under way says Now."
                    >
                        <div className="grid gap-6" data-testid="calendar-wall">
                            <div className="text-[18px]">
                                <CalendarView
                                    events={benchCalendar}
                                    view="week"
                                    layout="wall"
                                    date="2026-12-09"
                                    now={benchNow}
                                    timeZone={zone}
                                    locale="en-GB"
                                    weekNumbers
                                    dayHeader={longDayHeader}
                                    data-testid="calendar-wall-week"
                                />
                            </div>
                            <div className="text-[15px]">
                                <CalendarView
                                    events={benchCalendar}
                                    view="workweek"
                                    layout="wall"
                                    date="2026-12-09"
                                    now={benchNow}
                                    timeZone={zone}
                                    locale="en-GB"
                                    titleAs="h3"
                                    data-testid="calendar-wall-work"
                                />
                            </div>
                            <div className="w-full max-w-[360px] text-[15px]" dir="rtl">
                                <CalendarView
                                    events={benchCalendar}
                                    view="days"
                                    days={3}
                                    layout="wall"
                                    date="2026-12-08"
                                    now={benchNow}
                                    timeZone={zone}
                                    locale="en-GB"
                                    titleAs="h3"
                                    data-testid="calendar-wall-narrow"
                                />
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Editing"
                        note="Week 50 in the day, work week and week views. With `editable` a timed block
                      moves by pointer and by keyboard (Space lifts it, the arrows move it by
                      `step`, Shift with ArrowUp or ArrowDown changes its end) and its grip changes
                      its end; with `selectable` a drag on empty time marks a range and a press
                      names one step. The tentative test ride moves; the cancelled service stays.
                      The page takes each change into its own events."
                    >
                        <div className="grid gap-3" data-testid="calendar-editing">
                            <div className="flex flex-wrap items-center gap-4">
                                <SwitchField
                                    value={editable}
                                    onValueChange={setEditable}
                                    label="Editable"
                                />
                                <SwitchField
                                    value={selectable}
                                    onValueChange={setSelectable}
                                    label="Selectable"
                                />
                            </div>
                            <CalendarView
                                date={editDate}
                                onDateChange={setEditDate}
                                view={editView}
                                onViewChange={setEditView}
                                views={EDIT_VIEWS}
                                events={editEvents}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                hours={EDIT_HOURS}
                                editable={editable}
                                selectable={selectable}
                                data-testid="calendar-edit"
                                onEventChange={changeEvent}
                                onRangeSelect={selectRange}
                            />
                            <p
                                className="text-muted-foreground text-sm"
                                data-testid="calendar-edit-log"
                            >
                                Last change: {editLog}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An agenda over a month"
                        note="`agendaRange` 'month' lists every day of December that has a booking,
                      day by day, under the month's title; Previous and Next move a month."
                    >
                        <CalendarView
                            date={monthAgendaDate}
                            onDateChange={setMonthAgendaDate}
                            view="agenda"
                            views={AGENDA_ONLY}
                            agendaRange="month"
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            data-testid="calendar-month-agenda"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A press on a day starts a job"
                        note="With `onDayOpen` a press on a day's empty area, its number or its
                      header calls it, as Enter does; a press on a booking still opens the booking
                      and '+n more' still opens the day's list."
                    >
                        <CalendarView
                            date={newJobDate}
                            onDateChange={setNewJobDate}
                            views={MONTH_ONLY}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            data-testid="calendar-new-job"
                            onDayOpen={setNewJob}
                        />
                        <p
                            className="text-muted-foreground mt-2 text-sm"
                            data-testid="calendar-new-job-log"
                        >
                            New job on: {newJob}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Three days of the bench"
                        note="The `days` view draws the hours of `days` days from the date, whatever
                      the week start: here three, from Wednesday. Previous and Next move three days,
                      and an arrow past either end turns the span by three."
                    >
                        <CalendarView
                            date={spanDate}
                            onDateChange={setSpanDate}
                            view={spanView}
                            onViewChange={setSpanView}
                            views={SPAN_VIEWS}
                            days={3}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            hours={EDIT_HOURS}
                            data-testid="calendar-span"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Three lines: the job, its time and bench, its note"
                        note="With `eventLines` 3 a month row and a week block draw the title at
                      weight 500, the time and the bench, and a third line `eventContent` fills where
                      its scope says `area: 'note'`: here the workshop's note. Each line is cut with
                      an ellipsis; the month's cells grow to every row, and a block shows the lines
                      its height holds."
                    >
                        <CalendarView
                            date={notesDate}
                            onDateChange={setNotesDate}
                            view={notesView}
                            onViewChange={setNotesView}
                            views={NOTES_VIEWS}
                            events={benchCalendarDetails}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            eventLines={3}
                            hours={EDIT_HOURS}
                            eventContent={noteContent}
                            data-testid="calendar-notes"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Taller hours: a one-hour job with its bench"
                        note="`hourHeight` is the px of an hour in the hours views, 40 when not given
                      and never less. At 40 a one-hour block holds its title and its time; at 56 it
                      holds the bench as well. A change keeps the hour at the top where it was."
                    >
                        <div className="grid gap-3">
                            <SegmentedChoice
                                value={hourHeight}
                                options={HOUR_HEIGHTS}
                                groupLabel="Height of an hour"
                                testidPrefix="calendar-hour-height"
                                onValueChange={(value) => setHourHeight(value as '40' | '56')}
                            />
                            <CalendarView
                                date={tallDate}
                                onDateChange={setTallDate}
                                view={tallView}
                                onViewChange={setTallView}
                                views={TALL_VIEWS}
                                events={benchCalendarDetails}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                hours={EDIT_HOURS}
                                hourHeight={Number(hourHeight)}
                                data-testid="calendar-hour-height"
                            />
                        </div>
                    </DemoBlock>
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
                </>
            }
        />
    );
}
