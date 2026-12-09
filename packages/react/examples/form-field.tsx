import { FormField, Input } from '@noix-dev/brix-react';

export function Example() {
    return (
        <FormField label="Frame size" required hint="As printed on the frame">
            {(field) => <Input {...field.attrs} />}
        </FormField>
    );
}
