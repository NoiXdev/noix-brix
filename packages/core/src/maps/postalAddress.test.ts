import { describe, expect, it } from 'vitest';
import {
    blankAddress,
    isEmptyAddress,
    joinAddress,
    type PostalAddress,
    addressParts,
    addressPart,
} from './postalAddress';

const full: PostalAddress = {
    street: 'Hafenstraße',
    houseNumber: '12',
    postalCode: '20457',
    city: 'Hamburg',
    country: 'Germany',
};

describe('joinAddress', () => {
    it('gives the street and its number one line, the postcode and the city the next, then the country', () => {
        expect(joinAddress(full)).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
    });

    it('drops the gap of a missing house number instead of leaving a double space', () => {
        expect(joinAddress({ ...full, houseNumber: '' })).toEqual([
            'Hafenstraße',
            '20457 Hamburg',
            'Germany',
        ]);
    });

    it('drops the gap of a missing postcode, and of a missing city, the same way', () => {
        expect(joinAddress({ ...full, postalCode: '' })[1]).toBe('Hamburg');
        expect(joinAddress({ ...full, city: '' })[1]).toBe('20457');
    });

    it('puts the postcode before the city, and the street before its number', () => {
        const [street, town] = joinAddress(full);
        expect(street!.indexOf('Hafenstraße')).toBeLessThan(street!.indexOf('12'));
        expect(town!.indexOf('20457')).toBeLessThan(town!.indexOf('Hamburg'));
    });

    it('leaves out a line that has nothing in it, and keeps the others in order', () => {
        expect(joinAddress({ ...full, street: '', houseNumber: '' })).toEqual([
            '20457 Hamburg',
            'Germany',
        ]);
        expect(joinAddress({ ...blankAddress(), country: 'Germany' })).toEqual(['Germany']);
    });

    it('reads whitespace-only parts as empty and trims the others', () => {
        expect(
            joinAddress({ ...full, street: '  Hafenstraße ', houseNumber: '   ', city: '\t' }),
        ).toEqual(['Hafenstraße', '20457', 'Germany']);
    });

    it('gives no lines for no address', () => {
        expect(joinAddress(null)).toEqual([]);
        expect(joinAddress(undefined)).toEqual([]);
        expect(joinAddress(blankAddress())).toEqual([]);
    });

    it('reads a stored value with parts missing or not strings, as far as it goes', () => {
        const stored = { street: 'Hafenstraße', city: null, houseNumber: 12 } as unknown;
        expect(joinAddress(stored as Partial<PostalAddress>)).toEqual(['Hafenstraße']);
    });
});

describe('isEmptyAddress', () => {
    it('is true for no value and for a value with nothing in it', () => {
        expect(isEmptyAddress(null)).toBe(true);
        expect(isEmptyAddress(undefined)).toBe(true);
        expect(isEmptyAddress(blankAddress())).toBe(true);
        expect(isEmptyAddress({})).toBe(true);
    });

    it('is true when every part is only whitespace', () => {
        expect(
            isEmptyAddress({
                street: ' ',
                houseNumber: '\t',
                postalCode: '  ',
                city: '\n',
                country: ' ',
            }),
        ).toBe(true);
    });

    it('is false when any single part has something in it, the country included', () => {
        for (const part of Object.keys(full) as (keyof PostalAddress)[]) {
            expect(isEmptyAddress({ ...blankAddress(), [part]: 'x' }), part).toBe(false);
        }
    });
});

describe('blankAddress', () => {
    it('is five empty strings, a fresh object each time', () => {
        expect(blankAddress()).toEqual({
            street: '',
            houseNumber: '',
            postalCode: '',
            city: '',
            country: '',
        });
        expect(blankAddress()).not.toBe(blankAddress());
    });
});

describe('the extra line', () => {
    const withLine = {
        street: 'Mill Lane',
        houseNumber: '4',
        addition: '  c/o Riverside Cycles \n\n Rear entrance, courtyard ',
        postalCode: '10115',
        city: 'Berlin',
        country: '',
    };

    it('keeps the five parts without the option', () => {
        expect(joinAddress(withLine)).toEqual(['Mill Lane 4', '10115 Berlin']);
        expect(joinAddress(withLine, { addition: false })).toEqual(['Mill Lane 4', '10115 Berlin']);
        expect(isEmptyAddress({ addition: 'c/o Riverside Cycles' })).toBe(true);
    });

    it("joins the addition's lines after the street line", () => {
        expect(joinAddress(withLine, { addition: true })).toEqual([
            'Mill Lane 4',
            'c/o Riverside Cycles',
            'Rear entrance, courtyard',
            '10115 Berlin',
        ]);
    });

    it('counts an address of only an addition as an address', () => {
        expect(isEmptyAddress({ addition: 'c/o Riverside Cycles' }, { addition: true })).toBe(
            false,
        );
        expect(isEmptyAddress({ addition: '  \n ' }, { addition: true })).toBe(true);
    });

    it('lists six parts with the option', () => {
        expect(addressParts()).toEqual(['street', 'houseNumber', 'postalCode', 'city', 'country']);
        expect(addressParts({ addition: true })).toEqual([
            'street',
            'houseNumber',
            'addition',
            'postalCode',
            'city',
            'country',
        ]);
        expect(addressPart(withLine, 'addition')).toBe(
            'c/o Riverside Cycles \n\n Rear entrance, courtyard',
        );
    });
});
