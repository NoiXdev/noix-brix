import { NetworkGraph, type GraphDocument } from '@noix-dev/brix-react';
import { useState } from 'react';

const parts: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes' },
        { key: 'gravel', label: 'Gravel bike', group: 'Bikes' },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'pads', label: 'Disc brake pads', group: 'Brakes' },
    ],
    edges: [
        { key: 'a', from: 'road', to: 'tube' },
        { key: 'b', from: 'gravel', to: 'tube' },
        { key: 'c', from: 'gravel', to: 'pads' },
    ],
};

export function Example() {
    const [selected, setSelected] = useState<string[]>([]);
    const [pressed, setPressed] = useState('nothing');
    return (
        <>
            <NetworkGraph
                label="Parts map"
                value={parts}
                selected={selected}
                onSelectedChange={setSelected}
                onNodePress={(node) => setPressed(node.label)}
            />
            <p>Pressed: {pressed}</p>
        </>
    );
}
