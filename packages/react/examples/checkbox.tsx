import { Checkbox, CheckboxField, Label } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [testRide, setTestRide] = useState<boolean | 'indeterminate'>(false);
    const [notify, setNotify] = useState(true);

    return (
        <>
            <Checkbox id="test-ride" value={testRide} onValueChange={setTestRide} />
            <Label htmlFor="test-ride">Test ride after repair</Label>
            <CheckboxField
                value={notify}
                onValueChange={setNotify}
                label="Notify the customer"
                description="Sends an email when the job is done."
            />
        </>
    );
}
