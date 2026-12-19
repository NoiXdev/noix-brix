import { FormField } from '@noix-dev/brix-react';
import { RecurrenceField } from '@noix-dev/brix-react/recurrence-field';
import { useState } from 'react';

// The bench clean starts on Monday 18 January 2027 and repeats every week.
export function Example() {
    const [rule, setRule] = useState('FREQ=WEEKLY;BYDAY=MO');
    return (
        <FormField label="Clean the workbench">
            {(field) => (
                <RecurrenceField
                    {...field.attrs}
                    value={rule}
                    onValueChange={setRule}
                    start="2027-01-18"
                />
            )}
        </FormField>
    );
}
