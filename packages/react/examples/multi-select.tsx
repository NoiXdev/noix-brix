import { FormField, MultiSelect } from '@noix-dev/brix-react';
import { useState } from 'react';

const mechanics = [
    { value: 'mara', label: 'Mara Linden' },
    { value: 'tomas', label: 'Tomás Oyelaran' },
    { value: 'pavel', label: 'Pavel Idris' },
];

export function Example() {
    const [chosen, setChosen] = useState<string[]>(['mara', 'pavel']);

    return (
        <FormField label="Mechanics on the job">
            {({ attrs }) => (
                <MultiSelect
                    {...attrs}
                    value={chosen}
                    onValueChange={setChosen}
                    options={mechanics}
                />
            )}
        </FormField>
    );
}
