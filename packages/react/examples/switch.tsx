import { Label, Switch } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [express, setExpress] = useState(false);

    return (
        <>
            <Switch id="express" value={express} onValueChange={setExpress} />
            <Label htmlFor="express">Express repair</Label>
        </>
    );
}
