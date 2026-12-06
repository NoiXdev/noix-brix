import { describe, expect, test } from 'vitest';
import { addressOf, devPort, isPorted, samePage, stripBase, withBase } from './peer';

const here = { protocol: 'http:', hostname: '10.0.0.7' };

describe('devPort', () => {
    test('puts the Vue playground on 5179 and the React reference on 5180', () => {
        expect(devPort).toEqual({ vue: 5179, react: 5180 });
    });
});

describe('addressOf', () => {
    test("falls back to the same host on the other playground's port", () => {
        expect(addressOf('react', undefined, here)).toBe('http://10.0.0.7:5180');
        expect(addressOf('vue', '', here)).toBe('http://10.0.0.7:5179');
    });

    test('takes a configured address without its trailing slash', () => {
        expect(addressOf('react', '/react/', here)).toBe('/react');
        expect(addressOf('react', '/react', here)).toBe('/react');
    });
});

describe('stripBase', () => {
    test('takes the base off a path inside the application', () => {
        expect(stripBase('/react/table', '/react/')).toBe('/table');
        expect(stripBase('/table', '/')).toBe('/table');
    });

    test('gives the start page for the base itself, with or without its slash', () => {
        expect(stripBase('/react', '/react/')).toBe('/');
        expect(stripBase('/react/', '/react/')).toBe('/');
    });

    test('returns a pathname outside the base unchanged', () => {
        expect(stripBase('/other/table', '/react/')).toBe('/other/table');
    });
});

describe('withBase', () => {
    test('puts the base back on an inside path', () => {
        expect(withBase('/table', '/react/')).toBe('/react/table');
        expect(withBase('/', '/react/')).toBe('/react/');
        expect(withBase('/table', '/')).toBe('/table');
    });
});

describe('samePage', () => {
    test('joins address, path and hash, dropping a trailing slash on the path', () => {
        expect(samePage('/react', '/table/', '#notes')).toBe('/react/table#notes');
    });

    test('keeps the slash of the start page', () => {
        expect(samePage('http://h:5180', '/', '')).toBe('http://h:5180/');
    });
});

describe('isPorted', () => {
    test('is true for the start page and for a listed path, trailing slash ignored', () => {
        expect(isPorted('/', [])).toBe(true);
        expect(isPorted('/table/', [{ path: '/table' }])).toBe(true);
    });

    test('is false for a path the list does not hold', () => {
        expect(isPorted('/chart', [{ path: '/table' }])).toBe(false);
    });
});
