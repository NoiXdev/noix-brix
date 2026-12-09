import { useState } from 'react';
import { Chip, ChipGroup } from '@noix-dev/brix-react';

export function Example() {
    const [bikes, setBikes] = useState(['road bike']);

    return (
        <>
            <Chip label="In workshop" tone="info" count={12} />
            {bikes.map((bike) => (
                <Chip
                    key={bike}
                    label={bike}
                    kind="removable"
                    onRemove={() => setBikes(bikes.filter((b) => b !== bike))}
                />
            ))}
            <ChipGroup label="Job type">
                <Chip label="Repairs" kind="toggle" count={41} defaultPressed={false} />
            </ChipGroup>
        </>
    );
}
