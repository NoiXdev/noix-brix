import { SplitButton } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [chosen, setChosen] = useState('nothing yet');
    return (
        <>
            <SplitButton
                testid="job-action"
                primary={{ value: 'ready', label: 'Mark as ready' }}
                items={[{ value: 'part', label: 'Order a part' }]}
                onSelect={setChosen}
            />
            <p>Chosen: {chosen}</p>
        </>
    );
}
