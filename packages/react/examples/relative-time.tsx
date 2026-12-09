import { RelativeTime } from '@noix-dev/brix-react';

// Repair job 1042 was ready five minutes ago.
const readySince = Date.now() - 5 * 60_000;

export function Example() {
    return (
        <p>
            Repair job 1042, ready since <RelativeTime datetime={readySince} />
        </p>
    );
}
