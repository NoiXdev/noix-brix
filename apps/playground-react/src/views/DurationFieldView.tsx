import { useState } from 'react';
import { Button, DurationField, FormField } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const minutes = (value: number | null) => (value === null ? 'empty' : `${value} minutes`);

export function DurationFieldView() {
    const [labour, setLabour] = useState<number | null>(90);
    const [labourRefusal, setLabourRefusal] = useState<string | null>(null);
    const [empty, setEmpty] = useState<number | null>(null);

    const [capped, setCapped] = useState<number | null>(600);
    const [cappedRefusal, setCappedRefusal] = useState<string | null>(null);
    const [unreadable, setUnreadable] = useState<number | null>(30);
    const [unreadableRefusal, setUnreadableRefusal] = useState<string | null>(null);
    const [rounded, setRounded] = useState<number | null>(null);
    const [roundedRefusal, setRoundedRefusal] = useState<string | null>(null);

    const [interval, setIntervalValue] = useState<number | null>(90);
    const [intervalRefusal, setIntervalRefusal] = useState<string | null>(null);
    const [booked, setBooked] = useState<number | null>(45);
    const [bookedRefusal, setBookedRefusal] = useState<string | null>(null);
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="duration-field"
            crumb="Controls · Duration field"
            title="Duration field"
            lead="A text field for hours and minutes. It reads what people type, 1:30, 1,5, 1.5, 90m or
              1h 30m, and writes h:mm when the field is left. While a typed form differs from what it
              will become, the unit beside the text shows the reading. The model is whole minutes,
              or null while the field is empty."
            variants={
                <DemoBlock
                    title="Labour time"
                    note="Type 90m or 1,5 and watch the unit turn into the reading; leave the field and the
                      text becomes 1:30. 1.30 is a decimal, 78 minutes: only a colon separates hours
                      from minutes. Hours past 24 stay hours."
                >
                    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                        <FormField label="Labour time" error={labourRefusal ?? undefined}>
                            {(field) => (
                                <DurationField
                                    {...field.attrs}
                                    value={labour}
                                    onValueChange={setLabour}
                                    onRefusalChange={setLabourRefusal}
                                />
                            )}
                        </FormField>
                        <FormField label="Waiting time" optional>
                            {(field) => (
                                <DurationField
                                    {...field.attrs}
                                    value={empty}
                                    onValueChange={setEmpty}
                                    placeholder="0:00"
                                />
                            )}
                        </FormField>
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs">
                        Labour time: {minutes(labour)} · Waiting time: {minutes(empty)}
                    </p>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Down to the second"
                        note="It takes whole seconds and reads every number with its unit: 30s, 1m 30s, 5m,
                      1h or 1d. Type 90s and leave the field, and the text becomes 1m 30s. A bare 30 is
                      refused, because it does not say what it counts. The value is seconds; here
                      from ten seconds to a day."
                    >
                        <div className="grid max-w-xs">
                            <FormField
                                label="Check the compressor every"
                                error={intervalRefusal ?? undefined}
                            >
                                {(field) => (
                                    <DurationField
                                        {...field.attrs}
                                        value={interval}
                                        onValueChange={setIntervalValue}
                                        unit="seconds"
                                        min={10}
                                        max={86_400}
                                        onRefusalChange={setIntervalRefusal}
                                    />
                                )}
                            </FormField>
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Interval: {interval === null ? 'empty' : `${interval} seconds`}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Refused and rounded"
                        note="A refusal keeps the text as typed and the value as it was, draws the invalid
                      edge and hands the message to the form field. Leave each field to see it.
                      The rounding is said under the box, never silent."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
                            <FormField
                                label="Unreadable"
                                hint="Try 1h 75."
                                error={unreadableRefusal ?? undefined}
                            >
                                {(field) => (
                                    <DurationField
                                        {...field.attrs}
                                        value={unreadable}
                                        onValueChange={setUnreadable}
                                        onRefusalChange={setUnreadableRefusal}
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="At most twelve hours"
                                hint="Try 14:00."
                                error={cappedRefusal ?? undefined}
                            >
                                {(field) => (
                                    <DurationField
                                        {...field.attrs}
                                        value={capped}
                                        onValueChange={setCapped}
                                        max={720}
                                        onRefusalChange={setCappedRefusal}
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="In quarter hours"
                                hint="Try 0:38."
                                error={roundedRefusal ?? undefined}
                            >
                                {(field) => (
                                    <DurationField
                                        {...field.attrs}
                                        value={rounded}
                                        onValueChange={setRounded}
                                        step={15}
                                        onRefusalChange={setRoundedRefusal}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock title="Disabled" note="The box fades to half; the text stays.">
                        <div className="grid max-w-xs">
                            <FormField label="Booked time" disabled>
                                {(field) => <DurationField {...field.attrs} value={120} />}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A duration in a form"
                    note="Enter writes the duration, as a blur does. While the duration is refused, Save is
                      blocked: the field never posts the duration it showed before."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved(minutes(booked));
                        }}
                    >
                        <FormField
                            label="Time on the stand"
                            required
                            error={bookedRefusal ?? undefined}
                        >
                            {(field) => (
                                <DurationField
                                    {...field.attrs}
                                    value={booked}
                                    onValueChange={setBooked}
                                    name="standTime"
                                    onRefusalChange={setBookedRefusal}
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
                        <code>{`import { DurationField, FormField } from '@noix-dev/brix-react';
import { formatDuration, parseDuration } from '@noix-dev/brix-core';

<FormField label="Labour time" error={refusal ?? undefined}>
    {(field) => (
        <DurationField {...field.attrs} value={minutes} onValueChange={setMinutes}
            max={720} onRefusalChange={setRefusal} />
    )}
</FormField>

The value is whole minutes or null. \`min\`, \`max\` and \`step\` are minutes,
or all are seconds with \`unit="seconds"\` (\`parseDurationSeconds\`, \`formatDurationSeconds\`). The parser and the
writer are core's \`parseDuration\` and \`formatDuration\`, for a table cell that writes the same.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
