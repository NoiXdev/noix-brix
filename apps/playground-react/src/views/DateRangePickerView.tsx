import { useState } from 'react';
import { Button, FormField, UiLabelsProvider } from '@noix-dev/brix-react';
import { DateRangePicker } from '@noix-dev/brix-react/date-range-picker';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    closeCalendar,
    inPanel,
    openCalendar,
    panel,
} from '../../../playground/src/lib/calendarDrive';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

/**
 * Empties the picker whose text input carries `data-testid="input"` with its own clear button,
 * as a person would; throws, naming it, when the button is not there. The focus stays on the
 * input, where closing the calendar from its own button puts it, as on the Vue page (probed).
 */
function clearField(input: string): void {
    const button = document
        .querySelector(`[data-testid="${input}"]`)
        ?.closest('[data-slot]')
        ?.querySelector<HTMLElement>('[data-testid="date-field-clear"]');
    if (!button) throw new Error(`no "date-field-clear" button beside the date field "${input}"`);
    button.click();
}

/**
 * The calendar is a popover portalled to `document.body`, owned by the picker, so these states
 * click the field's own open button (see the Vue playground's `calendarDrive.ts`).
 *
 * - **A range chosen**: both ends filled, the wash over the days between, and the presets down
 *   the side.
 * - **The second step**: the first click only starts a range, and nothing is committed until
 *   the second. The picker then shows the start alone and says what to do next in the
 *   panel's hint line, which is its own ink on the popover. The state clicks a real day to
 *   get there, and **closing it commits the half-picked start** (that is the component's own
 *   rule for a calendar closed after one click), so `close` empties the field again with its
 *   own clear button.
 *
 * Each looks its surface up when driven and throws, naming it, when it is absent.
 */
const openStates: OpenState[] = [
    {
        name: 'the calendar open, a range chosen',
        open: async () => {
            await openCalendar('date-range-measured');
            inPanel('[data-range-start]', 'range start day');
            inPanel('[data-in-range]', 'day inside the range');
        },
        close: () => closeCalendar('date-range-measured'),
    },
    {
        name: 'the calendar open, the start picked and the end to come',
        open: async () => {
            await openCalendar('date-range-step');
            // Any day of the month on show: the empty field opens on today's month, so a fixed
            // date would be missing from the panel whenever today is in another month.
            inPanel('[data-date]:not([disabled])', 'a day of the shown month').click();
            await new Promise((resolve) => setTimeout(resolve, 32));
            // A start, not a commit: no day lies inside a range, and the panel's hint line is
            // asking for the end, which is what this state is named after.
            inPanel('[data-range-start]', 'range start day after the first click');
            if (panel()?.querySelector('[data-in-range]')) {
                throw new Error('the first click committed a range: [data-in-range] is present');
            }
            if (!panel()?.textContent?.includes('pick the end')) {
                throw new Error('no second-step hint ("pick the end") in the open calendar');
            }
        },
        close: async () => {
            await closeCalendar('date-range-step');
            clearField('date-range-step');
        },
    },
];

