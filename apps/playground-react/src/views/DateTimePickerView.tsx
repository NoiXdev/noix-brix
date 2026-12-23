import { useState } from 'react';
import { Button, FormField } from '@noix-dev/brix-react';
import { DateTimePicker } from '@noix-dev/brix-react/date-time-picker';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    closeCalendar,
    inLayer,
    inPanel,
    openCalendar,
} from '../../../playground/src/lib/calendarDrive';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

/** A local wall-clock moment as the instant the value carries. */
const local = (year: number, month: number, day: number, hour: number, minute: number): string =>
    new Date(year, month - 1, day, hour, minute).toISOString();

/**
 * The calendar and its time list are one popover portalled to `document.body`, owned by the
 * picker, so these states click the field's own open button (see the Vue playground's
 * `calendarDrive.ts`).
 *
 * - **A day and a time chosen**: the filled day and the filled time row, side by side, which
 *   are two different surfaces of `--primary` and `--primary-foreground`. The field holds a
 *   value, so its calendar opens on that value's month, whatever month today is.
 * - **Nothing chosen**: the resting panel, whose time list starts scrolled to 08:00 with no
 *   row filled. Nothing is clicked in it, so the month it opens on does not matter.
 *
 * Each looks its surface up when driven and throws, naming it, when it is absent.
 */
const openStates: OpenState[] = [
    {
        name: 'the calendar open, a day and a time chosen',
        open: async () => {
            await openCalendar('date-time-measured');
            inPanel('[data-selected]', 'selected day');
            inLayer('[data-time][aria-pressed="true"]', 'selected time row');
        },
        close: () => closeCalendar('date-time-measured'),
    },
    {
        name: 'the calendar open, nothing chosen',
        open: async () => {
            await openCalendar('date-time-unset');
            inLayer('[data-time]', 'time row');
        },
        close: () => closeCalendar('date-time-unset'),
    },
];

