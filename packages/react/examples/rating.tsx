import { Rating } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [satisfaction, setSatisfaction] = useState<number | null>(4);

    return (
        <Rating
            value={satisfaction}
            onValueChange={setSatisfaction}
            label="Customer satisfaction"
        />
    );
}
