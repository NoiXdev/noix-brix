import { PinField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [code, setCode] = useState('');
    return <PinField value={code} onValueChange={setCode} label="Bike locker code" />;
}
