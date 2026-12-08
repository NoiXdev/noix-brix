import { toast } from '@noix-dev/brix-core';
import { Button, ToastHost } from '@noix-dev/brix-react';

export function Example() {
    return (
        <>
            <Button onClick={() => toast.success('Job W-1043 is ready')}>Mark as ready</Button>
            <ToastHost />
        </>
    );
}
