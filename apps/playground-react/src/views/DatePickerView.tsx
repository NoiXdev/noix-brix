import { useState } from 'react';
import { Button, FormField } from '@noix-dev/brix-react';
import { DatePicker, UntilDatePicker } from '@noix-dev/brix-react/date-picker';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { closeCalendar, inPanel, openCalendar } from '../../../playground/src/lib/calendarDrive';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

/**
 * The calendar is a popover portalled to `document.body`, owned by the picker: nothing outside
 * it can flip it open, so these two states click the field's own open button (see the Vue
 * playground's `calendarDrive.ts`, which holds no framework) and read what the panel draws.
 *
 * - **A day selected**: the filled day (`--primary` under `--primary-foreground`), the orange
 *   ring on today, the muted days of the neighbouring months and the two footer buttons.
 * - **A day out of bounds**: the struck-through days outside `min` and `max`, which draw
 *   their own, fainter ink and are not covered by the exemption for faded controls, because
 *   they are not faded: they are a colour.
 *
 * Both look their surface up when driven and throw, naming it, when it is absent. The hover
 * wash on a day is a CSS `:hover` and cannot be set from a script: that figure is taken by hand.
 */
const openStates: OpenState[] = [
    {
        name: 'the calendar open, a day selected',
        open: async () => {
            await openCalendar('date-picker-measured');
            inPanel('[data-selected]', 'selected day');
        },
        close: () => closeCalendar('date-picker-measured'),
    },
    {
        name: 'the calendar open, days outside min and max',
        open: async () => {
            await openCalendar('date-picker-bounded');
            inPanel('[data-date][disabled]', 'day out of bounds');
        },
        close: () => closeCalendar('date-picker-bounded'),
    },
];

