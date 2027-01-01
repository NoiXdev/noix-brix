import { describe, expect, it } from 'vitest';
import { pageButtons } from './pageButtons';

const show = (c: number, l: number) =>
    pageButtons(c, l)
        .map((b) => (b.kind === 'gap' ? '…' : b.page))
        .join(' ');

describe('pageButtons', () => {
    it('shows every page up to seven', () => {
        expect(show(1, 1)).toBe('1');
        expect(show(1, 5)).toBe('1 2 3 4 5');
        expect(show(4, 7)).toBe('1 2 3 4 5 6 7');
    });

    it('keeps seven places while the reader moves through a long list', () => {
        expect(show(1, 12)).toBe('1 2 3 4 5 … 12');
        expect(show(4, 12)).toBe('1 2 3 4 5 … 12');
        expect(show(5, 12)).toBe('1 … 4 5 6 … 12');
        expect(show(7, 12)).toBe('1 … 6 7 8 … 12');
        expect(show(8, 12)).toBe('1 … 7 8 9 … 12');
        expect(show(9, 12)).toBe('1 … 8 9 10 11 12');
        expect(show(12, 12)).toBe('1 … 8 9 10 11 12');
        for (let page = 1; page <= 12; page += 1) {
            expect(pageButtons(page, 12)).toHaveLength(7);
        }
    });

    it('stands an ellipsis only for two pages or more', () => {
        expect(show(1, 8)).toBe('1 2 3 4 5 … 8');
        expect(show(5, 8)).toBe('1 … 4 5 6 7 8');
    });

    it('names its two gaps apart, so each keeps its own key', () => {
        expect(pageButtons(7, 12).filter((b) => b.kind === 'gap')).toEqual([
            { kind: 'gap', key: 'start' },
            { kind: 'gap', key: 'end' },
        ]);
    });

    it('clamps a page outside the list and gives nothing for no pages', () => {
        expect(show(99, 12)).toBe(show(12, 12));
        expect(show(0, 12)).toBe(show(1, 12));
        expect(show(-3, 12)).toBe(show(1, 12));
        expect(pageButtons(1, 0)).toEqual([]);
        expect(pageButtons(1, -1)).toEqual([]);
    });
});
