import { TimePicker } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [pickup, setPickup] = useState('16:30');
    return <TimePicker value={pickup} onValueChange={setPickup} label="Bike ready for pickup" />;
}
