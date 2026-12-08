import { Checkbox, Label } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [testRide, setTestRide] = useState<boolean | 'indeterminate'>(false);

    return (
        <>
            <Checkbox id="test-ride" value={testRide} onValueChange={setTestRide} />
            <Label htmlFor="test-ride">Test ride after repair</Label>
        </>
    );
}
