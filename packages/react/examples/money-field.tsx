import { FormField, MoneyField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [cents, setCents] = useState<number | null>(2990);
    const [refusal, setRefusal] = useState<string | null>(null);
    return (
        <FormField label="Brake pads, per pair" error={refusal ?? undefined}>
            {(field) => (
                <MoneyField
                    {...field.attrs}
                    value={cents}
                    onValueChange={setCents}
                    currency="EUR"
                    onRefusalChange={setRefusal}
                />
            )}
        </FormField>
    );
}
