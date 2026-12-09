import { useState } from 'react';
import {
    Button,
    Card,
    CardAction,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    Label,
    Switch,
    SwitchField,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function SwitchView() {
    const [off, setOff] = useState(false);
    const [on, setOn] = useState(true);
    const [focusOn, setFocusOn] = useState(true);
    const [small, setSmall] = useState(true);

    const [remind, setRemind] = useState(true);
    const [express, setExpress] = useState(false);
    const [note, setNote] = useState('');

    const [textDone, setTextDone] = useState(true);
    const [photos, setPhotos] = useState(false);
    const [bookings, setBookings] = useState(true);
    const [settingsText, setSettingsText] = useState(true);
    const [settingsSignature, setSettingsSignature] = useState(false);

    return (
        <FamilyPage
            family="switch"
            crumb="Controls · Switch"
            title="Switch"
            lead="An on-or-off setting that takes effect as it is flipped. Picking items from a list, or
              agreeing to something, stays a checkbox; a switch is for a single setting."
            variants={
                <>
                    <DemoBlock
                        title="Off and on, in both sizes"
                        note="The on track is `--primary`; the thumb on it is `--primary-foreground`, so in
                      dark mode it is a light track with a dark thumb. The off track is
                      `--muted-foreground`, and the off thumb is `--background`."
                    >
                        <div className="grid gap-4">
                            <div className="flex items-center gap-6">
                                <Switch value={off} onValueChange={setOff} aria-label="Off" />
                                <Switch value={on} onValueChange={setOn} aria-label="On" />
                                <span className="text-muted-foreground text-xs">
                                    {'size="default"'} — 36 by 20
                                </span>
                            </div>
                            <div className="flex items-center gap-6">
                                <Switch
                                    value={off}
                                    onValueChange={setOff}
                                    size="sm"
                                    aria-label="Off, small"
                                />
                                <Switch
                                    value={small}
                                    onValueChange={setSmall}
                                    size="sm"
                                    aria-label="On, small"
                                />
                                <span className="text-muted-foreground text-xs">
                                    {'size="sm"'} — 28 by 16
                                </span>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With a label and a description"
                        note="`SwitchField` with `side` set to `start` puts the switch in the leading column of a
                      row, with its label and a line under it, as a checkbox lines up in a form. A
                      press on the label or on the line toggles it; the line is the switch's
                      description. The last row is the small switch, which sits on the label line."
                    >
                        <div className="grid max-w-md gap-4">
                            <SwitchField
                                value={textDone}
                                onValueChange={setTextDone}
                                side="start"
                                label="Text the customer"
                                description="Sent once, when the job is marked done."
                            />
                            <SwitchField
                                value={false}
                                side="start"
                                label="Offer a loan bike"
                                description="The loan fleet is out for service this week."
                                disabled
                            />
                            <SwitchField
                                value={photos}
                                onValueChange={setPhotos}
                                size="sm"
                                side="start"
                                label="Attach photos of the repair"
                                description="Added to the invoice."
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Settings row"
                        note="The default side, `end`: label and description first, the switch at the row's
                      end, where a stack of rows lines its switches up. The card draws the rules and
                      the padding. Tab to the second switch to see the ring. The third is disabled
                      with a reason: it stays focusable, ignores presses, and its reason is read as
                      its description, at full strength."
                    >
                        <Card className="max-w-md py-0">
                            <CardContent className="divide-border divide-y">
                                <SwitchField
                                    value={settingsText}
                                    onValueChange={setSettingsText}
                                    label="Text the customer when the job is done"
                                    description="Sends one message to the phone number on the job."
                                />
                                <SwitchField
                                    value={settingsSignature}
                                    onValueChange={setSettingsSignature}
                                    label="Ask for a signature on pick-up"
                                />
                                <SwitchField
                                    value
                                    label="Add the safety check to every job"
                                    disabledReason="Always on for warranty jobs. Change it in the warranty settings."
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Without a visible label"
                        note="A switch in a card header, named by `aria-label` alone: the `SwitchField` draws
                      no label and no row press, so only the switch toggles."
                    >
                        <Card className="max-w-md">
                            <CardHeader>
                                <CardTitle>Online bookings</CardTitle>
                                <CardAction>
                                    <SwitchField
                                        value={bookings}
                                        onValueChange={setBookings}
                                        aria-label="Take online bookings"
                                    />
                                </CardAction>
                            </CardHeader>
                            <CardContent className="text-muted-foreground text-sm">
                                Customers can book a slot on the bench from the website.
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Focus, disabled, and disabled and on"
                    note="Tab to the first two switches to see the ring. `--ring` is the same colour as the on
                      track in most themes, so the ring sits 2px off the switch, on a gap of
                      `--background`; the second switch is on so you can see it hold. A disabled switch
                      fades to about half strength in either position."
                >
                    <div className="grid max-w-sm gap-3">
                        <Label>
                            <Switch value={off} onValueChange={setOff} />
                            Focus me with the Tab key
                        </Label>
                        <Label>
                            <Switch value={focusOn} onValueChange={setFocusOn} />
                            Focus me too, I am already on
                        </Label>
                        <div className="flex items-center gap-2">
                            <Switch id="switch-locked" value={false} disabled className="peer" />
                            <Label htmlFor="switch-locked">Workshop closed on Mondays</Label>
                        </div>
                        <div className="flex items-center gap-2">
                            <Switch id="switch-locked-on" value={true} disabled className="peer" />
                            <Label htmlFor="switch-locked-on">Always remind on the day</Label>
                        </div>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A switch inside its label, among fields"
                    note="Wrapped by its label, the whole line toggles it. The second pairing is a form
                      field that hands the switch its `id`, with the label above."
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
                            <Switch value={remind} onValueChange={setRemind} />
                            Text the customer the day before
                        </Label>
                        <FormField label="Express service">
                            {({ id }) => (
                                <Switch id={id} value={express} onValueChange={setExpress} />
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
                        <code>{`<Label>
    <Switch value={remind} onValueChange={setRemind} />
    Text the customer the day before
</Label>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
