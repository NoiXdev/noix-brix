import type { GraphDocument } from '@noix-dev/brix-core';

/**
 * The workshop's parts map, as the stage 25 page draws it: the bikes on the bench, the parts that
 * fit them and what feeds what. The first map stores no position, so core's force layout places
 * every node, the same on a server as in the page.
 */
export const partsMap: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes' },
        { key: 'gravel', label: 'Gravel bike', group: 'Bikes' },
        { key: 'ebike', label: 'E-bike', group: 'Bikes' },
        { key: 'cargo', label: 'Cargo bike', group: 'Bikes' },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'tyre', label: 'Gravel tyre', group: 'Wheels' },
        { key: 'rim', label: 'Rim, 28 inch', group: 'Wheels' },
        { key: 'pads', label: 'Disc brake pads', group: 'Brakes' },
        { key: 'rotor', label: 'Brake rotor', group: 'Brakes' },
        { key: 'chain', label: 'Chain, 11 speed', group: 'Drive' },
        { key: 'motor', label: 'Hub motor', group: 'Drive' },
        { key: 'battery', label: 'Battery pack', group: 'Drive' },
        { key: 'bell', label: 'Bell' },
    ],
    edges: [
        { key: 'road-tube', from: 'road', to: 'tube', label: 'fits' },
        { key: 'road-rim', from: 'road', to: 'rim' },
        { key: 'road-chain', from: 'road', to: 'chain' },
        { key: 'gravel-tube', from: 'gravel', to: 'tube' },
        { key: 'gravel-tyre', from: 'gravel', to: 'tyre' },
        { key: 'gravel-pads', from: 'gravel', to: 'pads' },
        { key: 'gravel-chain', from: 'gravel', to: 'chain' },
        { key: 'ebike-pads', from: 'ebike', to: 'pads' },
        { key: 'ebike-motor', from: 'ebike', to: 'motor', weight: 3 },
        { key: 'cargo-motor', from: 'cargo', to: 'motor' },
        { key: 'cargo-rotor', from: 'cargo', to: 'rotor' },
        { key: 'pads-rotor', from: 'pads', to: 'rotor', label: 'wears' },
        { key: 'tyre-rim', from: 'tyre', to: 'rim' },
        { key: 'battery-motor', from: 'battery', to: 'motor', directed: true, weight: 5 },
        { key: 'motor-cargo', from: 'motor', to: 'cargo' },
        { key: 'bell-road', from: 'bell', to: 'road' },
    ],
};

/** What feeds what: the order a repair takes, directed, laid out in layers. */
export const repairFlow: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'intake', label: 'Intake', group: 'Desk' },
        { key: 'quote', label: 'Quote', group: 'Desk' },
        { key: 'parts', label: 'Order parts', group: 'Stock' },
        { key: 'bench', label: 'Repair bench', group: 'Bench' },
        { key: 'test', label: 'Test ride', group: 'Bench' },
        { key: 'pickup', label: 'Pick-up', group: 'Desk' },
    ],
    edges: [
        { key: 'a', from: 'intake', to: 'quote', directed: true },
        { key: 'b', from: 'quote', to: 'parts', directed: true },
        { key: 'c', from: 'quote', to: 'bench', directed: true },
        { key: 'd', from: 'parts', to: 'bench', directed: true },
        { key: 'e', from: 'bench', to: 'test', directed: true },
        { key: 'f', from: 'test', to: 'bench', directed: true, label: 'again' },
        { key: 'g', from: 'test', to: 'pickup', directed: true },
    ],
};

/** A map with two links that name no node and a node key used twice: drawn, and reported. */
export const brokenMap: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'saddle', label: 'Saddle', group: 'Seat' },
        { key: 'post', label: 'Seat post', group: 'Seat' },
        { key: 'post', label: 'Seat post again', group: 'Seat' },
    ],
    edges: [
        { key: 'fit', from: 'saddle', to: 'post' },
        { key: 'clamp', from: 'post', to: 'clamp' },
        { key: 'rail', from: 'rails', to: 'saddle' },
    ],
};
