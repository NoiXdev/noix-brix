import { useState } from 'react';
import { Button, FormField, Input, SegmentedChoice } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const visibility = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)' },
    { value: 'customer', label: 'Customer' },
];
const twoWay = [
    { value: 'bench', label: 'On the bench' },
    { value: 'shelf', label: 'On the shelf' },
];
const withOffOne = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)', disabled: true },
    { value: 'customer', label: 'Customer' },
];

export function SegmentedChoiceView() {
    const [three, setThree] = useState('all');
    const [two, setTwo] = useState('bench');
    const [focus, setFocus] = useState('shop');
    const [offOne, setOffOne] = useState('shop');
    const [locked, setLocked] = useState('customer');
    const [note, setNote] = useState('');
    const [formVisibility, setFormVisibility] = useState('shop');

    return (
        <FamilyPage
            family="segmented-choice"
            crumb="Controls · Segmented choice"
            title="Segmented choice"
            lead="One of a few options, all of them visible, for choices where seeing the alternatives is
              part of making the choice. It is a radio group: Tab lands on the chosen option once,
              and the arrow keys move to the next or previous option and choose it. Past three or
              four options a select is the better tool."
            variants={
                <DemoBlock
                    title="Three options, and two"
                    note="The chosen option is a wash of the section accent with the primary ink on it, and a
                      `--primary` edge: the wash alone is only 1.1-1.2:1 against the page, too faint
                      to say which is chosen. The others are muted ink."
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <SegmentedChoice
                            value={three}
                            onValueChange={setThree}
                            options={visibility}
                            groupLabel="Visibility"
                        />
                        <SegmentedChoice
                            value={two}
                            onValueChange={setTwo}
                            options={twoWay}
                            groupLabel="Where the part is"
                            testidPrefix="where"
                        />
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Focus, one option off, and all of it disabled"
                    note="Tab to the first group: the chosen option takes the ring, 2px off its edge on a
                      gap of `--background`. Press the right arrow to move and choose, Home and End to
                      jump. In the second group the arrows step over the disabled option. A disabled
                      group fades to about half strength and takes no keys."
                >
                    <div className="grid max-w-xl gap-3">
                        <SegmentedChoice
                            value={focus}
                            onValueChange={setFocus}
                            options={visibility}
                            groupLabel="Focus me with the Tab key"
                            testidPrefix="focus"
                        />
                        <SegmentedChoice
                            value={offOne}
                            onValueChange={setOffOne}
                            options={withOffOne}
                            groupLabel="One option off"
                            testidPrefix="off"
                        />
                        <SegmentedChoice
                            value={locked}
                            onValueChange={setLocked}
                            options={visibility}
                            groupLabel="Disabled"
                            disabled
                            testidPrefix="locked"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Among its neighbours"
                    note="The group is named by its own group label, so the form field's label is there for
                      the eye; a label cannot point at a group, only at one control."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormField label="Pick-up note">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={note}
                                    onValueChange={setNote}
                                    placeholder="Call before noon"
                                />
                            )}
                        </FormField>
                        <FormField label="Who can read this note">
                            {({ id, describedBy }) => (
                                <SegmentedChoice
                                    id={id}
                                    value={formVisibility}
                                    onValueChange={setFormVisibility}
                                    options={visibility}
                                    groupLabel="Who can read this note"
                                    aria-describedby={describedBy}
                                    testidPrefix="form"
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<SegmentedChoice
    value={visibility}
    onValueChange={setVisibility}
    options={[{ value: 'shop', label: 'Workshop' }]}
    groupLabel="Who can read this note"
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
