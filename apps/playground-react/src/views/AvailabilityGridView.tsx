import { useState } from 'react';
import {
    AvailabilityGrid,
    Button,
    FormField,
    Input,
    type AvailabilityBlockPress,
    type AvailabilityDraft,
    type AvailabilitySlot,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    availabilityBenchDraft,
    availabilityBenchRows,
    availabilityDay,
    availabilityDetailRows,
    availabilityDraft,
    availabilityMonthFittedRows,
    availabilityMonthMarkedRows,
    availabilityMonthNoticeRows,
    availabilityMonthRows,
    availabilityNow,
    availabilityRows,
    availabilityStateRows,
    availabilitySuggestion,
    availabilityWeekRows,
    availabilityZone,
} from '../../../playground/src/fixtures/availability';

const shared = {
    now: availabilityNow,
    timeZone: availabilityZone,
    locale: 'en-GB',
    layout: 'full',
} as const;

/** The page's own period control: five days back or on, as the grid would step them. */
const fiveDays = (date: string, by: number) => {
    const day = new Date(`${date}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + by * 5);
    return day.toISOString().slice(0, 10);
};

const said = (slot: AvailabilitySlot) => `${slot.rowId} at ${slot.start}`;
const opened = (press: AvailabilityBlockPress) =>
    `${press.row.name}, ${press.block.start} to ${press.block.end}`;

export function AvailabilityGridView() {
    const [date, setDate] = useState(availabilityDay);
    const [draft, setDraft] = useState<AvailabilityDraft | null>({ ...availabilityDraft });
    const [used, setUsed] = useState('none yet');
    const [weekDate, setWeekDate] = useState(availabilityDay);
    const [labelledDate, setLabelledDate] = useState(availabilityDay);
    const [openWeek, setOpenWeek] = useState('2026-12-07');
    const [openMonth, setOpenMonth] = useState(availabilityDay);
    const [noticeCreated, setNoticeCreated] = useState('none yet');
    const [labelledOpened, setLabelledOpened] = useState('none yet');
    const [weekDraft, setWeekDraft] = useState<AvailabilityDraft | null>({ ...availabilityDraft });
    const [phoneDraft, setPhoneDraft] = useState<AvailabilityDraft | null>({
        ...availabilityDraft,
    });
    const [retried, setRetried] = useState('none yet');
    const [subject, setSubject] = useState('Frame respray, #1052');
    const [formDraft, setFormDraft] = useState<AvailabilityDraft | null>({ ...availabilityDraft });
    const [benchDraft, setBenchDraft] = useState<AvailabilityDraft | null>({
        ...availabilityBenchDraft,
    });
    const [created, setCreated] = useState('none yet');
    const [monthDate, setMonthDate] = useState(availabilityDay);
    const [monthCreated, setMonthCreated] = useState('none yet');
    const [monthOpened, setMonthOpened] = useState('none yet');
    const [phoneOpened, setPhoneOpened] = useState('none yet');
    const [plainDate, setPlainDate] = useState(availabilityDay);

    return (
        <FamilyPage
            family="availability-grid"
            crumb="Date & time · Availability grid"
            title="Availability grid"
            lead="Free and busy time of people and resources side by side, with a proposed meeting to
              move: two handles, a band to drag, and a summary of who is free."
            variants={
                <>
                    <DemoBlock
                        title="One day"
                        note="The proposed meeting is 15:00 to 16:00; the suggestion, 13:00 to 14:00, is the
                      next hour everyone shown is free. Use this time moves the range there."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={date}
                            onDateChange={setDate}
                            draft={draft}
                            onDraftChange={setDraft}
                            rows={availabilityRows}
                            suggestion={availabilitySuggestion}
                            data-testid="availability-grid-day"
                            onSuggestionUse={(taken) => setUsed(`${taken.start} to ${taken.end}`)}
                        />
                        <p className="text-muted-foreground mt-2 text-sm">
                            Suggestion used: {used}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Several days"
                        note="Three days at 40px an hour, scrolled sideways under the names; a day's first
                      hour is its name. Previous and Next step by the three days shown."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={weekDate}
                            onDateChange={setWeekDate}
                            draft={weekDraft}
                            onDraftChange={setWeekDraft}
                            rows={availabilityWeekRows}
                            days={3}
                            data-testid="availability-grid-days"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A wider hour"
                        note="`hourWidth` at 72: the same three days with an hour wide enough to read a name; a block prints its title from 28px of room at any width."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={weekDate}
                            rows={availabilityWeekRows}
                            days={3}
                            hourWidth={72}
                            data-testid="availability-grid-hour-width"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Without its toolbar"
                        note="`toolbar` off: the page draws its own period control and moves the grid
                      through `date`. The table's caption still names the days and the zone."
                    >
                        <div className="mb-2 flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPlainDate((d) => fiveDays(d, -1))}
                            >
                                Earlier
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPlainDate((d) => fiveDays(d, 1))}
                            >
                                Later
                            </Button>
                            <span className="text-muted-foreground text-sm">From {plainDate}</span>
                        </div>
                        <AvailabilityGrid
                            {...shared}
                            date={plainDate}
                            onDateChange={setPlainDate}
                            toolbar={false}
                            rows={availabilityWeekRows}
                            days={5}
                            draft={null}
                            data-testid="availability-grid-no-toolbar"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Benches, a closed morning and an overlap"
                        note="Bench 2 is closed until 11:00 for floor cleaning: a hatched band with no words,
                      its reason in the tooltip. The booking, 10:30 to 11:30, overlaps bench 1's, so
                      both take the danger ring and the summary names it. A press on empty time
                      creates a booking there instead of moving the range."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={availabilityDay}
                            draft={benchDraft}
                            onDraftChange={setBenchDraft}
                            rows={availabilityBenchRows}
                            data-testid="availability-grid-benches"
                            onSlotPress={(slot) => setCreated(said(slot))}
                        />
                        <p className="text-muted-foreground mt-2 text-sm">Created: {created}</p>
                    </DemoBlock>
                    <DemoBlock
                        title="A month in day columns"
                        note="One column per day of December for each bench: a bar as tall as the share of
                      the working day that is taken, the holidays hatched, the weekends as time
                      outside working hours. With a block listener a day draws its bookings as
                      entries in place of the bar, and the 15th, with three, its first and +2. The
                      arrows move between days; Tab walks a day's entries; Enter or a press on the
                      rest of the day creates, on Bench 2's fully booked 11th too, with
                      pressCoveredDays."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={monthDate}
                            onDateChange={setMonthDate}
                            rows={availabilityMonthRows}
                            hours={[8, 18]}
                            scale="days"
                            pressCoveredDays
                            data-testid="availability-grid-month"
                            onSlotPress={(slot) => setMonthCreated(said(slot))}
                            onBlockPress={(press) => setMonthOpened(opened(press))}
                        />
                        <p className="text-muted-foreground mt-2 text-sm">
                            Created: {monthCreated}
                        </p>
                        <p className="text-muted-foreground mt-1 text-sm">Opened: {monthOpened}</p>
                    </DemoBlock>
                    <DemoBlock
                        title="A month with labels and marks"
                        note="Each entry prints its start, and the second day of the frame respray prints
                      cont.; the columns widen to 56px for it. Four places a day: the 15th, with
                      four bookings, draws them all. A day with a mark draws a dot in its foot
                      corner, in the most urgent tone, and its tooltip and +n list name it."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={labelledDate}
                            onDateChange={setLabelledDate}
                            rows={availabilityMonthMarkedRows}
                            hours={[8, 18]}
                            scale="days"
                            dayLabel="start"
                            dayEntries={4}
                            data-testid="availability-grid-month-labelled"
                            onBlockPress={(press) => setLabelledOpened(opened(press))}
                        />
                        <p className="text-muted-foreground mt-1 text-sm">
                            Opened: {labelledOpened}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A week that opens at today"
                        note="Seven days from Monday, 06:00 to 24:00, are wider than the box. `initialScroll` at `now` opens the grid on today rather than on Monday, and again in each week that holds today; scrolling a week is left alone."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={openWeek}
                            onDateChange={setOpenWeek}
                            rows={availabilityWeekRows}
                            days={7}
                            hours={[6, 24]}
                            hourWidth={56}
                            initialScroll="now"
                            data-testid="availability-grid-open-week"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A month under a row of notices"
                        note="The first row is no bench: with `pressable: false` its days take no press, show no pointer and do not say they are free, and the tab stop starts in the first bench. The month opens on today."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={openMonth}
                            onDateChange={setOpenMonth}
                            rows={availabilityMonthNoticeRows}
                            scale="days"
                            dayLabel="start"
                            initialScroll="now"
                            data-testid="availability-grid-notices"
                            onSlotPress={(slot) => setNoticeCreated(said(slot))}
                        />
                        <p className="text-muted-foreground mt-1 text-sm">
                            Create: {noticeCreated}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A month whose quiet rows stay low"
                        note="fitDayRows with six places a day: each bench is only as tall as its fullest
                      day needs. Today, the 10th, has a bar over its head and a faint column; the
                      weekend is grey in the head and half as grey in the rows of a bench that
                      works it."
                    >
                        <AvailabilityGrid
                            {...shared}
                            layout="full"
                            date={availabilityDay}
                            rows={availabilityMonthFittedRows}
                            hours={[8, 18]}
                            scale="days"
                            dayEntries={6}
                            fitDayRows
                            data-testid="availability-grid-month-fitted"
                            onBlockPress={(press) => setLabelledOpened(opened(press))}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A second line on a booking"
                        note="`detail` stands under the title where the title fits; it is in the block's
                      words and its tooltip everywhere."
                    >
                        <AvailabilityGrid
                            {...shared}
                            layout="full"
                            date={availabilityDay}
                            rows={availabilityDetailRows}
                            days={2}
                            hourWidth={64}
                            data-testid="availability-grid-detail"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="On a phone, with the names above"
                        note="compactLayout stacked: the hours take the whole width, and each name's line
                      stays in view while they scroll."
                    >
                        <div className="max-w-[375px]">
                            <AvailabilityGrid
                                {...shared}
                                layout="compact"
                                compactLayout="stacked"
                                date={availabilityDay}
                                rows={availabilityDetailRows}
                                days={3}
                                data-testid="availability-grid-stacked"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="On a phone"
                        note="One bar per row fits 08:00 to 18:00 to the width; Earlier, Later, Shorter and
                      Longer move the range. Each block is a button: a tap beside one, within a
                      third of the gap, takes it, and rings it while the finger is down."
                    >
                        <div className="max-w-[375px]">
                            <AvailabilityGrid
                                {...shared}
                                layout="compact"
                                date={availabilityDay}
                                draft={phoneDraft}
                                onDraftChange={setPhoneDraft}
                                rows={availabilityRows}
                                data-testid="availability-grid-phone"
                                onBlockPress={(press) => setPhoneOpened(opened(press))}
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-sm">Opened: {phoneOpened}</p>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Rows that show no blocks"
                        note="Loading, an error with Try again, and no permission; each counts as not shown."
                    >
                        <AvailabilityGrid
                            {...shared}
                            date={availabilityDay}
                            draft={availabilityDraft}
                            rows={availabilityStateRows}
                            data-testid="availability-grid-states"
                            onRetry={setRetried}
                        />
                        <p className="text-muted-foreground mt-2 text-sm">Last retry: {retried}</p>
                    </DemoBlock>
                    <DemoBlock
                        title="Read-only, disabled and invalid"
                        note="Without a draft the grid is a picture; disabled fades the handles; invalid draws
                      the slider's invalid edge."
                    >
                        <div className="grid gap-6">
                            <AvailabilityGrid
                                {...shared}
                                date={availabilityDay}
                                rows={availabilityRows.slice(0, 2)}
                                data-testid="availability-grid-read-only"
                            />
                            <AvailabilityGrid
                                {...shared}
                                date={availabilityDay}
                                draft={availabilityDraft}
                                rows={availabilityRows.slice(0, 2)}
                                disabled
                            />
                            <AvailabilityGrid
                                {...shared}
                                date={availabilityDay}
                                draft={availabilityDraft}
                                rows={availabilityRows.slice(0, 2)}
                                invalid
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="No one added yet"
                        note="The empty state, restated small in the box."
                    >
                        <AvailabilityGrid
                            date={availabilityDay}
                            rows={[]}
                            timeZone={availabilityZone}
                            locale="en-GB"
                            layout="full"
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a subject field"
                    note="The grid is the form's time: its draft is the value the form submits."
                >
                    <div className="grid gap-4">
                        <FormField label="Subject" className="w-80">
                            {({ id }) => (
                                <Input id={id} value={subject} onValueChange={setSubject} />
                            )}
                        </FormField>
                        <AvailabilityGrid
                            {...shared}
                            date={availabilityDay}
                            draft={formDraft}
                            onDraftChange={setFormDraft}
                            rows={availabilityRows.slice(0, 3)}
                            titleAs="h3"
                            data-testid="availability-grid-form"
                        />
                        <p className="text-muted-foreground text-sm">
                            {subject}: {formDraft?.start} to {formDraft?.end}
                        </p>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { AvailabilityGrid } from '@noix-dev/brix-react';

<AvailabilityGrid date={date} onDateChange={setDate} draft={draft} onDraftChange={setDraft}
    rows={rows} suggestion={suggestion} timeZone="Europe/Berlin" onSuggestionUse={book} />

A row is \`{ id, name, secondary?, kind?, presence?, access?, blocks?, workingHours?,
closures? }\`; a block is \`{ start, end, kind?, title?, tone? }\`, a closure \`{ start, end,
label? }\`. \`onSlotPress\` turns a press on empty time into \`{ rowId, start, day }\`, and
\`scale="days"\` draws one column per day. \`draft\` is two instants; the grid
calls \`onDraftChange\` once per key, button or drag, and counts who is free in it.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
