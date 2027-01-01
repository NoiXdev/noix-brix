import { describe, expect, it } from 'vitest';
import { placePortal } from '../index';

describe('placePortal', () => {
    const frame = document.createElement('div');

    it('goes to the body when nothing names a target', () => {
        expect(placePortal(undefined, undefined)).toEqual({ kind: 'body' });
    });

    it('takes the provided value when the prop is unset', () => {
        expect(placePortal(undefined, '#frame')).toEqual({ kind: 'target', target: '#frame' });
        expect(placePortal(undefined, frame)).toEqual({ kind: 'target', target: frame });
        expect(placePortal(undefined, null)).toEqual({ kind: 'in-place' });
    });

    it('lets the prop win over the provided value, a null on either side included', () => {
        expect(placePortal('#bench', '#frame')).toEqual({ kind: 'target', target: '#bench' });
        expect(placePortal(null, '#frame')).toEqual({ kind: 'in-place' });
        expect(placePortal('#bench', null)).toEqual({ kind: 'target', target: '#bench' });
        expect(placePortal(frame, undefined)).toEqual({ kind: 'target', target: frame });
    });

    it('keeps a target of `body` a target, not the default', () => {
        expect(placePortal('body', null)).toEqual({ kind: 'target', target: 'body' });
    });
});
