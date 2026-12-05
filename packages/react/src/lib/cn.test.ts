import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
    it('joins class lists and lets the last utility of a kind win', () => {
        expect(cn('h-9 px-2', false, undefined, 'h-12')).toBe('px-2 h-12');
    });
});
