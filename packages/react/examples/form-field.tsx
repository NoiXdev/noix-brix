import { FormField, Input } from '@noix-dev/brix-react';

export function Example() {
    return (
        <FormField label="Customer name">
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} />}
        </FormField>
    );
}
