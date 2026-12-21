import { StatusDot } from '@noix-dev/brix-react';

export function Example() {
    return (
        <>
            <StatusDot label="Server" tone="success" />
            <StatusDot label="Live updates" tone="danger" />
            <StatusDot label="Brake service" tone={{ colour: '#f97316' }} />
        </>
    );
}
