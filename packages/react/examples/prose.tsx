import { Prose } from '@noix-dev/brix-react';

// Stored HTML, cleaned by the application before it gets here: Prose does not sanitise.
const note = '<h1>Wheel truing stand</h1><p>Keep the gauge arms <b>clean and dry</b>.</p>';

export function Example() {
    return (
        <>
            <Prose headingOffset={1} dangerouslySetInnerHTML={{ __html: note }} />
            <Prose>
                <h2>Customer note</h2>
                <p>Collects on Friday after 16:00.</p>
            </Prose>
        </>
    );
}
