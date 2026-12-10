import { Input, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [saturdays, setSaturdays] = useState(true);

    return (
        <SettingsCard title="Opening hours">
            <SettingsRow label="Workshop name">
                {(field) => <Input {...field.attrs} defaultValue="Spoke & Chain" />}
            </SettingsRow>
            <SettingsRow label="Open on Saturdays" align="end">
                {(field) => (
                    <Switch
                        id={field.id}
                        value={saturdays}
                        onValueChange={setSaturdays}
                        aria-labelledby={field.labelId}
                    />
                )}
            </SettingsRow>
        </SettingsCard>
    );
}