export function DatePickerView() {
    const [plain, setPlain] = useState('');
    const [chosen, setChosen] = useState('2026-11-12');
    const [bounded, setBounded] = useState('2026-11-12');
    const [disabled, setDisabled] = useState('2026-11-12');
    const [invalid, setInvalid] = useState('');
    const [until, setUntil] = useState('');
    const [untilOpen, setUntilOpen] = useState(true);
    const [arrival, setArrival] = useState('');
    const [saved, setSaved] = useState('none yet');
    const [pickupGerman, setPickupGerman] = useState('2026-12-24');
    const [pickupUs, setPickupUs] = useState('2026-12-24');
    const [pickupIso, setPickupIso] = useState('2026-12-24');
    const [warranty, setWarranty] = useState('');
    const [warrantyOpen, setWarrantyOpen] = useState(false);

    return (
        <FamilyPage
            family="date-picker"
            crumb="Date & time · Date picker"
            title="Date picker"
            openStates={openStates}
            lead="One date, typed or picked. Type DD.MM.YYYY and the dots go in by themselves, or open
              the calendar from the button or with the down arrow. The value is an ISO date, an
              empty string when there is none. A date that does not parse, or lies outside the
              bounds, keeps its text, shows an error and leaves the value alone."
            variants={
                <>
                    <DemoBlock
                        title="A date field, and one that ends at today"
                        note="`DatePicker` takes `value` as `YYYY-MM-DD`. `UntilDatePicker` is the same
                      field with an extra switch for an open end: while it is on, the value is
                      empty and the field shows today's label instead."
                    >
                        <div className="grid max-w-xl gap-4">
                            <DatePicker
                                value={plain}
                                onValueChange={setPlain}
                                aria-label="A date"
                                className="w-64"
                            />
                            {/* Carries the first open state: a day is selected, so it is drawn. */}
                            <DatePicker
                                value={chosen}
                                onValueChange={setChosen}
                                data-testid="date-picker-measured"
                                aria-label="A date with a day chosen"
                                className="w-64"
                            />
                            <UntilDatePicker
                                value={until}
                                onValueChange={setUntil}
                                openEnd={untilOpen}
                                onOpenEndChange={setUntilOpen}
                                aria-label="Valid until"
                                className="w-80"
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Value: {plain || 'empty'} · {chosen || 'empty'} ·{' '}
                            {untilOpen ? 'open end' : until || 'empty'}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Locale and format"
                        note="`format` sets the typed and shown order, or `'locale'` for the one `locale`
                      writes; `weekStart` sets the calendar's first column, or `'locale'` for the
                      language's own. Without them a field keeps DD.MM.YYYY and Monday. Typed ISO
                      (2026-03-05) is read in every format."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
                            <div className="grid gap-1">
                                <DatePicker
                                    value={pickupGerman}
                                    onValueChange={setPickupGerman}
                                    aria-label="Pickup (German)"
                                />
                                <p className="text-muted-foreground text-xs">
                                    Pickup (German): {pickupGerman || 'empty'}
                                </p>
                            </div>
                            <div className="grid gap-1">
                                <DatePicker
                                    value={pickupUs}
                                    onValueChange={setPickupUs}
                                    format="locale"
                                    locale="en-US"
                                    weekStart="locale"
                                    aria-label="Pickup (US)"
                                />
                                <p className="text-muted-foreground text-xs">
                                    Pickup (US): {pickupUs || 'empty'}
                                </p>
                            </div>
                            <div className="grid gap-1">
                                <DatePicker
                                    value={pickupIso}
                                    onValueChange={setPickupIso}
                                    format="YYYY-MM-DD"
                                    aria-label="Pickup (ISO)"
                                />
                                <p className="text-muted-foreground text-xs">
                                    Pickup (ISO): {pickupIso || 'empty'}
                                </p>
                            </div>
                        </div>
                        <UntilDatePicker
                            value={warranty}
                            onValueChange={setWarranty}
                            openEnd={warrantyOpen}
                            onOpenEndChange={setWarrantyOpen}
                            locale="en-GB"
                            weekStart="sun"
                            aria-label="Warranty until"
                            className="mt-4 w-80"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Bounds, disabled and invalid"
                    note="Days outside `min` and `max` are struck through and cannot be picked or
                      typed. A disabled field locks both buttons. `aria-invalid` is the
                      destructive edge; typing something that is not a date shows the field's
                      own error as well. A date that reads but lies outside the bounds names the limit it
                      broke, in the field's format."
                >
                    <div className="grid max-w-xl gap-4">
                        {/* Carries the second open state: the 5th to the 25th, so days on both
                            sides of the window are out of bounds. */}
                        <DatePicker
                            value={bounded}
                            onValueChange={setBounded}
                            min="2026-11-05"
                            max="2026-11-25"
                            data-testid="date-picker-bounded"
                            aria-label="A date between the 5th and the 25th"
                            className="w-64"
                        />
                        <DatePicker
                            value={disabled}
                            onValueChange={setDisabled}
                            disabled
                            aria-label="A disabled date"
                            className="w-64"
                        />
                        <DatePicker
                            value={invalid}
                            onValueChange={setInvalid}
                            aria-invalid="true"
                            aria-label="An invalid date"
                            className="w-64"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A date among its neighbours"
                    note="The field hands the picker its id, which lands on the text input, so a click
                      on the label focuses it. Enter in the field commits what is typed and then
                      submits the form."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <FormField label="Arrival date">
                            {({ id, describedBy }) => (
                                <DatePicker
                                    id={id}
                                    value={arrival}
                                    onValueChange={setArrival}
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
                        <code>{`import { DatePicker } from '@noix-dev/brix-react/date-picker';

<DatePicker value={arrival} onValueChange={setArrival} min="2026-01-01" />

The family is published on its own subpath, not through the root, because its calendar
needs the optional peers \`react-aria\`, \`react-stately\` and \`@internationalized/date\`.
The calendar names its months and weekdays after <html lang>, and falls back to German
where that is empty.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
