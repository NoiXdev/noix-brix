import { describe, expect, it } from 'vitest';
import { textLength, textLimitFieldClass, textLimitState } from './textLimit';

describe('textLength', () => {
    it('counts an emoji as one character', () => {
        expect(textLength('😀')).toBe(1);
        expect('😀'.length).toBe(2);
    });

    it('counts a newline as one character', () => {
        expect(textLength('a\nb')).toBe(3);
    });

    it('is zero for an empty string', () => {
        expect(textLength('')).toBe(0);
    });
});

describe('textLimitState', () => {
    it('is none without a limit', () => {
        expect(textLimitState(5000, null)).toBe('none');
    });

    it('is ok below the limit', () => {
        expect(textLimitState(1999, 2000)).toBe('ok');
        expect(textLimitState(0, 2000)).toBe('ok');
    });

    it('is reached exactly at the limit', () => {
        expect(textLimitState(2000, 2000)).toBe('reached');
    });

    it('is over above the limit', () => {
        expect(textLimitState(2001, 2000)).toBe('over');
    });
});

describe('textLimitFieldClass', () => {
    it('adds nothing below the limit', () => {
        expect(textLimitFieldClass('none')).toBe('');
        expect(textLimitFieldClass('ok')).toBe('');
    });

    it('washes the field in the warning role at the limit', () => {
        const cls = textLimitFieldClass('reached');
        expect(cls).toContain('bg-warning/10');
        expect(cls).toContain('border-warning');
    });

    it('keeps the warning wash but takes the destructive border over the limit', () => {
        const cls = textLimitFieldClass('over');
        expect(cls).toContain('bg-warning/10');
        expect(cls).toContain('border-destructive');
        expect(cls).not.toMatch(/(^|\s)border-warning/);
    });

    it('keeps the state border over the focus border', () => {
        expect(textLimitFieldClass('reached')).toContain('focus-visible:border-warning');
        expect(textLimitFieldClass('over')).toContain('focus-visible:border-destructive');
    });

    it('names roles only: no fixed palette and no dark: twin restating a role', () => {
        for (const state of ['reached', 'over'] as const) {
            const cls = textLimitFieldClass(state);
            expect(cls).not.toMatch(/(yellow|red|amber|orange)-\d/);
            expect(cls).not.toContain('dark:');
        }
    });
});
