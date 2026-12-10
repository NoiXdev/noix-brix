import { CronField, FormField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [schedule, setSchedule] = useState('30 7 * * 1-5');
    return (
        <FormField label="Send pick-up reminders">
            {(field) => <CronField {...field.attrs} value={schedule} onValueChange={setSchedule} />}
        </FormField>
    );
}
