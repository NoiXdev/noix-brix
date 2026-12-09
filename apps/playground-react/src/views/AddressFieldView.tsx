import { useState } from 'react';
import { AddressField, Button } from '@noix-dev/brix-react';
import type { PostalAddress } from '@noix-dev/brix-core';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { closeAddress, openAddress } from '../../../playground/src/lib/popoverDrive';

/**
 * What the page hands the contrast instrument on top of the resting page. The dialog is drawn
 * only while open and is portalled to `document.body`, so its six-column grid, its labels and
 * its footer are absent from the page until one of these runs.
 *
 * - **Open on a filled address**: the dialog with every input holding a part.
 * - **Open on an empty address**: the same dialog with its inputs blank, which is the one
 *   state where the inputs' placeholder-less empty ground is on screen.
 *
 * Each opens by a click on the field's own button, found by the field's label, and closes
 * through the dialog's cross. A dialog that does not appear throws, naming it.
 */
const openStates: OpenState[] = [
    {
        name: 'the address dialog open on a filled address',
        open: () => openAddress('Delivery'),
        close: () => closeAddress(),
    },
    {
        name: 'the address dialog open on an empty address',
        open: () => openAddress('Billing'),
        close: () => closeAddress(),
    },
];

export function AddressFieldView() {
    const [filled, setFilled] = useState<PostalAddress | null>({
        street: 'Lindenallee',
        houseNumber: '14',
        postalCode: '80331',
        city: 'München',
        country: 'Germany',
    });
    const [empty, setEmpty] = useState<PostalAddress | null>(null);
    const [disabled, setDisabled] = useState<PostalAddress | null>({
        street: 'Hafenstrasse',
        houseNumber: '3',
        postalCode: '20457',
        city: 'Hamburg',
        country: 'Germany',
    });
    const [refused, setRefused] = useState<PostalAddress | null>(null);

    // A customer reached through a shop, with no country stored: the default stands in for it.
    const [workshop, setWorkshop] = useState<PostalAddress | null>({
        street: 'Mill Lane',
        houseNumber: '4',
        addition: 'c/o Riverside Cycles\nRear entrance, courtyard',
        postalCode: '10115',
        city: 'Berlin',
        country: '',
    });
    const [billing, setBilling] = useState<PostalAddress | null>(null);
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="address-field"
            crumb="More pickers · Address field"
            title="Address field"
            openStates={openStates}
            lead="A postal address, read as a summary and edited in a dialog. The field shows the
              address as lines, or says there is none, and one button opens the five parts on a
              six-column grid. The model is the five parts, or `null` for no address; a
              `summary` prop lets a server's own formatting win over the one built here."
            variants={
                <>
                    <DemoBlock
                        title="A filled summary and an empty one"
                        note="The two fields carry different labels, because the button's name is composed
                      from the label. Open either to see the dialog: street and city take four
                      columns, the number and postcode two, the country the whole row."
                    >
                        <div className="grid max-w-xl gap-4">
                            <AddressField
                                value={filled}
                                onValueChange={setFilled}
                                label="Delivery"
                            />
                            <AddressField value={empty} onValueChange={setEmpty} label="Billing" />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An extra line and a default country"
                        note="The extra line holds a care-of name and where to find the door, and its
                      lines follow the street in the summary. The stored country is empty, so the
                      dialog opens on Germany, and saving it unchanged hands nothing back."
                    >
                        <AddressField
                            value={workshop}
                            onValueChange={setWorkshop}
                            label="Pick-up"
                            withAddition
                            defaultCountry="Germany"
                            className="max-w-xl"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled, and refused"
                    note="A disabled field keeps its summary and cannot open. A `fieldErrors` entry
                      is named in one alert under the summary, and again beside its input when
                      the dialog is open."
                >
                    <div className="grid max-w-xl gap-4">
                        <AddressField
                            value={disabled}
                            onValueChange={setDisabled}
                            label="Locked"
                            disabled
                        />
                        <AddressField
                            value={refused}
                            onValueChange={setRefused}
                            label="Refused"
                            fieldErrors={{ postalCode: 'This postcode does not exist.' }}
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock title="An address in a form" note="The field carries its own heading.">
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <AddressField
                            value={billing}
                            onValueChange={setBilling}
                            label="Invoice address"
                        />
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
                        <code>{`import { AddressField } from '@noix-dev/brix-react';

<AddressField value={address} onValueChange={setAddress} label="Delivery" fieldErrors={errors} />

\`PostalAddress\` and its helpers come from \`@noix-dev/brix-core\`. The country is free text.
It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
