import { DatePicker } from '@noix-dev/brix-react/date-picker';
import { useState } from 'react';

export function Example() {
    const [dropOff, setDropOff] = useState('2026-12-10');
    return (
        <DatePicker value={dropOff} onValueChange={setDropOff} aria-label="Bike drop-off date" />
    );
}
