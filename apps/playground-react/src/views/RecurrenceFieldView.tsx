import { mergeUiLabels, type RecurrenceOccurrence } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { useState } from 'react';
import { Button, Card, FormField, UiLabelsProvider } from '@noix-dev/brix-react';
import { RecurrenceField, type RecurrenceListedDate } from '@noix-dev/brix-react/recurrence-field';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import {
    closeRecurrenceBuilder,
    openRecurrenceBuilder,
} from '../../../playground/src/lib/popoverDrive';

// The bench clean starts on Monday 18 January 2027; every rule on the page counts from it.
const START = '2027-01-18';

// The evening repair course: ten Tuesdays at 18:00 from 19 January 2027, one of them called off.
const COURSE_START = '2027-01-19T18:00';

/** The workshop's own calendar: the days it is shut, and the days the bench is booked. */
function courseBadge(occurrence: RecurrenceOccurrence) {
    if (occurrence.date === '2027-02-09') return { label: 'Closed', tone: 'danger' as const };
    if (occurrence.date === '2027-02-16') return { label: 'Bench busy', tone: 'warning' as const };
    return null;
}

// The stock count starts on Tuesday 26 January 2027 and falls on the last Friday of each month,
// a weekday the start is not on.
const STOCK_START = '2027-01-26';

// The dates the workshop's own calendar lists for the stock count, with its own days off.
const STOCK_DATES: RecurrenceListedDate[] = [
    { value: '2027-01-29', date: '2027-01-29' },
    { value: '2027-02-26', date: '2027-02-26' },
    {
        value: '2027-03-25',
        date: '2027-03-25',
        badge: { label: 'Moved before the holiday', tone: 'info' },
    },
    { value: '2027-04-30', date: '2027-04-30', badge: { label: 'Bank holiday', tone: 'warning' } },
    { value: '2027-05-28', date: '2027-05-28' },
];

/** The German catalogue for the one block that shows it; the rest of the page stays English. */
const GERMAN = mergeUiLabels(de);

/**
 * What the page hands the contrast instrument on top of the resting page. The builder's dialog is
 * drawn only while open and is portalled to `document.body`.
 *
 * - **A weekly rule**: the builder open on two weekdays and a last date.
 * - **A monthly rule**: the builder open on the monthly choices.
 * - **A place the start is not on**: the builder open on the place's selects and the off-start note.
 *
 * Each opens as a pointer does, a press on the field's trigger and a release on "Custom…", and
 * closes through the dialog's cross. A dialog that does not appear throws, naming it.
 */
const openStates: OpenState[] = [
    {
        name: 'the builder open on a weekly rule',
        open: () => openRecurrenceBuilder('Clean the workbench'),
        close: () => closeRecurrenceBuilder(),
    },
    {
        name: 'the builder open on a monthly rule',
        open: () => openRecurrenceBuilder('Check the compressor'),
        close: () => closeRecurrenceBuilder(),
    },
    {
        name: 'the builder open on a place the start is not on',
        open: () => openRecurrenceBuilder('Count the stock'),
        close: () => closeRecurrenceBuilder(),
    },
];

