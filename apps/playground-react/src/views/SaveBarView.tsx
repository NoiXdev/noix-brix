import { Button, Input, SaveBar, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-react';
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
