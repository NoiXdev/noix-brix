import { Badge, Disclosure } from '@noix-dev/brix-react';

export function Example() {
    return (
        <Disclosure summary="Parts used" end={<Badge>3</Badge>}>
            Chain, 11-speed · Brake pads, front · Inner tube 700c
        </Disclosure>
    );
}
