/*
 * A postal address as the address field holds it: five parts, each a string, an unfilled part
 * the empty string. The functions here know no component and no country's conventions beyond
 * the one every address field needs, which is that a house number follows its street and a
 * postcode comes before its city. A design system cannot know a consumer's request body, so
 * the shape is the field's own and any mapping to a host's write shape is the caller's.
 */

export interface PostalAddress {
    street: string;
    houseNumber: string;
    postalCode: string;
    city: string;
    country: string;
}

export type PostalAddressPart = keyof PostalAddress;

/** The parts in the order they are read and edited. */
export const POSTAL_ADDRESS_PARTS: readonly PostalAddressPart[] = [
    'street',
    'houseNumber',
    'postalCode',
    'city',
    'country',
];

/** An address with nothing in it, a fresh object each time. */
export function blankAddress(): PostalAddress {
    return { street: '', houseNumber: '', postalCode: '', city: '', country: '' };
}

/**
 * One part as text: trimmed, and the empty string for a part that is missing or not a string.
 * A stored address is whatever a consumer kept, so a part can be absent or `null`, and an
 * address with some of its parts missing is read as far as it goes, never refused.
 */
export function addressPart(
    value: Partial<PostalAddress> | null | undefined,
    part: PostalAddressPart,
): string {
    const raw: unknown = value?.[part];
    return typeof raw === 'string' ? raw.trim() : '';
}

const joined = (...parts: string[]): string => parts.filter((part) => part !== '').join(' ');

/**
 * The lines to render: the street and its number, then the postcode and the city, then the
 * country. A line with nothing in it is left out, and a missing part leaves no gap behind it.
 */
export function joinAddress(value: Partial<PostalAddress> | null | undefined): string[] {
    const part = (name: PostalAddressPart): string => addressPart(value, name);
    return [
        joined(part('street'), part('houseNumber')),
        joined(part('postalCode'), part('city')),
        part('country'),
    ].filter((line) => line !== '');
}

/** Whether there is no address: no value, or no part with anything in it. */
export function isEmptyAddress(value: Partial<PostalAddress> | null | undefined): boolean {
    return POSTAL_ADDRESS_PARTS.every((part) => addressPart(value, part) === '');
}
