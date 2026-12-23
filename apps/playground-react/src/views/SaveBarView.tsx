import {
    Button,
    FormField,
    Input,
    SaveBar,
    SettingsCard,
    SettingsRow,
    Switch,
} from '@noix-dev/brix-react';
import { useState, type FormEvent } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

type State = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';
const drives: State[] = ['clean', 'dirty', 'saving', 'saved', 'error'];

export function SaveBarView() {
    const [name, setName] = useState('Spoke & Chain');
    const [saturdays, setSaturdays] = useState(true);
    const [state, setState] = useState<State>('dirty');
    const [pressed, setPressed] = useState('');

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        setPressed(submitter?.value ?? '');
        setState('saving');
    };

    return (
        <FamilyPage
            family="save-bar"
            crumb="Controls · Save bar"
            title="Save bar"
            lead="The bar at a form's foot that says its changes are not saved: docked at the card's
              last row, sticky to the bottom edge while the card runs past it. It says saving,
              saved (for two seconds) and why saving failed, and keeps the changes."
            variants={
                <>
                    <DemoBlock
                        title="A settings card, dirty"
                        note="The bar in the card's footer, inside the form. Each submit carries its intent:
                      the form reads `event.submitter.value`. Drive the states with the buttons
                      above the card."
                    >
                        <div className="mb-3 flex flex-wrap gap-2">
                            {drives.map((drive) => (
                                <Button
                                    key={drive}
                                    type="button"
                                    size="sm"
                                    variant={state === drive ? 'default' : 'outline'}
                                    onClick={() => setState(drive)}
                                >
                                    {drive}
                                </Button>
                            ))}
                        </div>
                        <form className="max-w-3xl" onSubmit={submit}>
                            <SettingsCard
                                title="Opening hours"
                                description="Shown on receipts and in the booking confirmation."
                                footer={
                                    <SaveBar
                                        state={state}
                                        error="the workshop is offline"
                                        saveAndClose
                                        onDiscard={() => setState('clean')}
                                    />
                                }
                            >
                                <SettingsRow
                                    label="Workshop name"
                                    hint="Printed at the top of every receipt."
                                >
                                    {(field) => (
                                        <Input
                                            {...field.attrs}
                                            value={name}
                                            onChange={(event) => {
                                                setName(event.target.value);
                                                setState('dirty');
                                            }}
                                        />
                                    )}
                                </SettingsRow>
                                <SettingsRow label="Open on Saturdays" align="end">
                                    {(field) => (
                                        <Switch
                                            id={field.id}
                                            value={saturdays}
                                            onValueChange={(on) => {
                                                setSaturdays(on);
                                                setState('dirty');
                                            }}
                                            aria-labelledby={field.labelId}
                                        />
                                    )}
                                </SettingsRow>
                            </SettingsCard>
                        </form>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Last submit: {pressed || 'none yet'}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A create form, clean"
                        note="`persistent`: the bar is drawn while clean and says nothing; Save is
                          enabled, and the form's own validation answers an empty submit. No
                          Discard."
                    >
                        <form className="max-w-3xl" onSubmit={(event) => event.preventDefault()}>
                            <SettingsCard
                                title="New customer"
                                description="Who brings the bike in."
                                footer={<SaveBar state="clean" persistent saveAndClose />}
                            >
                                <SettingsRow label="Name">
                                    {(field) => <Input {...field.attrs} placeholder="Full name" />}
                                </SettingsRow>
                            </SettingsCard>
                        </form>
                    </DemoBlock>
                    <DemoBlock
                        title="An edit form, dirty, with Discard"
                        note="`persistent discardable`: Discard is drawn while dirty, saving or failed."
                    >
                        <form className="max-w-3xl" onSubmit={(event) => event.preventDefault()}>
                            <SettingsCard
                                title="Mara Linden"
                                description="Customer since 2019."
                                footer={
                                    <SaveBar state="dirty" persistent discardable saveAndClose />
                                }
                            >
                                <SettingsRow label="Phone">
                                    {(field) => (
                                        <Input {...field.attrs} defaultValue="+44 20 7946 0132" />
                                    )}
                                </SettingsRow>
                            </SettingsCard>
                        </form>
                    </DemoBlock>
                    <DemoBlock
                        title="A Delete in secondary"
                        note='`secondary` is drawn first in the row. It holds `type="button"`
                          controls only: a submit there would be the form&apos;s default button.'
                    >
                        <form className="max-w-3xl" onSubmit={(event) => event.preventDefault()}>
                            <SettingsCard
                                title="Mara Linden"
                                description="Customer since 2019."
                                footer={
                                    <SaveBar
                                        state="clean"
                                        persistent
                                        discardable
                                        saveAndClose
                                        secondary={
                                            <Button type="button" variant="destructive" size="sm">
                                                Delete customer
                                            </Button>
                                        }
                                    />
                                }
                            >
                                <SettingsRow label="Phone">
                                    {(field) => (
                                        <Input {...field.attrs} defaultValue="+44 20 7946 0132" />
                                    )}
                                </SettingsRow>
                            </SettingsCard>
                        </form>
                    </DemoBlock>
                    <DemoBlock
                        title="A dialog's footer"
                        note="`persistent single`: one submit of the value `save-close`, so Enter in a
                          field saves and closes. Cancel sits in `secondary`; the bar drops its top
                          shadow."
                    >
                        <form
                            className="bg-popover text-popover-foreground max-w-[460px] rounded-2xl shadow-lg ring-1 ring-foreground/10"
                            aria-label="New part"
                            onSubmit={(event) => event.preventDefault()}
                        >
                            <div className="px-5 pt-5">
                                <h3 className="text-lg font-semibold">New part</h3>
                                <p className="text-muted-foreground mt-1 text-[13.5px]">
                                    It goes on the shelf list at once.
                                </p>
                            </div>
                            <div className="grid grid-cols-2 gap-3 px-5 pt-3.5 pb-[18px]">
                                <FormField label="Part">
                                    {({ id }) => (
                                        <Input id={id} defaultValue="Rim strip, 29 inch" />
                                    )}
                                </FormField>
                                <FormField label="On the shelf">
                                    {({ id }) => <Input id={id} defaultValue="12" />}
                                </FormField>
                            </div>
                            <SaveBar
                                state="dirty"
                                persistent
                                single
                                className="rounded-b-2xl"
                                secondary={
                                    <Button type="button" variant="outline" size="sm">
                                        Cancel
                                    </Button>
                                }
                            />
                        </form>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock title="Saving" note="Every button at the disabled recipe.">
                        <SettingsCard title="Receipts" footer={<SaveBar state="saving" />} />
                    </DemoBlock>
                    <DemoBlock title="Saved" note="The bar stays for 2 s, then leaves.">
                        <SettingsCard
                            title="Receipts"
                            footer={<SaveBar state="saved" savedFor={600000} />}
                        />
                    </DemoBlock>
                    <DemoBlock title="Could not save" note="The changes stay; Try again is a Save.">
                        <SettingsCard
                            title="Receipts"
                            footer={<SaveBar state="error" error="the workshop is offline" />}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <form onSubmit={(event) => event.preventDefault()}>
                    <SettingsCard title="Contact" titleAs="h3" footer={<SaveBar state="dirty" />}>
                        <SettingsRow label="Phone">
                            {(field) => <Input {...field.attrs} defaultValue="+44 20 7946 0181" />}
                        </SettingsRow>
                    </SettingsCard>
                </form>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>{'footer={<SaveBar state={state} onDiscard={reset} />}'}</code>
                </pre>
            }
        />
    );
}
