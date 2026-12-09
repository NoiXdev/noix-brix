import { DateRangePicker } from '@noix-dev/brix-react/date-range-picker';
import { useState } from 'react';

export function Example() {
    const [from, setFrom] = useState('2026-12-10');
    const [to, setTo] = useState('2026-12-14');
    return (
        <DateRangePicker
            from={from}
            to={to}
            onFromChange={setFrom}
            onToChange={setTo}
            aria-label="Workshop booking period"
        />
    );
}
