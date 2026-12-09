import { Button, Spinner } from '@noix-dev/brix-react';

export function Example() {
    return (
        <form>
            <Button type="submit">Save job</Button>
            <Button type="button" variant="outline">
                Cancel
            </Button>
            <Spinner>Saving…</Spinner>
        </form>
    );
}