export function DateTimePickerView() {
    const [empty, setEmpty] = useState<string | null>(null);
    const [chosen, setChosen] = useState<string | null>(() => local(2026, 11, 12, 14, 30));
    const [unset, setUnset] = useState<string | null>(null);
    const [invalid, setInvalid] = useState<string | null>(null);
    const [appointment, setAppointment] = useState<string | null>(null);
    const [saved, setSaved] = useState('none yet');
    const [pickupBerlin, setPickupBerlin] = useState<string | null>('2026-12-10T13:30:00.000Z');
    const [pickupNewYork, setPickupNewYork] = useState<string | null>('2026-12-10T13:30:00.000Z');
    const [collection, setCollection] = useState<string | null>('2026-12-12T12:30:00.000Z');
    const [benchSlot, setBenchSlot] = useState<string | null>('2026-12-10T08:00');
    const [bounds] = useState(() => {
        const now = new Date();
        return {
            min: local(now.getFullYear(), now.getMonth() + 1, now.getDate(), 14, 0),
            max: local(now.getFullYear(), now.getMonth() + 1, now.getDate() + 7, 18, 0),
        };
    });
    const [collect, setCollect] = useState<string | null>(null);
    const [handover, setHandover] = useState<string | null>('');

    return (
        <FamilyPage
            family="date-time-picker"
            crumb="Date & time · Date + time"
            title="Date + time"
            openStates={openStates}
            lead="A date and a time of day in one field. Type DD.MM.YYYY HH:MM, where any minute is
              allowed and a date alone keeps the time already set (else 09:00), or pick a day
              and then a time from the list beside the calendar, in quarter hours. The value is
              an ISO 8601 instant, or null when there is none; the field shows and takes local
              time."
            variants={
                <>
                    <DemoBlock
                        title="Empty, and with a moment chosen"
                        note="Picking a day commits it and keeps the calendar open for the time; picking
                      a time commits and closes. A time picked before any day waits for the day."
                    >
                        <div className="grid max-w-xl gap-4">
                            <DateTimePicker
                                value={empty}
                                onValueChange={setEmpty}
                                aria-label="An empty date and time"
                                className="w-72"
                            />
                            {/* Carries the first open state: a day and a time are both filled. */}
                            <DateTimePicker
                                value={chosen}
                                onValueChange={setChosen}
                                data-testid="date-time-measured"
                                aria-label="A date and time"
                                className="w-72"
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Value: {empty ?? 'null'} · {chosen ?? 'null'}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Time zone"
                        note="One pickup instant shown in two zones with `timeZone`; each field reports an
                      instant, printed under it."
                    >
                        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
                            <div>
                                <DateTimePicker
                                    value={pickupBerlin}
                                    onValueChange={setPickupBerlin}
                                    timeZone="Europe/Berlin"
                                    aria-label="Pickup (Berlin)"
                                    className="w-72"
                                />
                                <p className="text-muted-foreground mt-1 text-xs">
                                    {pickupBerlin ?? 'null'}
                                </p>
                            </div>
                            <div>
                                <DateTimePicker
                                    value={pickupNewYork}
                                    onValueChange={setPickupNewYork}
                                    timeZone="America/New_York"
                                    aria-label="Pickup (New York)"
                                    className="w-72"
                                />
                                <p className="text-muted-foreground mt-1 text-xs">
                                    {pickupNewYork ?? 'null'}
                                </p>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The zone in the box"
                        note="A zone that is not the reader's is named in the box, and the input is described
                      with it; `showTimeZone` says `auto` (the default), `always` or `never`. A
                      narrow box shows the offset alone."
                    >
                        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
                            <DateTimePicker
                                value={collection}
                                onValueChange={setCollection}
                                timeZone="Europe/Helsinki"
                                aria-label="Collection (Helsinki)"
                                className="w-72"
                            />
                            <DateTimePicker
                                value={collection}
                                onValueChange={setCollection}
                                showTimeZone="always"
                                aria-label="Collection (this device, always)"
                                className="w-72"
                            />
                            <DateTimePicker
                                value={collection}
                                onValueChange={setCollection}
                                timeZone="Europe/Helsinki"
                                showTimeZone="never"
                                aria-label="Collection (Helsinki, never)"
                                className="w-72"
                            />
                            <DateTimePicker
                                value={collection}
                                onValueChange={setCollection}
                                timeZone="Europe/Helsinki"
                                aria-label="Collection (Helsinki, narrow)"
                                className="w-56"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Wall time"
                        note='`model="wall"`: the value is the time on the wall, with no zone.'
                    >
                        <DateTimePicker
                            value={benchSlot}
                            onValueChange={setBenchSlot}
                            model="wall"
                            aria-label="Bench slot"
                            className="w-72"
                        />
                        <p className="text-muted-foreground mt-2 text-xs">
                            Value: {benchSlot ?? 'null'}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Limits"
                        note="`min` today at 14:00 and `max` in a week: the days outside cannot be picked, the
                      times outside are disabled on a bound's day, and typed text outside is refused."
                    >
                        <DateTimePicker
                            value={collect}
                            onValueChange={setCollect}
                            min={bounds.min}
                            max={bounds.max}
                            aria-label="Collect after"
                            className="w-72"
                        />
                        <p className="text-muted-foreground mt-2 text-xs">
                            Value: {collect ?? 'null'}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Empty value and default time"
                        note='`emptyValue=""` clears to an empty string; `defaultTime="18:00"` is the time
                      a picked or typed day takes.'
                    >
                        <DateTimePicker
                            value={handover}
                            onValueChange={setHandover}
                            emptyValue=""
                            defaultTime="18:00"
                            aria-label="Handover"
                            className="w-72"
                        />
                        <p className="text-muted-foreground mt-2 text-xs">
                            Value: {JSON.stringify(handover)}
                        </p>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Nothing chosen, and invalid"
                    note="An empty field opens on today's month with the time list at 08:00.
                      `aria-invalid` is the destructive edge, and text that is not a date and
                      time shows the field's own error as well."
                >
                    <div className="grid max-w-xl gap-4">
                        {/* Carries the second open state. */}
                        <DateTimePicker
                            value={unset}
                            onValueChange={setUnset}
                            data-testid="date-time-unset"
                            aria-label="Open me with nothing chosen"
                            className="w-72"
                        />
                        <DateTimePicker
                            value={invalid}
                            onValueChange={setInvalid}
                            aria-invalid="true"
                            aria-label="An invalid date and time"
                            className="w-72"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A date and time among its neighbours"
                    note="The field hands the picker its id, which lands on the text input, so a click
                      on the label focuses it."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <FormField label="Appointment">
                            {({ id, describedBy }) => (
                                <DateTimePicker
                                    id={id}
                                    value={appointment}
                                    onValueChange={setAppointment}
                                    aria-describedby={describedBy}
                                    className="w-full"
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSaved('Cancelled')}
                            >
                                Cancel
                            </Button>
                        </div>
                        <p className="text-muted-foreground text-xs">Last action: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { DateTimePicker } from '@noix-dev/brix-react/date-time-picker';

<DateTimePicker value={appointment} onValueChange={setAppointment} />

The family is published on its own subpath, not through the root, because its calendar
needs the optional peers \`react-aria\`, \`react-stately\` and \`@internationalized/date\`.
The value is an instant, so it is the same moment for everyone and local only where it is
shown.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
