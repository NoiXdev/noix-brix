import { Combobox } from '@noix-dev/brix-react';
import { useState } from 'react';

const customers = [
    { id: 1, label: 'Ines Carvalho' },
    { id: 2, label: 'Tomas Weber' },
];

export function Example() {
    const [customer, setCustomer] = useState<number | null>(null);

    return (
        <Combobox
            value={customer}
            onValueChange={setCustomer}
            options={customers}
            label="Customer"
        />
    );
}
