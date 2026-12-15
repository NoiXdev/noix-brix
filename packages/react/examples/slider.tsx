import { FormField, Slider } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [tubes, setTubes] = useState(6);

    return (
        <FormField label="Spare tubes to keep">
            {(field) => <Slider {...field.attrs} value={tubes} onValueChange={setTubes} max={20} />}
        </FormField>
    );
}
