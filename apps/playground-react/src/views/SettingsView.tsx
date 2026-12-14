import {
    Badge,
    Button,
    Input,
    SettingsCard,
    SettingsFigure,
    SettingsRow,
    Switch,
} from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function SettingsView() {
    const [name, setName] = useState('Spoke & Chain');
    const [saturdays, setSaturdays] = useState(true);
    const [closing, setClosing] = useState('25:30');
    const [twoStep, setTwoStep] = useState(true);
    const [reminders, setReminders] = useState(true);
    const [staffTwoStep, setStaffTwoStep] = useState(true);
    const [pickupText, setPickupText] = useState(false);
    return (
        <FamilyPage
            family="settings"
            crumb="Controls · Settings"
            title="Settings"
            lead="A settings row puts a setting's label and a hint beside its control, with an
              error under the control; a settings card holds the rows under a heading. Below `sm`
              each row stacks, the label first."
            variants={
                <>
                    <DemoBlock
                        title="Workshop settings"
                        note="An input that fills its column, a switch at the row's end, and a closing time
                      with an error. The hint and the error both describe the control."
                    >
                        <SettingsCard
                            title="Opening hours"
                            description="Shown on receipts and in the booking confirmation."
                            className="max-w-3xl"
                        >
                            <SettingsRow
                                label="Workshop name"
                                hint="Printed at the top of every receipt."
                            >
                                {(field) => (
                                    <Input
                                        {...field.attrs}
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                    />
                                )}
                            </SettingsRow>
                            <SettingsRow
                                label="Open on Saturdays"
                                hint="Bookings can be made for Saturday mornings."
                                align="end"
                            >
                                {(field) => (
                                    <Switch
                                        id={field.id}
                                        value={saturdays}
                                        onValueChange={setSaturdays}
                                        aria-labelledby={field.labelId}
                                        aria-describedby={field.describedBy}
                                    />
                                )}
                            </SettingsRow>
                            <SettingsRow
                                label="Closing time"
                                hint="The last booking slot ends here."
                                error="Enter a time between 00:00 and 23:59."
                            >
                                {(field) => (
                                    <Input
                                        {...field.attrs}
                                        value={closing}
                                        onChange={(event) => setClosing(event.target.value)}
                                    />
                                )}
                            </SettingsRow>
                        </SettingsCard>
                    </DemoBlock>
                    <DemoBlock
                        title="A badge beside the title"
                        note="A short status after the heading, outside its name. Beside (the default) keeps
                      it on the title's line and drops it under a title that wraps; inline lets it
                      follow the title's last word."
                    >
                        <div className="grid max-w-3xl gap-4">
                            <SettingsCard
                                title="Two-step sign-in"
                                badge={<Badge tone="success">On</Badge>}
                            >
                                <SettingsRow
                                    label="Ask for a second step"
                                    hint="Every staff account signs in with a code."
                                    align="end"
                                >
                                    {(field) => (
                                        <Switch
                                            {...field.attrs}
                                            value={twoStep}
                                            onValueChange={setTwoStep}
                                        />
                                    )}
                                </SettingsRow>
                            </SettingsCard>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <SettingsCard
                                    title="Reminders for repair jobs that are waiting on parts"
                                    badge={<Badge tone="warning">2 paused</Badge>}
                                    className="max-w-[320px]"
                                >
                                    <SettingsRow label="Send reminders" align="end">
                                        {(field) => (
                                            <Switch
                                                {...field.attrs}
                                                value={reminders}
                                                onValueChange={setReminders}
                                            />
                                        )}
                                    </SettingsRow>
                                </SettingsCard>
                                <SettingsCard
                                    title="Reminders for repair jobs that are waiting on parts"
                                    badgeLayout="inline"
                                    badge={<Badge tone="warning">2 paused</Badge>}
                                    className="max-w-[320px]"
                                >
                                    <SettingsRow label="Send reminders" align="end">
                                        {(field) => (
                                            <Switch
                                                {...field.attrs}
                                                value={reminders}
                                                onValueChange={setReminders}
                                            />
                                        )}
                                    </SettingsRow>
                                </SettingsCard>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An aside and a figure"
                        note="A badge after a row's label, outside it, so the control's name stays the label
                      alone. A hint that carries a figure draws it in tabular numerals, in the
                      stronger ink."
                    >
                        <SettingsCard
                            title="Staff sign-in"
                            description="Applies to every account at the workshop."
                            className="max-w-3xl"
                        >
                            <SettingsRow
                                label="Two-step sign-in"
                                hint="Every staff account signs in with a second step."
                                align="end"
                                labelAside={<Badge tone="neutral">Required</Badge>}
                            >
                                {(field) => (
                                    <Switch
                                        {...field.attrs}
                                        value={staffTwoStep}
                                        onValueChange={setStaffTwoStep}
                                    />
                                )}
                            </SettingsRow>
                            <SettingsRow
                                label="Recovery codes"
                                align="end"
                                hint={
                                    <>
                                        <SettingsFigure>3</SettingsFigure> of{' '}
                                        <SettingsFigure>10</SettingsFigure> left. Each code works
                                        once.
                                    </>
                                }
                            >
                                {(field) => (
                                    <Button variant="outline" aria-describedby={field.describedBy}>
                                        Make new codes
                                    </Button>
                                )}
                            </SettingsRow>
                            <SettingsRow
                                label="Send a text message to the customer when the bike is ready for pickup at the front desk"
                                hint="Uses the number on the repair job."
                                align="end"
                                labelAside={<Badge tone="info">New</Badge>}
                            >
                                {(field) => (
                                    <Switch
                                        {...field.attrs}
                                        value={pickupText}
                                        onValueChange={setPickupText}
                                    />
                                )}
                            </SettingsRow>
                        </SettingsCard>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Narrow"
                    note="At 375px each row stacks: the label and its hint above the control."
                >
                    <SettingsCard title="Receipts" className="max-w-[375px]">
                        <SettingsRow label="Footer line" hint="Under the total.">
                            {(field) => (
                                <Input
                                    {...field.attrs}
                                    defaultValue="Thank you for riding with us"
                                />
                            )}
                        </SettingsRow>
                    </SettingsCard>
                </DemoBlock>
            }
            form={
                <SettingsCard title="Contact" titleAs="h3">
                    <SettingsRow label="Phone">
                        {(field) => <Input {...field.attrs} defaultValue="+44 20 7946 0181" />}
                    </SettingsRow>
                </SettingsCard>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>
                        {
                            '<SettingsCard title="Opening hours">\n    <SettingsRow label="Workshop name">\n        {(field) => <Input {...field.attrs} />}\n    </SettingsRow>\n</SettingsCard>'
                        }
                    </code>
                </pre>
            }
        />
    );
}
