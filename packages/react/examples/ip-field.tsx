import { FormField, IpField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [network, setNetwork] = useState('192.0.2.0/24');
    return (
        <FormField label="Bench network">
            {(field) => (
                <IpField
                    {...field.attrs}
                    value={network}
                    onValueChange={setNetwork}
                    kinds={['network']}
                />
            )}
        </FormField>
    );
}
