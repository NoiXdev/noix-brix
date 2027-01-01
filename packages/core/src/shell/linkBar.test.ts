import { describe, expect, it } from 'vitest';
import { currentLinkItem } from './linkBar';

const items = [
    { value: 'overview', to: '/customers/12' },
    { value: 'jobs', to: '/customers/12/jobs' },
    { value: 'invoices', to: '/customers/12/invoices' },
    { value: 'route', to: { name: 'bikes' } },
    { value: 'plain' },
];

describe('currentLinkItem', () => {
    // Fails if: the shortest prefix wins, so Overview marks every child page.
    it('gives the value of the item whose address is the longest segment prefix', () => {
        expect(currentLinkItem(items, '/customers/12/jobs/1042')).toBe('jobs');
        expect(currentLinkItem(items, '/customers/12/notes')).toBe('overview');
        expect(currentLinkItem(items, '/customers/12')).toBe('overview');
    });

    // Fails if: a prefix is taken by characters.
    it('never marks a sibling that shares only characters', () => {
        expect(currentLinkItem(items, '/customers/120/jobs')).toBeUndefined();
    });

    // Fails if: the default turns into currentLink's exact.
    it('defaults to a prefix match and takes exact on request', () => {
        expect(currentLinkItem(items, '/customers/12/jobs/1')).toBe('jobs');
        expect(currentLinkItem(items, '/customers/12/jobs/1', { match: 'exact' })).toBeUndefined();
        expect(currentLinkItem(items, '/customers/12/jobs', { match: 'exact' })).toBe('jobs');
    });

    it('skips an item with no address and leaves a route object to an exact match', () => {
        expect(currentLinkItem([items[4]!], '/bikes')).toBeUndefined();
        expect(currentLinkItem([items[3]!], '/bikes/7')).toBeUndefined();
    });

    it('never marks every page for a root item', () => {
        const bar = [
            { value: 'home', to: '/' },
            { value: 'bikes', to: '/bikes' },
        ];
        expect(currentLinkItem(bar, '/bikes/7')).toBe('bikes');
        expect(currentLinkItem(bar, '/bookings')).toBeUndefined();
        expect(currentLinkItem(bar, '/')).toBe('home');
    });

    it('gives a duplicate address to the earlier item', () => {
        const bar = [
            { value: 'first', to: '/customers/12/jobs' },
            { value: 'second', to: '/customers/12/jobs' },
        ];
        expect(currentLinkItem(bar, '/customers/12/jobs/3')).toBe('first');
    });

    it('ignores a query, a fragment and a trailing slash on the path', () => {
        expect(currentLinkItem(items, '/customers/12/jobs/?x=1#a')).toBe('jobs');
    });

    it('does not skip a disabled item', () => {
        const bar = [{ value: 'jobs', to: '/customers/12/jobs', disabled: true }];
        expect(currentLinkItem(bar, '/customers/12/jobs')).toBe('jobs');
    });

    it('finds nothing for an empty path', () => {
        expect(currentLinkItem(items, '')).toBeUndefined();
    });
});
