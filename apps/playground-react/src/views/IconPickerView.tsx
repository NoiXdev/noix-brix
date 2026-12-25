import { useState } from 'react';
import { remapIconGroups } from '@noix-dev/brix-core';
import { Button, FormField, IconPicker } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { closePicker, inside, openPicker } from '../../../playground/src/lib/popoverDrive';

/**
 * What the page hands the contrast instrument on top of the resting page. The panel is
 * portalled and drawn only while open, so the search field, the grouped grid and the "No
 * symbol" entry are absent from the page until one of these runs.
 *
 * - **Open on a catalogue symbol**: the search field, the group headings and the grid, with
 *   the chosen cell filled by `--primary`.
 * - **Open on a symbol the catalogue lacks**: the same, with the synthetic "Currently chosen"
 *   group on top of the grid. It is the only state that puts that heading on the page.
 * - **Open on no symbol**: the "No symbol" entry pressed, so its semibold ink is read.
 *
 * The chosen cell's ink is an emoji on `--primary`, and the walk reads text ink, not glyphs:
 * that pairing is not measurable here and is taken by hand, or not at all.
 *
 * Each opens by a click on the field's own button, found by the field's label, and throws
 * when the panel does not appear or the thing the state exists to show is not in it.
 */
/** The built-in groups under ids an application stores, headed by its own words. */
const ownGroups = remapIconGroups({ places: 'locations', office: 'paperwork', symbols: 'signs' });
const ownHeadings = { locations: 'Locations', paperwork: 'Paperwork', signs: 'Signs' };
const rideNames = { '🚴': ['fahrräder'] };
/** A catalogue of the workshop's own, each entry with a name a reader speaks in place of the symbol. */
const jobSigns = [
    { symbol: '🔧', group: 'bench', keys: ['spanner'], name: 'Wheel truing' },
    { symbol: '🛞', group: 'bench', keys: ['tyre'], name: 'Tyre change' },
    { symbol: '🚲', group: 'bench', keys: ['cycle'] },
];

const openStates: OpenState[] = [
    {
        name: 'the icon panel open on a catalogue symbol',
        open: async () => {
            const panel = await openPicker('Trophy');
            inside(panel, '[role="option"][aria-selected="true"]', 'chosen cell');
            inside(panel, 'input[role="combobox"]', 'search field');
        },
        close: () => closePicker('Trophy'),
    },
    {
        name: 'the icon panel open on a symbol outside the catalogue',
        open: async () => {
            const panel = await openPicker('Kite');
            inside(panel, '[role="group"]', 'group');
            if (!panel.textContent?.includes('Currently chosen')) {
                throw new Error('the open panel has no "Currently chosen" group');
            }
        },
        close: () => closePicker('Kite'),
    },
    {
        name: 'the icon panel open on no symbol',
        open: async () => {
            const panel = await openPicker('Pin');
            inside(panel, 'button[aria-pressed="true"]', 'pressed "No symbol" entry');
        },
        close: () => closePicker('Pin'),
    },
];

