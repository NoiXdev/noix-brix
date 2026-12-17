import { useState } from 'react';
import { calendarMarks } from '@noix-dev/brix-core';
import { Card } from '@noix-dev/brix-react';
import {
    CalendarView,
    type CalendarRange,
    type CalendarViewName,
} from '@noix-dev/brix-react/calendar-view';
import { MonthNavigator } from '@noix-dev/brix-react/month-navigator';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { benchCalendar, benchNow } from '../../../playground/src/fixtures/benchCalendar';

const zone = 'Europe/Berlin';
const marks = calendarMarks(benchCalendar, zone);

export function MonthNavigatorView() {
    const [plainDate, setPlainDate] = useState('2026-12-09');
    const [weekDate, setWeekDate] = useState('2026-12-09');
    const [pickedWeek, setPickedWeek] = useState('none yet');
    const [largeDate, setLargeDate] = useState('2026-12-09');
    const [boundedDate, setBoundedDate] = useState('2026-12-10');
    const [askedDay, setAskedDay] = useState('none yet');
    const [sidebarDate, setSidebarDate] = useState('2026-12-09');
    const [pairedDate, setPairedDate] = useState('2026-12-09');
    const [pairedView, setPairedView] = useState<CalendarViewName>('week');
    const [shown, setShown] = useState<{ start: string; end: string } | undefined>(undefined);
    const onRange = (range: CalendarRange) => setShown({ start: range.start, end: range.end });

    return (
        <FamilyPage
            family="month-navigator"
            crumb="Date & time · Month navigator"
            title="Month navigator"
            lead="A small month beside a larger view: a dot under each day that has something on it, a
              band over the range the view shows, and one tab stop for the whole grid."
            variants={
                <>
                    <DemoBlock
                        title="With marks"
                        note="`calendarMarks` turns the bench's bookings into one dot a day, in the most
                      urgent tone among them; a day's name says how many."
                    >
                        <MonthNavigator
                            date={plainDate}
                            onDateChange={setPlainDate}
                            marks={marks}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            data-testid="month-navigator-marks"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Week numbers"
                        note="With an `onWeekSelect` listener each ISO week number is a button in the
                      grid's tab stop: ArrowLeft on a week's first day reaches it."
                    >
                        <MonthNavigator
                            date={weekDate}
                            onDateChange={setWeekDate}
                            marks={marks}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            weekNumbers
                            onWeekSelect={setPickedWeek}
                        />
                        <p className="text-muted-foreground mt-2 text-sm">
                            Last week asked for: {pickedWeek}
                        </p>
                    </DemoBlock>
                    <DemoBlock title="Large" note="40px days, the date fields' phone sheet size.">
                        <MonthNavigator
                            date={largeDate}
                            onDateChange={setLargeDate}
                            marks={marks}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            large
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Bounded"
                        note="Days past `min` and `max` are struck through and cannot be pressed; the
                      arrows and the chevrons stop there."
                    >
                        <MonthNavigator
                            date={boundedDate}
                            onDateChange={setBoundedDate}
                            marks={marks}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            min="2026-12-03"
                            max="2026-12-23"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Navigation only"
                        note="No date is bound, so nothing is filled: a press asks for the day and the
                      host decides what it means. The tab stop rests on today."
                    >
                        <MonthNavigator
                            data-testid="month-navigator-navigation-only"
                            onDateChange={setAskedDay}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                        />
                        <p className="text-muted-foreground mt-2 text-sm">
                            Last day asked for: {askedDay}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="In a navigation column"
                        note="The same days on the column's ground, which the contract measures."
                    >
                        <div className="bg-sidebar text-sidebar-foreground ring-sidebar-border w-64 rounded-xl p-3 ring-1">
                            <MonthNavigator
                                date={sidebarDate}
                                onDateChange={setSidebarDate}
                                marks={marks}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside the calendar view"
                    note="The view reports its range and the navigator draws it as a band; a press on a
                      day moves the view. A band is drawn only for a range shorter than the month."
                >
                    <div className="grid items-start gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
                        <Card className="p-3">
                            <MonthNavigator
                                date={pairedDate}
                                onDateChange={setPairedDate}
                                visible={shown}
                                marks={marks}
                                now={benchNow}
                                timeZone={zone}
                                locale="en-GB"
                                data-testid="month-navigator-paired"
                            />
                        </Card>
                        <CalendarView
                            date={pairedDate}
                            onDateChange={setPairedDate}
                            view={pairedView}
                            onViewChange={setPairedView}
                            events={benchCalendar}
                            now={benchNow}
                            timeZone={zone}
                            locale="en-GB"
                            hours={[7, 19]}
                            onRangeChange={onRange}
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { calendarMarks } from '@noix-dev/brix-core';
import { MonthNavigator } from '@noix-dev/brix-react/month-navigator';

<MonthNavigator date={date} onDateChange={setDate} month={month} onMonthChange={setMonth}
    marks={calendarMarks(events, 'Europe/Berlin')} visible={range} />

\`marks\` are \`{ day, tone?, count? }\`; \`visible\` is a calendar view's \`onRangeChange\`
payload. It is a door: the week start comes from the date fields' calendar, so install
\`react-aria\`, \`react-stately\` and \`@internationalized/date\` as for the date fields.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
