import {
    Badge,
    Button,
    Dropdown,
    EmptyState,
    Input,
    SettingsBlock,
    SettingsCard,
    SettingsFigure,
    SettingsList,
    SettingsListItem,
    SettingsRow,
    Switch,
    type DropdownItem,
} from '@noix-dev/brix-react';
import { useState, type ReactNode } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

// Line glyphs drawn inline, as the other pages draw theirs: a key, a plus and an ellipsis.
function Glyph({ children }: { children: ReactNode }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}
const keyGlyph = (
    <Glyph>
        <circle cx={7.5} cy={15.5} r={5.5} />
        <path d="m21 2-9.6 9.6" />
        <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </Glyph>
);
const plusGlyph = (
    <Glyph>
        <path d="M5 12h14" />
        <path d="M12 5v14" />
    </Glyph>
);
const moreGlyph = (
    <Glyph>
        <circle cx={12} cy={12} r={1} />
        <circle cx={19} cy={12} r={1} />
        <circle cx={5} cy={12} r={1} />
    </Glyph>
);

const passkeys = [
    { id: 'laptop', name: 'Workshop laptop', meta: 'Added 12 March · last used today' },
    { id: 'phone', name: "Hannah Voss's phone", meta: 'Added 2 April · last used yesterday' },
    {
        id: 'key',
        name: 'Security key kept in the drawer under the second repair stand, next to the spoke tension gauge',
        meta: 'Added 20 May · never used',
    },
];
const tabletActions: DropdownItem[] = [
    { kind: 'action', label: 'Rename', handler: () => {} },
    { kind: 'action', label: 'Remove', handler: () => {} },
];

export function SettingsView() {
    const [name, setName] = useState('Spoke & Chain');
    const [saturdays, setSaturdays] = useState(true);
    const [closing, setClosing] = useState('25:30');
    const [twoStep, setTwoStep] = useState(true);
    const [reminders, setReminders] = useState(true);
    const [staffTwoStep, setStaffTwoStep] = useState(true);
    const [pickupText, setPickupText] = useState(false);
    const [withoutPasskey, setWithoutPasskey] = useState(true);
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
                                namesItself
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
                    <DemoBlock
                        title="A list under a row"
                        note="Items a setting holds, under the row they belong to. Rows (the default) draws
                      each item as a row of the card under a rule, its glyph in a tile; tray draws
                      them on a lighter tray inside the card's padding. Below `sm` the buttons go
                      under the text; a lone menu stays at the end. A long title wraps."
                    >
                        <div className="grid max-w-3xl gap-4">
                            {(['rows', 'tray'] as const).map((variant) => (
                                <SettingsCard
                                    key={variant}
                                    title="Passkeys"
                                    description="Sign in to the workshop with a fingerprint, a face or a device PIN."
                                >
                                    <SettingsRow
                                        id={`passkeys-${variant}`}
                                        label="Your passkeys"
                                        align="end"
                                        namesItself
                                        hint={
                                            <>
                                                <SettingsFigure>4</SettingsFigure> saved for this
                                                account.
                                            </>
                                        }
                                    >
                                        {(field) => (
                                            <Button
                                                variant="outline"
                                                aria-describedby={field.describedBy}
                                            >
                                                {plusGlyph}Add passkey
                                            </Button>
                                        )}
                                    </SettingsRow>
                                    <SettingsList
                                        variant={variant}
                                        aria-labelledby={`passkeys-${variant}-label`}
                                    >
                                        {passkeys.map((key) => (
                                            <SettingsListItem
                                                key={key.id}
                                                title={key.name}
                                                meta={key.meta}
                                                icon={keyGlyph}
                                                actions={
                                                    <>
                                                        {key.id === 'phone' ? (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                aria-label={`Rename ${key.name}`}
                                                            >
                                                                Rename
                                                            </Button>
                                                        ) : null}
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            aria-label={`Remove ${key.name}`}
                                                        >
                                                            Remove
                                                        </Button>
                                                    </>
                                                }
                                            />
                                        ))}
                                        <SettingsListItem
                                            title="Front desk tablet"
                                            icon={keyGlyph}
                                            menu={
                                                <Dropdown
                                                    label="More for Front desk tablet"
                                                    items={tabletActions}
                                                    className="size-7 px-0"
                                                    trigger={moreGlyph}
                                                />
                                            }
                                        />
                                    </SettingsList>
                                    <SettingsRow
                                        label="Allow sign-in without a passkey"
                                        align="end"
                                        hint="A password and a code still work."
                                    >
                                        {(field) => (
                                            <Switch
                                                {...field.attrs}
                                                value={withoutPasskey}
                                                onValueChange={setWithoutPasskey}
                                            />
                                        )}
                                    </SettingsRow>
                                </SettingsCard>
                            ))}
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A block of free content"
                        note="A note or an empty state under a rule, with a row's padding. The block sets no
                      type; the note here is the caller's, at the description's size."
                    >
                        <div className="grid max-w-3xl gap-4">
                            <SettingsCard title="Recovery codes">
                                <SettingsRow
                                    label="Codes"
                                    align="end"
                                    namesItself
                                    hint={
                                        <>
                                            <SettingsFigure>3</SettingsFigure> of{' '}
                                            <SettingsFigure>10</SettingsFigure> left.
                                        </>
                                    }
                                >
                                    {(field) => (
                                        <Button
                                            variant="outline"
                                            aria-describedby={field.describedBy}
                                        >
                                            Make new codes
                                        </Button>
                                    )}
                                </SettingsRow>
                                <SettingsBlock>
                                    <p className="text-muted-foreground max-w-[72ch] text-[12.5px]">
                                        Making new codes ends the old ones. Keep the new ones
                                        somewhere other than the phone that holds your sign-in app,
                                        so a lost phone does not take both.
                                    </p>
                                </SettingsBlock>
                            </SettingsCard>
                            <SettingsCard title="Passkeys on the front desk">
                                <SettingsRow label="Front desk passkeys" align="end" namesItself>
                                    {() => (
                                        <Button variant="outline">{plusGlyph}Add passkey</Button>
                                    )}
                                </SettingsRow>
                                <SettingsBlock>
                                    <EmptyState
                                        hideTitle
                                        description="No passkeys yet. Add one to sign in without a password."
                                        icon={keyGlyph}
                                    />
                                </SettingsBlock>
                            </SettingsCard>
                        </div>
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
