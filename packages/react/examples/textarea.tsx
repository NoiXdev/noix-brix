import { Label, Textarea } from '@noix-dev/brix-react';

export function Example() {
    return (
        <>
            <Label htmlFor="notes">Repair notes</Label>
            <Textarea id="notes" />
        </>
    );
}
