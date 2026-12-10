import { Label, TimeZoneSelect } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [zone, setZone] = useState<string | null>('Europe/Berlin');

    return (
        <>
            <Label htmlFor="workshop-zone">Workshop time zone</Label>
            <TimeZoneSelect id="workshop-zone" value={zone} onValueChange={setZone} />
        </>
    );
}
