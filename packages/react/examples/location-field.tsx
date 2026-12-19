import { FormField, LocationField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [pickUp, setPickUp] = useState<{ lat: number; lng: number } | null>({
        lat: 50.937531,
        lng: 6.960279,
    });
    const [refusal, setRefusal] = useState<string | null>(null);
    return (
        <FormField label="Pick-up point" error={refusal ?? undefined}>
            {(field) => (
                <LocationField
                    {...field.attrs}
                    value={pickUp}
                    onValueChange={setPickUp}
                    locate
                    onRefusalChange={setRefusal}
                />
            )}
        </FormField>
    );
}
