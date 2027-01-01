// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const ipField = {
    ipFieldUnreadable: 'Type for example {examples}.',
    ipFieldKind: 'This is not allowed here. Type for example {examples}.',
    ipFieldLeadingZero: 'Write the numbers without a leading zero.',
    ipFieldPart: '{part} is too large. Each part goes up to 255.',
    ipFieldZone: 'Leave out the part after %. It is only valid on one device.',
    ipFieldMask: '{mask} is not a subnet mask.',
    ipFieldPrefix: 'The prefix goes from 0 to {max}.',
    ipFieldNeedsPrefix: 'Add the size of the network, such as {example}.',
    ipFieldHostPart: '{address} is an address inside the network. Type {network}.',
    ipFieldVersion: 'Only IPv{version} is allowed here.',
    ipFieldMixed: 'Both ends need the same version.',
    ipFieldReversed: 'The end comes before the start.',
    ipFieldWithin: 'Not inside {networks}.',
    ipFieldExcluded: '{entry} is not available.',
    ipFieldTooLarge: 'The network is too large. At least /{prefix}.',
    ipFieldTooSmall: 'The network is too small. At most /{prefix}.',
    ipFieldMasked: 'Masked to {network} (typed {typed}).',
    ipFieldUsable: 'Usable: {count}',
    ipFieldCount: 'Addresses: {count}',
    ipFieldSame: 'The same as {network}',
    ipFieldSize: 'Size of the network',
    ipFieldDetailAddress: 'Address',
    ipFieldDetailNetwork: 'Network',
    ipFieldDetailMask: 'Mask',
    ipFieldDetailBroadcast: 'Broadcast',
    ipFieldDetailFirst: 'First',
    ipFieldDetailLast: 'Last',
    ipFieldDetailUsable: 'Usable',
    ipFieldDetailCount: 'Addresses',
    ipFieldDetailSame: 'Same as',
    ipFieldDetailScope: 'Kind',
    ipFieldScopePublic: 'Public',
    ipFieldScopePrivate: 'Private',
    ipFieldScopeLoopback: 'This device',
    ipFieldScopeLinkLocal: 'Link-local',
    ipFieldScopeMulticast: 'Multicast',
    ipFieldScopeDocumentation: 'Documentation',
    ipFieldScopeReserved: 'Reserved',
} satisfies Partial<UiLabels>;

/** The labels the IP field family reads, with their English defaults. */
export const IP_FIELD_LABELS = Object.freeze(ipField);

/** The IP field family's labels. */
export type IpFieldLabels = typeof IP_FIELD_LABELS;
