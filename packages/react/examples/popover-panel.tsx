import { Button, PopoverPanel } from '@noix-dev/brix-react';

export function Example() {
    return (
        <PopoverPanel
            trigger={<Button>Wheel sizes</Button>}
            panel={<p>26, 28 and 29 inch wheels are in stock.</p>}
        />
    );
}
