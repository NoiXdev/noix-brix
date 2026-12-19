import { useState } from 'react';
import { AvailabilityGrid, FormField, Input, type AvailabilityDraft } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    availabilityDay,
    availabilityDraft,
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

export function AvailabilityGridView() {
    const [date, setDate] = useState(availabilityDay);
    const [draft, setDraft] = useState<AvailabilityDraft | null>({ ...availabilityDraft });
    const [used, setUsed] = useState('none yet');
    const [weekDate, setWeekDate] = useState(availabilityDay);
    const [weekDraft, setWeekDraft] = useState<AvailabilityDraft | null>({ ...availabilityDraft });
    const [phoneDraft, setPhoneDraft] = useState<AvailabilityDraft | null>({
        ...availabilityDraft,
    });
    const [retried, setRetried] = useState('none yet');
    const [subject, setSubject] = useState('Frame respray, #1052');
    const [formDraft, setFormDraft] = useState<AvailabilityDraft | null>({ ...availabilityDraft });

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
                      hour is its name."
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
                        title="On a phone"
                        note="One bar per row fits 08:00 to 18:00 to the width; Earlier, Later, Shorter and
                      Longer move the range."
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
                            />
                        </div>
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

A row is \`{ id, name, secondary?, kind?, presence?, access?, blocks?, workingHours? }\`;
a block is \`{ start, end, kind?, title?, tone? }\`. \`draft\` is two instants; the grid
calls \`onDraftChange\` once per key, button or drag, and counts who is free in it.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
