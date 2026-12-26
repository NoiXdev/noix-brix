/** One part of the shelf, as the treemap and the sunburst take it: shared by both playgrounds. */
export interface StockPart {
    id: string;
    label: string;
    value?: number;
    children?: StockPart[];
}

/** The value of the stock on the shelf, by part group and part: the treemap's and the sunburst's. */
export const shelfStock: StockPart = {
    id: 'stock',
    label: 'Stock on the shelf',
    children: [
        {
            id: 'drivetrain',
            label: 'Drivetrain',
            children: [
                { id: 'chains', label: 'Chains', value: 620 },
                { id: 'cassettes', label: 'Cassettes', value: 540 },
                { id: 'chainrings', label: 'Chainrings', value: 310 },
            ],
        },
        {
            id: 'wheels',
            label: 'Wheels',
            children: [
                { id: 'rims', label: 'Rims', value: 480 },
                { id: 'tyres', label: 'Tyres', value: 290 },
                { id: 'tubes', label: 'Inner tubes', value: 150 },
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
        {
            id: 'electrics',
            label: 'Electrics',
            children: [
                { id: 'batteries', label: 'E-bike batteries', value: 560 },
                { id: 'lights', label: 'Lights', value: 260 },
            ],
        },
        { id: 'tools', label: 'Tools', value: 260 },
        { id: 'bells', label: 'Bells', value: 40 },
        { id: 'grips', label: 'Grips', value: 70 },
    ],
};

/** A shelf whose every part is at 0: the empty state. */
export const emptyShelf: StockPart = {
    id: 'stock',
    label: 'Stock on the shelf',
    children: [{ id: 'bells', label: 'Bells', value: 0 }],
};
