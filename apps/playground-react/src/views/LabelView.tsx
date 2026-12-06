import { useId, useState, type ReactNode } from 'react';
import { Button, Input, Label } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

// `FormField` is not ported yet, so it is plain markup around the real `Label`. Swap in
// `FormField` when it lands.
function FormFieldStandIn({
    label,
    children,
}: {
    label: string;
    children: (field: { id: string }) => ReactNode;
}) {
    const id = useId();
    return (
        <div data-slot="form-field" className="grid gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            {children({ id })}
        </div>
    );
}

export function LabelView() {
    const [tag, setTag] = useState('W-1054');
    const [note, setNote] = useState('');
    const [formTag, setFormTag] = useState('W-1054');

    return (
        <FamilyPage
            family="label"
            crumb="Controls · Label"
            title="Label"
            lead="The text that names a control. It is a real `label` element, so a click on it focuses
              the control it points at, and it dims itself beside a disabled control without the
              caller doing anything."
            variants={
                <DemoBlock
                    title="Pointing at a control"
                    note="Click the text of each label: focus moves to the field. The `for` attribute is
                      the whole mechanism."
                >
                    <div className="grid max-w-sm gap-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="label-tag">Tag number</Label>
                            <Input id="label-tag" value={tag} onValueChange={setTag} />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="label-note">Pick-up note</Label>
                            <Input
                                id="label-note"
                                value={note}
                                onValueChange={setNote}
                                placeholder="Call before noon"
                            />
                        </div>
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Beside a disabled control"
                    note="A label that is a sibling of a `peer` control dims when that control is
                      disabled, and shows the not-allowed cursor."
                >
                    <div className="flex max-w-sm items-center gap-2">
                        <input id="label-locked" type="checkbox" className="peer" disabled />
                        <Label htmlFor="label-locked">Booked by another mechanic</Label>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A label above a field, and beside a checkbox"
                    note="On the `dense` page-density axis, from 1280px up, the label of a field moves
                      left of its control. A label beside a checkbox stays where it is."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormFieldStandIn label="Tag number">
                            {({ id }) => (
                                <Input id={id} value={formTag} onValueChange={setFormTag} />
                            )}
                        </FormFieldStandIn>
                        <div className="flex items-center gap-2">
                            <input id="label-form-notify" type="checkbox" defaultChecked />
                            <Label htmlFor="label-form-notify">
                                Tell the customer when it is done
                            </Label>
                        </div>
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
                        <code>{'<Label htmlFor="tag">Tag number</Label>\n<Input id="tag" />'}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
