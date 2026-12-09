import { DurationField, FormField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [minutes, setMinutes] = useState<number | null>(90);
    const [refusal, setRefusal] = useState<string | null>(null);
    return (
        <FormField label="Labour time" error={refusal ?? undefined}>
            {(field) => (
                <DurationField
                    {...field.attrs}
                    value={minutes}
                    onValueChange={setMinutes}
                    max={720}
                    onRefusalChange={setRefusal}
                />
            )}
        </FormField>
    );
}
