import { FormField, KeyValueRows, type KeyValueRow } from '@noix-dev/brix-react';
import { useState } from 'react';

const SPECS: KeyValueRow[] = [
    { key: 'frame size', value: '56 cm' },
    { key: 'wheel', value: '28 in' },
];

export function Example() {
    const [specs, setSpecs] = useState(SPECS);
    return (
        <FormField label="Bike specs">
            {({ attrs }) => (
                <KeyValueRows
                    value={specs}
                    onValueChange={setSpecs}
                    aria-labelledby={attrs['aria-labelledby']}
                />
            )}
        </FormField>
    );
}
