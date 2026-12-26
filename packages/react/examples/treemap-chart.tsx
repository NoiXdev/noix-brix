import { SunburstChart, TreemapChart, type ShareNode } from '@noix-dev/brix-react';

const stock: ShareNode = {
    id: 'stock',
    label: 'Stock on the shelf',
    children: [
        {
            id: 'drivetrain',
            label: 'Drivetrain',
            children: [
                { id: 'chains', label: 'Chains', value: 620 },
                { id: 'cassettes', label: 'Cassettes', value: 540 },
            ],
        },
        {
            id: 'brakes',
            label: 'Brakes',
            children: [
                { id: 'pads', label: 'Pads', value: 420 },
                { id: 'rotors', label: 'Rotors', value: 380 },
            ],
        },
        { id: 'wheels', label: 'Wheels', value: 920 },
        { id: 'tools', label: 'Tools', value: 260 },
    ],
};

export function Example() {
    return (
        <>
            <TreemapChart root={stock} label="Stock value by part" />
            <SunburstChart root={stock} label="Stock value by part" />
        </>
    );
}
