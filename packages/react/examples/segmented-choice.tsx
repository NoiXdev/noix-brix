import { SegmentedChoice } from '@noix-dev/brix-react';
import { useState } from 'react';

const sizes = [
    { value: '26', label: '26 inch' },
    { value: '28', label: '28 inch' },
    { value: '29', label: '29 inch' },
];

export function Example() {
    const [size, setSize] = useState('28');

    return (
        <SegmentedChoice
            value={size}
            onValueChange={setSize}
            options={sizes}
            groupLabel="Wheel size"
        />
    );
}
