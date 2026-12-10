import { useState } from 'react';
import { Button, ColourPicker, FormField } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { closePicker, inside, openPicker } from '../../../playground/src/lib/popoverDrive';

/**
 * What the page hands the contrast instrument on top of the resting page. The panel is
 * portalled and drawn only while open, so the swatch grid, the custom row and the "No colour"
 * entry are absent from the page until one of these runs.
 *
 * - **Open on a palette colour**: the grid with its chosen swatch ringed, the "Custom" toggle
 *   with its row closed, and the "No colour" entry unpressed.
 * - **Open on a custom colour**: the same panel with the custom row open, which the panel opens
 *   by itself because the stored colour is not one of the palette's. This is the only state
 *   that puts the row's hex input and its dot on the page.
 * - **Open on no colour**: the "No colour" entry pressed, so its semibold ink is read.
 *
 * Each opens by a click on the field's own button, found by the field's label, and throws
 * when the panel does not appear or the thing the state exists to show is not in it. The
 * swatches carry no text, so the walk reads their neighbours; a swatch's ring is a
 * non-text figure and is recorded in `ColourPicker.tsx`.
 */
const openStates: OpenState[] = [
    {
        name: 'the colour panel open on a palette colour',
        open: async () => {
            const panel = await openPicker('Brand');
            inside(panel, '[role="option"][aria-selected="true"]', 'chosen swatch');
        },
        close: () => closePicker('Brand'),
    },
    {
        name: 'the colour panel open on a custom colour, its row open',
        open: async () => {
            const panel = await openPicker('Highlight');
            inside(panel, 'input[type="text"]', 'custom hex input');
        },
        close: () => closePicker('Highlight'),
    },
    {
        name: 'the colour panel open on no colour',
        open: async () => {
            const panel = await openPicker('Border');
            inside(panel, 'button[aria-pressed="true"]', 'pressed "No colour" entry');
        },
        close: () => closePicker('Border'),
    },
];

/** Eight job categories, each colour stored in lower case and named for the person choosing. */
const jobColours = [
    { value: '#c0392b', label: 'Repair red' },
    { value: '#2471a3', label: 'Service blue' },
    { value: '#1e8449', label: 'Tune-up green' },
    { value: '#b9770e', label: 'Parts amber' },
    { value: '#6c3483', label: 'Custom build purple' },
    { value: '#117a65', label: 'Wheel teal' },
    { value: '#5d6d7e', label: 'Storage grey' },
    { value: '#a04000', label: 'Rust brown' },
];

export function ColourPickerView() {
    const [frameColour, setFrameColour] = useState('');
    const [chosen, setChosen] = useState('#0D4F4F');
    const [empty, setEmpty] = useState('');
    // Not one of the palette's fifty, so opening the panel opens the custom row on it.
    const [custom, setCustom] = useState('#7A3E9D');
    const [disabled, setDisabled] = useState('#E8732A');
    const [invalid, setInvalid] = useState('');

    const [category, setCategory] = useState('#2471a3');
    // A frame colour mixed by eye: the system's own picker sits in the custom row.
    const [frame, setFrame] = useState('#3B8C5A');
    const [accent, setAccent] = useState('#E8732A');
    const [trim, setTrim] = useState('');
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="colour-picker"
            crumb="More pickers · Colour picker"
            title="Colour picker"
            openStates={openStates}
            lead="One colour from a palette of fifty, or any hex of the person's own. The model is
              `#RRGGBB`, an empty string for no colour. The panel opens its custom row by itself
              when the stored colour is not one of the swatches, so a colour somebody typed is
              never hidden behind a closed toggle."
            variants={
                <>
                    <DemoBlock
                        title="A colour, none, and a colour off the palette"
                        note="The field shows a dot and the hex, or the word for none. The three fields
                      here carry different labels because the button's name is composed from the
                      label, and a page of identical names could not tell them apart."
                    >
                        <div className="grid max-w-xl gap-4">
                            <ColourPicker
                                value={chosen}
                                onValueChange={setChosen}
                                label="Brand"
                                className="w-64"
                            />
                            <ColourPicker
                                value={custom}
                                onValueChange={setCustom}
                                label="Highlight"
                                className="w-64"
                            />
                            <ColourPicker
                                value={empty}
                                onValueChange={setEmpty}
                                label="Border"
                                className="w-64"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own palette"
                        note="Eight job categories in place of the fifty, each named. With hexCase
                      preserve the stored value keeps the palette's lower-case spelling."
                    >
                        <div className="grid max-w-xl gap-2">
                            <ColourPicker
                                value={category}
                                onValueChange={setCategory}
                                label="Job category"
                                palette={jobColours}
                                hexCase="preserve"
                                className="w-64"
                            />
                            <p className="text-muted-foreground text-xs">
                                Stored:{' '}
                                <code data-testid="stored-category">{category || 'nothing'}</code>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Mix your own"
                        note="With mixable the custom row's dot is the system's colour picker. Mixing
                      writes the hex field, and closing the system picker sets the colour once."
                    >
                        <div className="grid max-w-xl gap-2">
                            <ColourPicker
                                value={frame}
                                onValueChange={setFrame}
                                label="Mudguard colour"
                                mixable
                                className="w-64"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled, and refused"
                    note="A disabled field keeps its colour and cannot open. An `error` turns the
                      border and ring and is announced with the field."
                >
                    <div className="grid max-w-xl gap-4">
                        <ColourPicker
                            value={disabled}
                            onValueChange={setDisabled}
                            label="Locked"
                            disabled
                            className="w-64"
                        />
                        <ColourPicker
                            value={invalid}
                            onValueChange={setInvalid}
                            label="Required"
                            required
                            error="Choose a colour for the badge."
                            className="w-64"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <>
                    <DemoBlock
                        title="Colours in a form"
                        note="The field carries its own label and hint."
                    >
                        <form
                            className="grid max-w-xl gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setSaved('Saved');
                            }}
                        >
                            <ColourPicker
                                value={accent}
                                onValueChange={setAccent}
                                label="Accent"
                                hint="Used for the headline."
                            />
                            <ColourPicker value={trim} onValueChange={setTrim} label="Trim" />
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
                                label="Frame colour"
                                hint="The main tube, as the customer ordered it."
                                required
                                error={frameColour ? undefined : 'Choose the frame colour.'}
                            >
                                {() => (
                                    <ColourPicker
                                        value={frameColour}
                                        onValueChange={setFrameColour}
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
                        <code>{`import { ColourPicker } from '@noix-dev/brix-react';

<ColourPicker value={colour} onValueChange={setColour} label="Accent" />

The model is \`#RRGGBB\` upper-case, or an empty string. The button is named
"Choose a colour, <label>". The palette is \`PALETTE\` in \`@noix-dev/brix-core\`.
It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
