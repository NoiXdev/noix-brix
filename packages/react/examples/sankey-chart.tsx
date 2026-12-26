import {
    SankeyChart,
    type SankeyGroup,
    type SankeyLink,
    type SankeyNode,
} from '@noix-dev/brix-react';

const nodes: SankeyNode[] = [
    { id: 'wholesaler', label: 'Wholesaler', group: 'supply' },
    { id: 'second-hand', label: 'Second-hand', group: 'supply' },
    { id: 'fitted', label: 'Fitted to a bike', group: 'bench' },
    { id: 'spares', label: 'Kept as spares', group: 'bench' },
    { id: 'billed', label: 'Billed', group: 'out' },
    { id: 'returned', label: 'Returned', group: 'out' },
];

const groups: SankeyGroup[] = [
    { id: 'supply', label: 'Bought in' },
    { id: 'bench', label: 'On the bench' },
    { id: 'out', label: 'Gone out' },
];

const links: SankeyLink[] = [
    { from: 'wholesaler', to: 'fitted', value: 100 },
    { from: 'wholesaler', to: 'spares', value: 20 },
    { from: 'second-hand', to: 'fitted', value: 30 },
    { from: 'fitted', to: 'billed', value: 130 },
    { from: 'spares', to: 'returned', value: 20 },
];

export function Example() {
    return (
        <SankeyChart
            nodes={nodes}
            links={links}
            groups={groups}
            label="Where the parts went this month"
        />
    );
}
