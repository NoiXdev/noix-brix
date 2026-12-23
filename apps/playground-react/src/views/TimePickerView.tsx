import { useState } from 'react';
import { Button, FormField, Input, TimePicker } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { closePicker, inside, openPicker } from '../../../playground/src/lib/popoverDrive';

/**
 * What the page hands the contrast instrument on top of the resting page. The panel is
 * portalled and drawn only while open, so both columns, the selected row and the off-raster
 * entry are absent from the page until one of these runs.
 *
 * - **Open on a time**: both columns, the selected hour and minute, and the column headings.
 * - **Open on a stored minute off the raster**: the same, with the minute column carrying an
 *   entry the step does not produce. It is selected too, so its row is read as a selected row.
 *
 * Each opens by a click on the field's own button, found by the field's label, and throws
 * when the panel does not appear or already stood open. The hover wash on a row is a CSS
 * `:hover` and cannot be set from a script: that figure is recorded in `TimePicker.tsx`. The
 * footer's Clear and Done are not an open state of their own; `theme:check` holds their four pairs.
 */
const openStates: OpenState[] = [
    {
        name: 'the time panel open on a chosen time',
        open: async () => {
            const panel = await openPicker('Arrival');
            inside(panel, '[role="option"][aria-selected="true"]', 'selected hour or minute');
        },
        close: () => closePicker('Arrival'),
    },
    {
        name: 'the time panel open on a minute off the raster',
        open: async () => {
            const panel = await openPicker('Pickup');
            inside(panel, '[data-value="07"][aria-selected="true"]', 'selected off-raster minute');
        },
        close: () => closePicker('Pickup'),
    },
];

export function TimePickerView() {
    const [empty, setEmpty] = useState('');
    const [chosen, setChosen] = useState('09:30');
    // A stored minute the raster of 15 does not hold, so the minute column grows an entry for it.
    const [off, setOff] = useState('09:07');
    const [disabled, setDisabled] = useState('14:00');
    const [invalid, setInvalid] = useState('');
    const [fine, setFine] = useState('18:20');
    const [benchStart, setBenchStart] = useState('');
    const [collection, setCollection] = useState('16:30');
    const [dropOff, setDropOff] = useState('08:15');
    const [handOver, setHandOver] = useState('');

    const [start, setStart] = useState('');
    const [finish, setFinish] = useState('');
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="time-picker"
            crumb="Date & time · Time picker"
            title="Time picker"
            openStates={openStates}
            lead="A time of day, typed or picked. Type 9:30 or 0930 and it is read as 09:30, or open the
              panel from the clock and choose an hour and a minute. The model is `HH:MM`, an
              empty string when there is none. A stored minute the step does not produce is kept
              and shown, so the field never rewrites a time it was given."
            variants={
                <>
                    <DemoBlock
                        title="Empty, chosen, and a minute off the raster"
                        note="The minute column offers every `minuteStep` minutes, quarter hours by
                      default. A stored `09:07` is not on that raster, so the column gains an
                      entry for it rather than snapping the value to a neighbour. Each field
                      carries its own `label`, which is also what its button is named by."
                    >
                        <div className="grid max-w-xl gap-4">
                            <TimePicker
                                value={empty}
                                onValueChange={setEmpty}
                                label="Departure"
                                className="w-64"
                            />
                            <TimePicker
                                value={chosen}
                                onValueChange={setChosen}
                                label="Arrival"
                                className="w-64"
                            />
                            <TimePicker
                                value={off}
                                onValueChange={setOff}
                                label="Pickup"
                                className="w-64"
                            />
                            <TimePicker
                                value={fine}
                                onValueChange={setFine}
                                label="Reminder"
                                minuteStep={5}
                                className="w-64"
                            />
                        </div>
                        <p className="text-muted-foreground mt-4 text-xs">
                            Read on Enter or on leaving the field: <code>14:45</code>,{' '}
                            <code>1445</code>, <code>14.45</code>, <code>14,45</code>,{' '}
                            <code>9:5</code> and a bare hour, <code>8</code>. Enter confirms the
                            field rather than sending a form. While typing, only a whole time
                            commits.
                        </p>
                        <TimePicker
                            value={benchStart}
                            onValueChange={setBenchStart}
                            label="Bench start"
                            className="mt-2 w-64"
                        />
                        <p className="text-muted-foreground mt-2 text-xs">
                            Value: {benchStart || '…'}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Clear and Done"
                        note="`footer` adds a row under the columns. Clear empties the field and Done
                          closes the panel, and both put focus back in the input. A pick has already
                          committed, so Done commits nothing. A required field draws no Clear."
                    >
                        <div className="grid max-w-xl gap-4" data-testid="time-picker-footer">
                            <TimePicker
                                value={collection}
                                onValueChange={setCollection}
                                label="Collection"
                                footer
                                className="w-64"
                            />
                            <TimePicker
                                value={dropOff}
                                onValueChange={setDropOff}
                                label="Drop-off"
                                footer
                                required
                                className="w-64"
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Collection: {collection || '…'} · Drop-off: {dropOff || '…'}
                        </p>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled, and refused"
                    note="A disabled field keeps its value and cannot open the panel. An `error`
                      turns the border and ring, and is announced with the field."
                >
                    <div className="grid max-w-xl gap-4">
                        <TimePicker
                            value={disabled}
                            onValueChange={setDisabled}
                            label="Closing"
                            disabled
                            className="w-64"
                        />
                        <TimePicker
                            value={invalid}
                            onValueChange={setInvalid}
                            label="Opening"
                            required
                            error="Say when the doors open."
                            className="w-64"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <>
                    <DemoBlock
                        title="Two times in a form"
                        note="The field carries its own label and hint, so it sits in a form without a
                      `FormField` around it."
                    >
                        <form
                            className="grid max-w-xl gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setSaved('Saved');
                            }}
                        >
                            <TimePicker
                                value={start}
                                onValueChange={setStart}
                                label="Starts"
                                hint="Local time."
                                required
                            />
                            <TimePicker value={finish} onValueChange={setFinish} label="Ends" />
                            <FormField label="Note">{({ id }) => <Input id={id} />}</FormField>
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
                    <DemoBlock
                        title="Inside a form field"
                        note="Inside a `FormField` the field draws the label, the hint, the marker and the
                      error, and the picker draws none of its own: it takes the field's wiring,
                      and its clock button is named after the field's label."
                    >
                        <div className="grid max-w-xl gap-3">
                            <FormField
                                label="Hand-over time"
                                hint="When the customer collects the bike."
                                required
                                error={handOver ? undefined : 'Say when the bike is collected.'}
                            >
                                {() => (
                                    <TimePicker
                                        value={handOver}
                                        onValueChange={setHandOver}
                                        className="w-64"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { TimePicker } from '@noix-dev/brix-react';

<TimePicker value={time} onValueChange={setTime} label="Arrival" minuteStep={15} />

The model is \`HH:MM\` or an empty string. The button that opens the panel is named
"Choose a time, <label>", so two pickers on one page are told apart by their \`label\`.
It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
