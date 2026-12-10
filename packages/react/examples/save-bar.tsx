import { Input, SaveBar, SettingsCard, SettingsRow } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [name, setName] = useState('Spoke & Chain');
    const [state, setState] = useState<'clean' | 'dirty' | 'saving'>('clean');

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                setState('saving');
            }}
        >
            <SettingsCard
                title="Workshop"
                footer={<SaveBar state={state} onDiscard={() => setState('clean')} />}
            >
                <SettingsRow label="Workshop name">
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
            </SettingsCard>
        </form>
    );
}
