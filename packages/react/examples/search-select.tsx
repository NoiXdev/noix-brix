import { Label, SearchSelect } from '@noix-dev/brix-react';
import { useState } from 'react';

const parts = [
    { value: 'chain', label: 'Chain' },
    { value: 'tube', label: 'Inner tube' },
    { value: 'brake-pad', label: 'Brake pad' },
];

export function Example() {
    const [part, setPart] = useState<string | number | null>(null);

    return (
        <>
            <Label htmlFor="part">Part</Label>
            <SearchSelect id="part" value={part} onValueChange={setPart} options={parts} />
        </>
    );
}
