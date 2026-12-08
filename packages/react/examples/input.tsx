import { Input, Label } from '@noix-dev/brix-react';

export function Example() {
    return (
        <>
            <Label htmlFor="customer">Customer name</Label>
            <Input id="customer" />
        </>
    );
}
