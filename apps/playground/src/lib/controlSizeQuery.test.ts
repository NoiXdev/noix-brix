import { afterEach, describe, expect, it } from 'vitest';
import { applyControlSizeQuery, controlSizeFromQuery } from './controlSizeQuery';

const KEY = 'brix.controlSize';
const root = () => document.documentElement;

describe('the touch query', () => {
    afterEach(() => {
        root().removeAttribute('data-brix-control-size');
        localStorage.clear();
    });

    it('asks for nothing without the query', () => {
        expect(controlSizeFromQuery('')).toBeNull();
        expect(controlSizeFromQuery('?dev=off')).toBeNull();
    });

    it('takes a stored touch size away on `?dev`, unless the same query asks for touch', () => {
        // A sweep armed with `?dev` must not measure touch geometry it did not ask for.
        expect(controlSizeFromQuery('?dev')).toBe('normal');
        expect(controlSizeFromQuery('?dev=1')).toBe('normal');
        expect(controlSizeFromQuery('?dev&touch')).toBe('touch');
        localStorage.setItem(KEY, 'touch');
        root().setAttribute('data-brix-control-size', 'touch');
        applyControlSizeQuery('?dev', 'brix');
        expect(root().hasAttribute('data-brix-control-size')).toBe(false);
        expect(localStorage.getItem(KEY)).toBe('normal');
    });

    it('reads `?touch` as the touch size and `?touch=off` as normal', () => {
        expect(controlSizeFromQuery('?touch')).toBe('touch');
        expect(controlSizeFromQuery('?dev&touch=1')).toBe('touch');
        expect(controlSizeFromQuery('?touch=off')).toBe('normal');
    });

    it('applies and keeps the size under the prefix the appearance picker is given', () => {
        applyControlSizeQuery('?touch', 'brix');
        expect(root().getAttribute('data-brix-control-size')).toBe('touch');
        expect(localStorage.getItem(KEY)).toBe('touch');

        applyControlSizeQuery('?touch=off', 'brix');
        expect(root().hasAttribute('data-brix-control-size')).toBe(false);
        expect(localStorage.getItem(KEY)).toBe('normal');
    });

    it('leaves the stored size alone without the query', () => {
        localStorage.setItem(KEY, 'touch');
        applyControlSizeQuery('', 'brix');
        expect(localStorage.getItem(KEY)).toBe('touch');
        expect(root().hasAttribute('data-brix-control-size')).toBe(false);
    });
});
