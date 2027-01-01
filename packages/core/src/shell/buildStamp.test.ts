import { describe, expect, it } from 'vitest';
import { parseBuild } from './buildStamp';
import { parseBuild as fromBarrel } from '../index';

describe('parseBuild', () => {
    it('reads a build with a commit', () =>
        expect(parseBuild({ version: '1.4.0', commit: '9c7faf4' })).toEqual({
            version: '1.4.0',
            commit: '9c7faf4',
        }));
    it('reads a build whose commit is missing, and says so with null', () =>
        expect(parseBuild({ version: '1.4.0' })).toEqual({ version: '1.4.0', commit: null }));
    it('refuses an index document, which is what a host without the file answers', () =>
        expect(parseBuild('<!doctype html><html lang="en">')).toBeNull());
    it.each([null, undefined, 42, [], [{ version: '1.4.0' }], { version: 1 }, { version: '' }, {}])(
        'refuses %p, which is not a build',
        (value) => expect(parseBuild(value)).toBeNull(),
    );
    it('is reachable from the package barrel', () => expect(fromBarrel).toBe(parseBuild));
});
