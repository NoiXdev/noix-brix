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
    /**
     * An extra line, such as a care-of name or where to find the door, which the address field
     * edits only with `withAddition`. It may hold line breaks. Optional, so an address built from
     * the five parts is still one.
     */
    addition?: string;
}

/** The five parts every address has. Written out, so the optional `addition` is not one of them. */
export type PostalAddressPart = 'street' | 'houseNumber' | 'postalCode' | 'city' | 'country';

/** A part the address field can edit: the five, and the optional extra line. */
export type AddressFieldPart = PostalAddressPart | 'addition';

/** Whether the postal-address functions take the extra line into account. Off by default. */
export interface AddressOptions {
    addition?: boolean;
}

/** The parts in the order they are read and edited. */
export const POSTAL_ADDRESS_PARTS: readonly PostalAddressPart[] = [
    'street',
    'houseNumber',
    'postalCode',
    'city',
    'country',
];

/**
 * The parts in the order they are read and edited, with the extra line after the street and its
 * number when `addition` is set, and the five of `POSTAL_ADDRESS_PARTS` otherwise.
 */
export function addressParts(options: AddressOptions = {}): readonly AddressFieldPart[] {
    return options.addition
        ? ['street', 'houseNumber', 'addition', 'postalCode', 'city', 'country']
        : POSTAL_ADDRESS_PARTS;
}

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
    part: AddressFieldPart,
): string {
    const raw: unknown = value?.[part];
    return typeof raw === 'string' ? raw.trim() : '';
}

const joined = (...parts: string[]): string => parts.filter((part) => part !== '').join(' ');

/** The extra line's lines: split on line breaks, each trimmed, the empty ones dropped. */
const additionLines = (value: Partial<PostalAddress> | null | undefined): string[] =>
    addressPart(value, 'addition')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line !== '');

/**
 * The lines to render: the street and its number, then the postcode and the city, then the
 * country. A line with nothing in it is left out, and a missing part leaves no gap behind it.
 * With `addition`, the extra line's lines follow the street line; without it, an `addition` the
 * value carries is not read.
 */
export function joinAddress(
    value: Partial<PostalAddress> | null | undefined,
    options: AddressOptions = {},
): string[] {
    const part = (name: PostalAddressPart): string => addressPart(value, name);
    return [
        joined(part('street'), part('houseNumber')),
        ...(options.addition ? additionLines(value) : []),
        joined(part('postalCode'), part('city')),
        part('country'),
    ].filter((line) => line !== '');
}

/**
 * Whether there is no address: no value, or no part with anything in it. With `addition`, an
 * address that holds only an extra line is an address.
 */
export function isEmptyAddress(
    value: Partial<PostalAddress> | null | undefined,
    options: AddressOptions = {},
): boolean {
    return addressParts(options).every((part) => addressPart(value, part) === '');
}