export function DateRangePickerView() {
    const [emptyFrom, setEmptyFrom] = useState('');
    const [emptyTo, setEmptyTo] = useState('');
    const [measuredFrom, setMeasuredFrom] = useState('2026-11-09');
    const [measuredTo, setMeasuredTo] = useState('2026-11-17');
    const [stepFrom, setStepFrom] = useState('');
    const [stepTo, setStepTo] = useState('');
    const [openFrom, setOpenFrom] = useState('2026-11-01');
    const [openTo, setOpenTo] = useState('');
    const [disabledFrom, setDisabledFrom] = useState('2026-11-09');
    const [disabledTo, setDisabledTo] = useState('2026-11-17');
    const [invalidFrom, setInvalidFrom] = useState('');
    const [invalidTo, setInvalidTo] = useState('');
    const [formFrom, setFormFrom] = useState('');
    const [formTo, setFormTo] = useState('');
    const [saved, setSaved] = useState('none yet');
    const [usFrom, setUsFrom] = useState('2026-12-01');
    const [usTo, setUsTo] = useState('2026-12-15');
    const [wordedFrom, setWordedFrom] = useState('');
    const [wordedTo, setWordedTo] = useState('');

    return (
        <FamilyPage
            family="date-range-picker"
            crumb="Date & time · Date range"
            title="Date range"
            openStates={openStates}
            lead="A from and to date in one field, for list filters. Type 01.10.2026 – 31.10.2026, or
              just a start or an end, or open a calendar of two months with presets beside it.
              Either side may stay empty. Nothing is committed on the first click, so a filter
              does not reload on a half-finished choice."
            variants={
                <>
                    <DemoBlock
                        title="Empty, and with a range"
                        note="The values are two ISO dates, `from` and `to`, each with its own change
                      callback. A filter that wants both at once listens to `onRangeChange`,
                      which is called once per commit."
                    >
                        <div className="grid max-w-xl gap-4">
                            <DateRangePicker
                                from={emptyFrom}
                                to={emptyTo}
                                onFromChange={setEmptyFrom}
                                onToChange={setEmptyTo}
                                aria-label="An empty range"
                                className="w-96"
                            />
                            {/* Carries the first open state: both ends and the days between them. */}
                            <DateRangePicker
                                from={measuredFrom}
                                to={measuredTo}
                                onFromChange={setMeasuredFrom}
                                onToChange={setMeasuredTo}
                                data-testid="date-range-measured"
                                aria-label="A range"
                                className="w-96"
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Range: {emptyFrom || '…'} – {emptyTo || '…'} · {measuredFrom} –{' '}
                            {measuredTo}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Locale and wording"
                        note="`format`, `locale` and `weekStart` work as on the date picker; This week counts
                      from the week's first day. Typed text in the catalogue's own words for an open
                      start or end (`dateRangeFrom`, `dateRangeTo`) is read back: type
                      'starting 05.03.2026' into the second field."
                    >
                        <div className="grid max-w-xl gap-4">
                            <DateRangePicker
                                from={usFrom}
                                onFromChange={setUsFrom}
                                to={usTo}
                                onToChange={setUsTo}
                                format="locale"
                                locale="en-US"
                                weekStart="locale"
                                aria-label="Repair jobs between"
                                className="w-96"
                            />
                            <UiLabelsProvider labels={{ dateRangeFrom: 'starting {date}' }}>
                                <DateRangePicker
                                    from={wordedFrom}
                                    onFromChange={setWordedFrom}
                                    to={wordedTo}
                                    onToChange={setWordedTo}
                                    aria-label="Repair jobs, worded"
                                    className="w-96"
                                />
                            </UiLabelsProvider>
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Range: {usFrom || '…'} – {usTo || '…'} · {wordedFrom || '…'} –{' '}
                            {wordedTo || '…'}
                        </p>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Two steps, one end, disabled and invalid"
                    note="Open the first field and click a day: the field shows the start and the
                      panel asks for the end. A range with only a start reads `from …`. A
                      disabled field locks the buttons, and `aria-invalid` is the destructive
                      edge."
                >
                    <div className="grid max-w-xl gap-4">
                        {/* Carries the second open state, which clicks a day to start a range. */}
                        <DateRangePicker
                            from={stepFrom}
                            to={stepTo}
                            onFromChange={setStepFrom}
                            onToChange={setStepTo}
                            data-testid="date-range-step"
                            aria-label="Pick a start, then an end"
                            className="w-96"
                        />
                        <DateRangePicker
                            from={openFrom}
                            to={openTo}
                            onFromChange={setOpenFrom}
                            onToChange={setOpenTo}
                            aria-label="A range with only a start"
                            className="w-96"
                        />
                        <DateRangePicker
                            from={disabledFrom}
                            to={disabledTo}
                            onFromChange={setDisabledFrom}
                            onToChange={setDisabledTo}
                            disabled
                            aria-label="A disabled range"
                            className="w-96"
                        />
                        <DateRangePicker
                            from={invalidFrom}
                            to={invalidTo}
                            onFromChange={setInvalidFrom}
                            onToChange={setInvalidTo}
                            aria-invalid="true"
                            aria-label="An invalid range"
                            className="w-96"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A range among its neighbours"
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
                        <FormField label="Booking period">
                            {({ id, describedBy }) => (
                                <DateRangePicker
                                    id={id}
                                    from={formFrom}
                                    to={formTo}
                                    onFromChange={setFormFrom}
                                    onToChange={setFormTo}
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
                        <code>{`import { DateRangePicker } from '@noix-dev/brix-react/date-range-picker';

<DateRangePicker from={from} to={to} onFromChange={setFrom} onToChange={setTo} />

The family is published on its own subpath, not through the root, because its calendar
needs the optional peers \`react-aria\`, \`react-stately\` and \`@internationalized/date\`.
Below 768px the calendar opens as a sheet from the bottom of the screen instead of a
popover.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
