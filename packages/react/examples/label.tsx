import { Input, Label } from '@noix-dev/brix-react';

export function Example() {
    return (
        <>
            <Label htmlFor="frame">Frame number</Label>
            <Input id="frame" />
        </>
    );
}
