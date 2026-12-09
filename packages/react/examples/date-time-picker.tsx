import { DateTimePicker } from '@noix-dev/brix-react/date-time-picker';
import { useState } from 'react';

export function Example() {
    const [pickup, setPickup] = useState<string | null>('2026-12-10T14:30:00Z');
    return (
        <DateTimePicker
            value={pickup}
            onValueChange={setPickup}
            aria-label="Bike pickup date and time"
        />
    );
}