export function IconPickerView() {
    const [mechanicSymbol, setMechanicSymbol] = useState('');
    const [chosen, setChosen] = useState('🏆');
    const [empty, setEmpty] = useState('');
    // A symbol the catalogue does not hold, so the panel puts it in a group of its own on top.
    const [foreign, setForeign] = useState('🪁');
    const [disabled, setDisabled] = useState('🎯');
    const [invalid, setInvalid] = useState('');

    const [ride, setRide] = useState('🚴');
    const [jobSign, setJobSign] = useState('🔧');
    const [ownSign, setOwnSign] = useState('');
    const [badge, setBadge] = useState('🎉');
    const [sign, setSign] = useState('');
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="icon-picker"
            crumb="More pickers · Icon picker"
            title="Icon picker"
            openStates={openStates}
            lead="One symbol from a searchable catalogue of 190, in ten groups. The model
              is the symbol itself, an empty string for none. A stored symbol the catalogue does
              not hold is kept, and shown in a group of its own at the top of the panel, so the
              field never loses what it was given."
            variants={
                <>
                    <DemoBlock
                        title="A symbol, none, and a symbol outside the catalogue"
                        note="Open the second to see the top group. The three fields carry different
                      labels because the button's name is composed from the label."
                    >
                        <div className="grid max-w-xl gap-4">
                            <IconPicker
                                value={chosen}
                                onValueChange={setChosen}
                                label="Trophy"
                                className="w-64"
                            />
                            <IconPicker
                                value={foreign}
                                onValueChange={setForeign}
                                label="Kite"
                                className="w-64"
                            />
                            <IconPicker
                                value={empty}
                                onValueChange={setEmpty}
                                label="Pin"
                                className="w-64"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own group ids"
                        note="The built-in groups under the ids an application stores (places, office and
                      symbols as locations, paperwork and signs), headed by its own words. The
                      search folds umlauts to their digraphs here: try fahrraeder."
                    >
                        <IconPicker
                            value={ride}
                            onValueChange={setRide}
                            {...ownGroups}
                            label="Workshop sign"
                            groupNames={ownHeadings}
                            searchNames={rideNames}
                            foldDigraphs
                            className="w-64"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Spoken names"
                        note="An entry with a name is announced by it, and the symbol stays its visible text.
                      The name is searched too: try truing. The last entry has none, so a reader
                      speaks its symbol."
                    >
                        <IconPicker
                            value={jobSign}
                            onValueChange={setJobSign}
                            label="Job sign"
                            icons={jobSigns}
                            groupNames={{ bench: 'Bench' }}
                            className="w-64"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A symbol of your own"
                        note="With allowCustom, a search that is one emoji offers it as a symbol of
                      its own: type 🦄 and press Enter. An emoji the catalogue holds is shown once,
                      in its group."
                    >
                        <IconPicker
                            value={ownSign}
                            onValueChange={setOwnSign}
                            label="Bench sign"
                            allowCustom
                            className="w-64"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled, and refused"
                    note="A disabled field keeps its symbol and cannot open. An `error` turns the
                      border and ring and is announced with the field."
                >
                    <div className="grid max-w-xl gap-4">
                        <IconPicker
                            value={disabled}
                            onValueChange={setDisabled}
                            label="Locked"
                            disabled
                            className="w-64"
                        />
                        <IconPicker
                            value={invalid}
                            onValueChange={setInvalid}
                            label="Required"
                            required
                            error="Choose a symbol for the category."
                            className="w-64"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <>
                    <DemoBlock
                        title="Symbols in a form"
                        note="The field carries its own label and hint."
                    >
                        <form
                            className="grid max-w-xl gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setSaved('Saved');
                            }}
                        >
                            <IconPicker
                                value={badge}
                                onValueChange={setBadge}
                                label="Badge"
                                hint="Shown beside the title."
                            />
                            <IconPicker value={sign} onValueChange={setSign} label="Sign" />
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
                      and its trigger is named after the field's label."
                    >
                        <div className="grid max-w-xl gap-3">
                            <FormField
                                label="Mechanic symbol"
                                hint="Shown beside the mechanic on the board."
                                required
                                error={
                                    mechanicSymbol ? undefined : 'Choose a symbol for the mechanic.'
                                }
                            >
                                {() => (
                                    <IconPicker
                                        value={mechanicSymbol}
                                        onValueChange={setMechanicSymbol}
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
                        <code>{`import { IconPicker } from '@noix-dev/brix-react';

<IconPicker value={symbol} onValueChange={setSymbol} label="Badge" searchNames={{ '🏆': ['pokal'] }} />

The model is the symbol, or an empty string. The button is named
"Choose a symbol, <label>". \`searchNames\` adds search words in the reader's language.
It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