export function RecurrenceFieldView() {
    const [none, setNone] = useState('');
    const [weekly, setWeekly] = useState('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630');
    const [monthly, setMonthly] = useState('FREQ=MONTHLY;BYDAY=3MO');
    const [kept, setKept] = useState('FREQ=MONTHLY;BYMONTHDAY=1,15');
    const [german, setGerman] = useState('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630');
    const [moved, setMoved] = useState('FREQ=WEEKLY;BYDAY=MO');
    const [movedStart, setMovedStart] = useState(START);
    const [follow, setFollow] = useState(true);
    const [course, setCourse] = useState('FREQ=WEEKLY;BYDAY=TU;COUNT=10');
    const [courseOff, setCourseOff] = useState(['2027-01-26T18:00']);
    // The open bench every Saturday, with no end: weekly only, and never ending.
    const [slot, setSlot] = useState('FREQ=WEEKLY;BYDAY=SA');
    // The season opens on the last Saturday of March, 27 March in 2027.
    const [season, setSeason] = useState('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA');
    const [inspection, setInspection] = useState('FREQ=YEARLY');
    const [saved, setSaved] = useState('none yet');
    const [stockCount, setStockCount] = useState('FREQ=MONTHLY;BYDAY=-1FR');
    // The trade fair: the fourth Thursday of November, a month the start is not in.
    const [fair, setFair] = useState('FREQ=YEARLY;BYMONTH=11;BYDAY=4TH');
    const [listedRule, setListedRule] = useState('FREQ=MONTHLY;BYDAY=-1FR');
    const [listedOff, setListedOff] = useState(['2027-02-26']);
    const [pendingRule, setPendingRule] = useState('FREQ=MONTHLY;BYDAY=-1FR');
    const [failedRule, setFailedRule] = useState('FREQ=MONTHLY;BYDAY=-1FR');
    const [keptListed, setKeptListed] = useState('FREQ=MONTHLY;BYDAY=1MO,3MO');
    const [rtlRule, setRtlRule] = useState('FREQ=MONTHLY;BYDAY=-1FR');
    const [retried, setRetried] = useState(0);

    return (
        <FamilyPage
            family="recurrence-field"
            crumb="Date & time · Recurrence"
            title="Recurrence"
            openStates={openStates}
            lead="A field for the rule an event repeats by: a subset of the iCalendar repeat rule, held
              as its text. The presets follow from the start; Custom opens a builder of the
              frequency, the interval, the days and how it ends. A rule the field cannot edit is
              shown as it is written and kept."
            variants={
                <>
                    <DemoBlock
                        title="No repeat"
                        note="An empty rule. The list offers the presets that follow from the start: every
                      day, every week on its weekday, every month on its place in the month, every
                      year on its date."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Service the lathe">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={none}
                                        onValueChange={setNone}
                                        start={START}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A weekly rule"
                        note="Two weekdays every second week, until a last date. A rule that is none of the
                      presets is listed under them, checked."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Clean the workbench">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={weekly}
                                        onValueChange={setWeekly}
                                        start={START}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A monthly rule"
                        note="The third Monday, which the start falls on. The builder offers the day of the
                      month and the place of the weekday."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Check the compressor">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={monthly}
                                        onValueChange={setMonthly}
                                        start={START}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A course with its dates"
                        note="Ten Tuesday evenings, listed under the field. Unticking a date excludes it;
                      the workshop's calendar badges the days it is closed or the bench is busy."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Evening repair course">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={course}
                                        onValueChange={setCourse}
                                        exdates={courseOff}
                                        onExdatesChange={setCourseOff}
                                        start={COURSE_START}
                                        timeZone="Europe/Berlin"
                                        locale="en-GB"
                                        preview
                                        occurrenceBadge={courseBadge}
                                    />
                                )}
                            </FormField>
                            <span className="text-muted-foreground text-xs">
                                Excluded: {courseOff.join(', ') || 'none'}
                            </span>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A standing slot"
                        note="Weekly only, and never ending: the builder offers neither a frequency nor an
                      end, only the days."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Open bench">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={slot}
                                        onValueChange={setSlot}
                                        start="2027-01-23"
                                        locale="en-GB"
                                        frequencies={['weekly']}
                                        ends={['never']}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A yearly place in a month"
                        note="The last Saturday of March, which the start falls on. The builder offers the
                      start's date and its place in the month."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Open the season">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={season}
                                        onValueChange={setSeason}
                                        start="2027-03-27"
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A monthly place the start is not on"
                        note="The last Friday, from a Tuesday start. The builder draws the place and the
                      weekday as two selects under the option, and the note that the start is not
                      on the pattern."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Count the stock">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={stockCount}
                                        onValueChange={setStockCount}
                                        start={STOCK_START}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A yearly place in another month"
                        note="The fourth Thursday of November. The yearly place has a third select, the
                      month."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Visit the trade fair">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={fair}
                                        onValueChange={setFair}
                                        start={STOCK_START}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The caller's dates"
                        note="The workshop's calendar lists the dates and their badges; the field expands
                      nothing. Unticking one writes it into the excluded dates."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Stock count, listed">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={listedRule}
                                        onValueChange={setListedRule}
                                        start={STOCK_START}
                                        locale="en-GB"
                                        timeZone="Europe/Berlin"
                                        preview
                                        occurrences={STOCK_DATES}
                                        exdates={listedOff}
                                        onExdatesChange={setListedOff}
                                    />
                                )}
                            </FormField>
                            <span className="text-muted-foreground text-xs">
                                Excluded: {listedOff.join(', ') || 'none'}
                            </span>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="The caller fetching"
                        note="The old dates stay with their boxes disabled; the count's place says the
                      dates are updating, and the group is busy."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Stock count, fetching">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={pendingRule}
                                        onValueChange={setPendingRule}
                                        start={STOCK_START}
                                        locale="en-GB"
                                        preview
                                        occurrences={STOCK_DATES}
                                        occurrencesPending
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The caller could not list the dates"
                        note="On a card, with Try again, which asks the caller to fetch them again."
                    >
                        <Card className="grid max-w-md gap-2 p-4">
                            <FormField label="Stock count, failed">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={failedRule}
                                        onValueChange={setFailedRule}
                                        start={STOCK_START}
                                        locale="en-GB"
                                        preview
                                        occurrences={[]}
                                        occurrencesError
                                        onOccurrencesRetry={() => setRetried((count) => count + 1)}
                                    />
                                )}
                            </FormField>
                            <span className="text-muted-foreground text-xs">
                                Asked again: {retried}
                            </span>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="A kept rule with the caller's dates"
                        note="Two places in one rule, which the field cannot edit: it still lists the dates
                      the caller hands in."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Oil the chains">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={keptListed}
                                        onValueChange={setKeptListed}
                                        start={STOCK_START}
                                        locale="en-GB"
                                        preview
                                        occurrences={STOCK_DATES}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Right to left"
                        note="The caller's dates on a card, right to left."
                    >
                        <div dir="rtl">
                            <Card className="grid max-w-md p-4">
                                <FormField label="Stock count, right to left">
                                    {({ attrs }) => (
                                        <RecurrenceField
                                            {...attrs}
                                            value={rtlRule}
                                            onValueChange={setRtlRule}
                                            start={STOCK_START}
                                            locale="en-GB"
                                            preview
                                            occurrences={STOCK_DATES}
                                        />
                                    )}
                                </FormField>
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A rule the field cannot edit"
                        note="Two days of the month in one rule. It is shown as written, with a note, and
                      kept until a preset or the builder replaces it."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Order inner tubes">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={kept}
                                        onValueChange={setKept}
                                        start={START}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A moved start"
                        note="The weekday came from the start, so it follows the start when it moves. With
                              Follow the start off, a stored rule keeps its days and writes
                              nothing."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Sharpen the chisels">
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value={moved}
                                        onValueChange={setMoved}
                                        start={movedStart}
                                        followStart={follow}
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                            <div className="flex flex-wrap items-center gap-2">
                                <label className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={follow}
                                        onChange={(event) => setFollow(event.target.checked)}
                                    />
                                    Follow the start
                                </label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                        setMovedStart((was) =>
                                            was === START ? '2027-01-26' : START,
                                        )
                                    }
                                >
                                    Move the start
                                </Button>
                                <span className="text-muted-foreground text-xs">
                                    Start {movedStart}, rule {moved}
                                </span>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock title="Disabled" note="Faded, and nothing opens.">
                        <div className="grid max-w-md">
                            <FormField label="Locked rule" disabled>
                                {({ attrs }) => (
                                    <RecurrenceField
                                        {...attrs}
                                        value="FREQ=DAILY"
                                        start={START}
                                        locale="en-GB"
                                        disabled
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="German wording"
                        note="The same field under the German catalogue, with German names and dates."
                    >
                        <UiLabelsProvider labels={GERMAN}>
                            <div className="grid max-w-md">
                                <FormField label="Werkbank reinigen">
                                    {({ attrs }) => (
                                        <RecurrenceField
                                            {...attrs}
                                            value={german}
                                            onValueChange={setGerman}
                                            start={START}
                                            locale="de-DE"
                                        />
                                    )}
                                </FormField>
                            </div>
                        </UiLabelsProvider>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A rule in a form"
                    note="The form saves the rule's text as the field holds it."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved(inspection || 'no repeat');
                        }}
                    >
                        <FormField label="Yearly safety inspection">
                            {({ attrs }) => (
                                <RecurrenceField
                                    {...attrs}
                                    value={inspection}
                                    onValueChange={setInspection}
                                    start={START}
                                    locale="en-GB"
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                        </div>
                        <p className="text-muted-foreground text-xs">Last saved: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { RecurrenceField } from '@noix-dev/brix-react/recurrence-field';
import { describeRecurrence, parseRecurrence } from '@noix-dev/brix-core';

<FormField label="Clean the workbench">
    {({ attrs }) => (
        <RecurrenceField {...attrs} value={rule} onValueChange={setRule} start="2027-01-18" />
    )}
</FormField>

The value is the rule's text, '' for no repeat. Core's parseRecurrence, formatRecurrence and
describeRecurrence do the same work outside the field.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
