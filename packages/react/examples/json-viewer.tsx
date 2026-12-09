import { JsonViewer } from '@noix-dev/brix-react';

const payload = {
    job: 1042,
    status: 'ready',
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    bike: 'Riverside Touring 520',
    parts: ['Chain, 11-speed', 'Brake pads, front'],
    hours: 1.5,
    paid: false,
    notes: null,
};

export function Example() {
    return (
        <JsonViewer
            value={payload}
            maskedPaths={['customer.phone']}
            initiallyCollapsed={['parts']}
            label="Job payload"
        />
    );
}
