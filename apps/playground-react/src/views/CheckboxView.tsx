import { useState } from 'react';
import { Button, Checkbox, CheckboxField, FormField, Input, Label } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

interface Part {
    name: string;
    done: boolean;
}

export function CheckboxView() {
    const [off, setOff] = useState(false);
    const [on, setOn] = useState(true);
    const [focusOn, setFocusOn] = useState(true);
    const [mixed, setMixed] = useState<boolean | 'indeterminate'>('indeterminate');

    const [parts, setParts] = useState<Part[]>([
        { name: 'New brake pads', done: true },
        { name: 'Cable and housing', done: false },
        { name: 'Chain', done: false },
    ]);
    const doneCount = parts.filter((part) => part.done).length;
    const allDone: boolean | 'indeterminate' =
        doneCount === 0 ? false : doneCount === parts.length ? true : 'indeterminate';
    const setAll = (value: boolean) =>
        setParts((current) => current.map((part) => ({ ...part, done: value })));
    const setPart = (name: string, value: boolean) =>
        setParts((current) =>
            current.map((part) => (part.name === name ? { ...part, done: value } : part)),
        );

    const [tell, setTell] = useState(true);
    const [wash, setWash] = useState(false);
    const [note, setNote] = useState('');

    const [notify, setNotify] = useState(true);
    const [invoice, setInvoice] = useState(false);
    const [terms, setTerms] = useState(false);

    return (
        <FamilyPage
            family="checkbox"
            crumb="Controls · Checkbox"
            title="Checkbox"
            lead="One box for one yes-or-no answer, or for picking items from a list. A box that stands for
              a group of boxes can also be half-ticked; that state is display only, and a click on
              it always answers with a plain true or false."
            variants={
                <>
                    <DemoBlock
                        title="Unchecked, checked and half-ticked"
                        note="The fill is the theme's `--primary` and the tick is `--primary-foreground`, so
                      in dark mode the box turns light and the tick turns dark with no `dark:` class
                      anywhere. The resting edge is `--muted-foreground`."
                    >
                        <div className="flex items-center gap-6">
                            <Checkbox value={off} onValueChange={setOff} aria-label="Unchecked" />
                            <Checkbox value={on} onValueChange={setOn} aria-label="Checked" />
                            <Checkbox
                                value={mixed}
                                onValueChange={setMixed}
                                aria-label="Half-ticked"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A group and its parent"
                        note="The top box shows how many of the jobs below are done. Click it and it answers
                      true; this page turns that into all done, or none."
                    >
                        <div className="grid max-w-sm gap-2">
                            <Label className="font-semibold">
                                <Checkbox
                                    value={allDone}
                                    onValueChange={(v) => setAll(allDone === true ? false : v)}
                                />
                                Parts for the Cargo bike
                            </Label>
                            {parts.map((part) => (
                                <Label key={part.name} className="ml-6">
                                    <Checkbox
                                        value={part.done}
                                        onValueChange={(v) => setPart(part.name, v)}
                                    />
                                    {part.name}
                                </Label>
                            ))}
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Focus, disabled, and disabled and checked"
                        note="Tab to the first two boxes to see the ring. `--ring` is the same colour as the checked
                      fill in most themes, so the ring sits 2px off the box, on a gap of
                      `--background`; the second box is checked so you can see it hold. A disabled box
                      keeps its fill at half strength, and its label dims with it."
                    >
                        <div className="grid max-w-sm gap-3">
                            <Label>
                                <Checkbox value={off} onValueChange={setOff} />
                                Focus me with the Tab key
                            </Label>
                            <Label>
                                <Checkbox value={focusOn} onValueChange={setFocusOn} />
                                Focus me too, I am already checked
                            </Label>
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="checkbox-locked"
                                    value={false}
                                    disabled
                                    className="peer"
                                />
                                <Label htmlFor="checkbox-locked">Booked by another mechanic</Label>
                            </div>
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="checkbox-locked-on"
                                    value={true}
                                    disabled
                                    className="peer"
                                />
                                <Label htmlFor="checkbox-locked-on">Already invoiced</Label>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Size comes from the caller"
                        note="The default is 20px. A caller class wins over it, so a roomier box on a touch
                      surface is one class."
                    >
                        <div className="flex items-center gap-6">
                            <Checkbox value={on} onValueChange={setOn} aria-label="Default size" />
                            <Checkbox
                                value={on}
                                onValueChange={setOn}
                                className="h-6 w-6"
                                aria-label="Larger"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <DemoBlock
                        title="A box inside its label, among fields"
                        note="A box is more often wrapped by its label than placed beside one: the whole
                      line is the click target, with no `for` and no `id` to keep in step. The
                      first field is a real form field."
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
                            <Label>
                                <Checkbox value={tell} onValueChange={setTell} />
                                Tell the customer when it is done
                            </Label>
                            <Label>
                                <Checkbox value={wash} onValueChange={setWash} />
                                Wash the bike before it goes back
                            </Label>
                            <div className="flex items-center gap-2">
                                <Button>Save</Button>
                                <Button variant="outline">Cancel</Button>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A box with its label and a line under it"
                        note="`CheckboxField` is the switch field's leading row with a box in it, for an option
                      that is saved with its form. A press on the label or on the line under it ticks
                      the box. An error is drawn under the row in `--destructive` and gives the box a
                      full-strength destructive edge; a reason keeps the box focusable and says why
                      it cannot change."
                    >
                        <div className="grid max-w-md gap-4">
                            <CheckboxField
                                value={notify}
                                onValueChange={setNotify}
                                label="Notify the customer"
                                description="Sends an email when the job is marked done."
                            />
                            <CheckboxField
                                value={terms}
                                onValueChange={setTerms}
                                label="The customer agreed to the repair quote"
                                error="Confirm the quote before the bike goes on the stand."
                            />
                            <CheckboxField
                                value={invoice}
                                onValueChange={setInvoice}
                                label="Send the invoice by post"
                                description="A printed copy goes out with the next delivery."
                                disabledReason="The customer has no postal address on file."
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Label>
    <Checkbox value={tell} onValueChange={setTell} />
    Tell the customer when it is done
</Label>

The tick and the dash are props, \`check\` and \`indeterminate\`:
<Checkbox value={tell} onValueChange={setTell} check={…} />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
