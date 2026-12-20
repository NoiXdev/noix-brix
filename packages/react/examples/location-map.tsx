import { FormField, LocationField } from '@noix-dev/brix-react';
import { LocationMap } from '@noix-dev/brix-react/location-map';
import { useState } from 'react';

export function Example() {
    const [pickUp, setPickUp] = useState<{ lat: number; lng: number } | null>(null);
    return (
        <FormField label="Pick-up point">
            {(field) => (
                <LocationField
                    {...field.attrs}
                    value={pickUp}
                    onValueChange={setPickUp}
                    map={({ value, update, disabled, readOnly, layout, label }) => (
                        <LocationMap
                            value={value}
                            onValueChange={update}
                            tileUrl="https://tiles.example/{z}/{x}/{y}.png"
                            attribution="Tiles © Example Maps"
                            center={{ lat: 50.937531, lng: 6.960279 }}
                            disabled={disabled}
                            readOnly={readOnly}
                            layout={layout}
                            label={label}
                        />
                    )}
                />
            )}
        </FormField>
    );
}
