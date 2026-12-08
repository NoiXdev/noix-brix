import { AddressField } from '@noix-dev/brix-react';
import type { PostalAddress } from '@noix-dev/brix-core';
import { useState } from 'react';

export function Example() {
    const [shop, setShop] = useState<PostalAddress | null>({
        street: 'Chain Lane',
        houseNumber: '12',
        postalCode: '20095',
        city: 'Hamburg',
        country: 'Germany',
    });
    return <AddressField value={shop} onValueChange={setShop} label="Workshop address" />;
}
