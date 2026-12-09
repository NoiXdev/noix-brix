import { useState } from 'react';
import { Button, FormField, Input, Label, RadioGroup } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const handoverOptions = [
    { value: 'pickup', label: 'Collect from the workshop' },
    { value: 'delivery', label: 'Deliver to the customer' },
];

const emailProblem = (value: string): string | undefined =>
    /^\S+@\S+\.\S+$/.test(value) ? undefined : 'That is not an e-mail address.';

export function FormFieldView() {
    const [customer, setCustomer] = useState('Ines Carvalho');
    const [hintTag, setHintTag] = useState('');
    const [stateEmail, setStateEmail] = useState('not-an-address');
    const [formTag, setFormTag] = useState('');
    const [formEmail, setFormEmail] = useState('not-an-address');
    const [frameSize, setFrameSize] = useState('');
    const [invalidFrame, setInvalidFrame] = useState('');
    const [search, setSearch] = useState('');
    const [handover, setHandover] = useState<string | undefined>(undefined);

    const stateEmailProblem = emailProblem(stateEmail);
    const formEmailProblem = emailProblem(formEmail);
    const invalidFrameProblem = invalidFrame.trim() ? undefined : 'Enter a frame size.';

    return (
        <FamilyPage
            family="form-field"
            crumb="Controls · Form field"
            title="Form field"
            lead="A label and its control as one unit. The field hands the control an id and points the
              label at it, so the pair is wired for a click and for a screen reader without the
              caller inventing a name. A hint goes under the control; an error is announced."
            variants={
                <DemoBlock
                    title="The two label styles"
                    note="`default` is the sentence-case label of a dense screen. `caps` is the small
                      uppercase one of an entry surface; the text in the page stays as written."
                >
                    <div className="grid max-w-md gap-4">
                        <FormField label="Customer name">
                            {({ id }) => (
                                <Input id={id} value={customer} onValueChange={setCustomer} />
                            )}
                        </FormField>
                        <FormField label="Customer name" labelVariant="caps">
                            {({ id }) => (
                                <Input id={id} value={customer} onValueChange={setCustomer} />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="A hint and an error"
                        note="The hint is the `note` prop. The error is the `error` prop, in the destructive
                      colour and announced as an alert. `describedBy` names both, note first,
                      so a hint is read on focus too — which is why the red edge is bound on the
                      error and not on `describedBy`. Edit the e-mail to a valid address and the
                      error goes away."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField
                                label="Tag number"
                                note={
                                    <p className="text-muted-foreground text-xs">
                                        The number written on the tag that hangs off the handlebar.
                                    </p>
                                }
                            >
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        value={hintTag}
                                        onValueChange={setHintTag}
                                        aria-describedby={describedBy}
                                        placeholder="W-1054"
                                    />
                                )}
                            </FormField>
                            <FormField label="Customer e-mail" error={stateEmailProblem}>
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        value={stateEmail}
                                        onValueChange={setStateEmail}
                                        type="email"
                                        aria-describedby={describedBy}
                                        aria-invalid={stateEmailProblem ? 'true' : undefined}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Required and hint"
                        note="`required` draws the asterisk after the label, hidden from a screen reader,
                      and puts `aria-required` in `attrs`, never the native `required`. `hint` is
                      the line under the control, named by `describedBy`. The control spreads
                      `{...field.attrs}` and nothing else."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField
                                label="Frame size"
                                required
                                hint="As printed on the frame, in centimetres."
                            >
                                {(field) => (
                                    <Input
                                        {...field.attrs}
                                        value={frameSize}
                                        onValueChange={setFrameSize}
                                        placeholder="54"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Invalid"
                        note="While an error shows, `attrs` carries `aria-invalid`, which draws the red
                      edge, and the hint stays above the error: both are drawn and named, hint
                      first. Type a size and the error goes away."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField
                                label="Frame size"
                                required
                                hint="As printed on the frame, in centimetres."
                                error={invalidFrameProblem}
                            >
                                {(field) => (
                                    <Input
                                        {...field.attrs}
                                        value={invalidFrame}
                                        onValueChange={setInvalidFrame}
                                        placeholder="54"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Named without a visible label"
                        note="`labelHidden` keeps the label for a screen reader only (`sr-only`), still
                      pointing at the control. Without `label` at all no label is drawn, and the
                      control names itself with its own `aria-label`."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField label="Search the parts shelf" labelHidden>
                                {(field) => (
                                    <Input
                                        {...field.attrs}
                                        value={search}
                                        onValueChange={setSearch}
                                        placeholder="Search the parts shelf"
                                    />
                                )}
                            </FormField>
                            <FormField>
                                {(field) => (
                                    <Input
                                        {...field.attrs}
                                        aria-label="Search the jobs"
                                        placeholder="Search the jobs"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Optional"
                        note="In a form where most fields are required, the few that are not say so:
                      `optional` draws (optional) after the label, in the muted ink, and it is part
                      of the control's name. `optional` and `required` are exclusive."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField label="Frame number" optional>
                                {(field) => <Input {...field.attrs} placeholder="e.g. WTU123456" />}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Disabled"
                        note="`disabled` reaches the control through `attrs`, and the control fades
                      itself. The label fades with it; the hint does not, because it is often
                      the reason."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField
                                label="Tag number"
                                disabled
                                hint="Given by the front desk; it cannot be changed here."
                            >
                                {(field) => <Input {...field.attrs} defaultValue="W-1054" />}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Around a radio group"
                        note="A group is no labelable element, so `htmlFor` reaches nothing there.
                      `attrs` carries `aria-labelledby`, so the field's label names the group
                      with no `groupLabel`, and the group takes the hint, `aria-required` and the
                      error from the same object."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField
                                label="Handover"
                                required
                                hint="How the bike goes back to the customer."
                            >
                                {(field) => (
                                    <RadioGroup
                                        {...field.attrs}
                                        value={handover}
                                        onValueChange={setHandover}
                                        options={handoverOptions}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Fields among their neighbours"
                    note="Inside the page's form section, so the page-density axis acts on it. On
                      `dense`, from 1280px up, each label moves left of its control; on `compact`
                      the gaps and heights shrink."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormField label="Tag number">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={formTag}
                                    onValueChange={setFormTag}
                                    placeholder="W-1054"
                                />
                            )}
                        </FormField>
                        <FormField label="Customer e-mail" error={formEmailProblem}>
                            {({ id, describedBy }) => (
                                <Input
                                    id={id}
                                    value={formEmail}
                                    onValueChange={setFormEmail}
                                    type="email"
                                    aria-describedby={describedBy}
                                    aria-invalid={formEmailProblem ? 'true' : undefined}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            {/* A plain checkbox, as on the Vue page. */}
                            <input id="form-field-notify" type="checkbox" defaultChecked />
                            <Label htmlFor="form-field-notify">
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
                        <code>
                            {`<FormField label="E-mail" error={problem}>
    {({ id, describedBy }) => (
        <Input
            id={id}
            value={email}
            onValueChange={setEmail}
            aria-describedby={describedBy}
            aria-invalid={problem ? 'true' : undefined}
        />
    )}
</FormField>

The control sets \`id\` (what the label points at) and \`aria-describedby\` (the note,
then the error). \`aria-invalid\` is bound on the error itself, not on \`describedBy\`:
\`describedBy\` is set by a note alone, and a hint is not a fault.`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
