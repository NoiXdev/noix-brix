import { Input, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function SettingsView() {
    const [name, setName] = useState('Spoke & Chain');
    const [saturdays, setSaturdays] = useState(true);
    const [closing, setClosing] = useState('25:30');
    return (
        <FamilyPage
            family="settings"
            crumb="Controls · Settings"
            title="Settings"
            lead="A settings row puts a setting's label and a line of help beside its control, with an
              error under the control; a settings card holds the rows under a heading. Below `sm`
              each row stacks, the label first."
            variants={
                <DemoBlock
                    title="Workshop settings"
                    note="An input that fills its column, a switch at the row's end, and a closing time
                      with an error. The help and the error both describe the control."
                >
                    <SettingsCard
                        title="Opening hours"
                        description="Shown on receipts and in the booking confirmation."
                        className="max-w-3xl"
                    >
                        <SettingsRow
                            label="Workshop name"
                            help="Printed at the top of every receipt."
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
                            help="Bookings can be made for Saturday mornings."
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
                            help="The last booking slot ends here."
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
            }
            states={
                <DemoBlock
                    title="Narrow"
                    note="At 375px each row stacks: the label and its help above the control."
                >
                    <SettingsCard title="Receipts" className="max-w-[375px]">
                        <SettingsRow label="Footer line" help="Under the total.">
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
